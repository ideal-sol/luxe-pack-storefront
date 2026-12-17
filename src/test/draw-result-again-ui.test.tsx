import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ApiProblemError } from "@oripa/storefront-client";
import { PUBLIC_AUTH_FIXTURE, PUBLIC_CATALOG_FIXTURE, PUBLIC_DRAW_FIXTURE, PUBLIC_DRAW_PROBLEM_FIXTURES, PUBLIC_GACHA_PRESENTATION_FIXTURE, PUBLIC_GACHA_CATALOG_DISPLAY_FIXTURES } from "@oripa/storefront-testkit";
import { vi } from "vitest";
import { SessionProvider } from "@/components/auth/session-provider";
import { PublicClientProvider } from "@/components/catalog/public-client-provider";
import { DrawClientProvider } from "@/components/draw/draw-client-provider";
import { DrawResultView } from "@/components/draw/draw-result";
import type { AuthClientAdapter, DrawClientAdapter, DrawResponse, GachaPresentationState, PublicCatalogAdapter } from "@/lib/platform";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }), usePathname: () => "/draws/x/result" }));
vi.mock("@/components/points/point-client-provider", () => ({ usePointClient: () => ({ refreshWallet: vi.fn() }) }));

const metadata = { idempotency_replayed: false, status: 200 } as const;
const result = { ...PUBLIC_DRAW_FIXTURE, presentation: null, high_rank_results: [] } as DrawResponse;
delete result.results;
const gacha = PUBLIC_CATALOG_FIXTURE.data;
const presentation = PUBLIC_GACHA_PRESENTATION_FIXTURE.data as GachaPresentationState;
const response = <T,>(data: T) => ({ data, metadata });
afterEach(() => { cleanup(); push.mockReset(); });

function renderWith(catalog: Partial<PublicCatalogAdapter>, createDraw = vi.fn()) {
  const auth = { getCurrentSession: vi.fn().mockResolvedValue(response(PUBLIC_AUTH_FIXTURE.authenticated_session)) } as unknown as AuthClientAdapter;
  const draws = { createDraw, getDrawRequest: vi.fn().mockResolvedValue(response(result)), listDrawHistory: vi.fn() } as unknown as DrawClientAdapter;
  render(
    <PublicClientProvider client={catalog as PublicCatalogAdapter}>
      <SessionProvider client={auth}>
        <DrawClientProvider client={draws}><DrawResultView drawRequestId={result.id} /></DrawClientProvider>
      </SessionProvider>
    </PublicClientProvider>,
  );
}

function catalog(remaining: number, saleState: GachaPresentationState["sale_state"]) {
  return {
    getGacha: vi.fn().mockResolvedValue(response({ data: { ...gacha, remaining_count: remaining } })),
    getGachaPresentation: vi.fn().mockResolvedValue(response({ data: { ...presentation, sale_state: saleState } })),
  } as unknown as Partial<PublicCatalogAdapter>;
}

describe("抽選結果の「同じオリパをもう一度引く」", () => {
  it("販売中なら、詳細画面へ移動せずに、回数とコイン数のボタンをこの画面に出す", async () => {
    const client = catalog(10, "on_sale");
    renderWith(client);
    const block = await screen.findByRole("region", { name: "同じオリパをもう一度引く" });
    expect(client.getGacha).toHaveBeenCalledWith(result.gacha_id);
    for (const count of presentation.allowed_draw_counts) {
      expect(within(block).getByRole("button", { name: `${count.toLocaleString()}回引く` }))
        .toHaveTextContent(`${(gacha.price_points * count).toLocaleString()}コイン`);
    }
    expect(within(block).queryByRole("region", { name: "抽選状態" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /もう一度このオリパを引く/ })).not.toBeInTheDocument();
  });

  it("確認して引くと、同じオリパで新しい抽選を行い次の結果へ進む", async () => {
    const createDraw = vi.fn().mockResolvedValue(response({ ...result, id: "next-draw" }));
    renderWith(catalog(10, "on_sale"), createDraw);
    const block = await screen.findByRole("region", { name: "同じオリパをもう一度引く" });
    const count = presentation.allowed_draw_counts[0]!;
    fireEvent.click(within(block).getByRole("button", { name: `${count.toLocaleString()}回引く` }));
    fireEvent.click(await screen.findByRole("button", { name: "オリパを引く" }));
    await waitFor(() => expect(createDraw).toHaveBeenCalledWith(gacha.id, count, expect.objectContaining({ idempotency_key: expect.any(String) })));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/draws/next-draw/result"));
  });

  it("別操作で残り5回から3回に減り5回抽選が409になると、再抽選せず最新の回数を案内する", async () => {
    const right = {
      ...PUBLIC_GACHA_CATALOG_DISPLAY_FIXTURES.charge_insufficient.presentation.purchase_right,
      max_count: null, earned_count: "5", used_count: "0", remaining_count: "5",
    };
    const getGachaPresentation = vi.fn()
      .mockResolvedValueOnce(response({ data: { ...presentation, allowed_draw_counts: [1, 5], purchase_right: right } }))
      .mockResolvedValueOnce(response({ data: {
        ...presentation, allowed_draw_counts: [1], purchase_right: { ...right, used_count: "2", remaining_count: "3" },
      } }));
    const conflict = PUBLIC_DRAW_PROBLEM_FIXTURES.find(p => p.code === "GACHA_PURCHASE_RIGHT_INSUFFICIENT")!;
    const createDraw = vi.fn().mockRejectedValue(new ApiProblemError(conflict));
    renderWith({ ...catalog(10, "on_sale"), getGachaPresentation }, createDraw);
    await screen.findByText("あと 5回 引けます");
    fireEvent.click(screen.getByRole("button", { name: "5回引く" }));
    fireEvent.click(screen.getByRole("button", { name: "オリパを引く" }));

    await screen.findByText("あと 3回 引けます");
    expect(screen.getByRole("alert")).toHaveTextContent("引ける回数が足りません。抽選回数を選び直してください。");
    expect(screen.queryByText(/コインを購入する|コインを購入すると/)).toBeNull();
    expect(screen.queryByRole("button", { name: "5回引く" })).toBeNull();
    expect(screen.getByRole("button", { name: "1回引く" })).toBeEnabled();
    expect(getGachaPresentation).toHaveBeenCalledTimes(2);
    expect(createDraw).toHaveBeenCalledWith(gacha.id, 5, expect.objectContaining({ idempotency_key: expect.any(String) }));
    expect(createDraw).toHaveBeenCalledOnce();
    expect(push).not.toHaveBeenCalled();
  });

  it("完売なら抽選ボタンは出さず、完売とほかのオリパへの導線を出す", async () => {
    renderWith(catalog(0, "on_sale"));
    expect(await screen.findByText(`「${gacha.title}」は完売しました。`)).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "同じオリパをもう一度引く" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "ほかのオリパを探す" })).toHaveAttribute("href", "/gachas");
  });

  it("販売停止中や公開カタログにない（ログインオリパ等）ときはオリパ一覧への導線にする", async () => {
    renderWith(catalog(10, "paused"));
    expect(await screen.findByRole("link", { name: "ほかのオリパを探す" })).toBeInTheDocument();
    cleanup();
    renderWith({ getGacha: vi.fn().mockRejectedValue(new Error("404")), getGachaPresentation: vi.fn().mockRejectedValue(new Error("404")) });
    expect(await screen.findByRole("link", { name: "ほかのオリパを探す" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "同じオリパをもう一度引く" })).not.toBeInTheDocument();
  });
});

it("再抽選も復帰時に最新の残数と許可回数を使い、終了後は案内しない", async () => {
  const blocked = PUBLIC_GACHA_CATALOG_DISPLAY_FIXTURES.charge_insufficient.presentation;
  const getGachaPresentation = vi.fn()
    .mockResolvedValueOnce(response({ data: blocked }))
    .mockResolvedValueOnce(response({ data: {
      ...presentation, allowed_draw_counts: [5, 1],
      purchase_right: { ...blocked.purchase_right, max_count: null, remaining_count: "5" },
    } }))
    .mockResolvedValueOnce(response({ data: {
      ...blocked, purchase_right: { ...blocked.purchase_right, closed: true },
    } }));
  const c = { ...catalog(10, "on_sale"), getGachaPresentation };
  renderWith(c);
  expect(await screen.findByText("コインを購入する")).toHaveAttribute("href", "/points");
  fireEvent(window, new PageTransitionEvent("pageshow", { persisted: true }));
  await screen.findByText("あと 5回 引けます");
  expect(within(screen.getByLabelText("抽選回数")).getAllByRole("button").map(b => b.getAttribute("aria-label"))).toEqual(["5回引く", "1回引く"]);
  fireEvent(window, new PopStateEvent("popstate"));
  await screen.findByText("ほかのオリパを探す");
  expect(screen.queryByText(/あと 5回|コインを購入する/)).toBeNull();
  expect(c.getGacha).toHaveBeenCalledTimes(3);
  expect(getGachaPresentation).toHaveBeenCalledTimes(3);
});
