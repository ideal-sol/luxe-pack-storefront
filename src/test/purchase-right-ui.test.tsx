import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ApiProblemError, StorefrontTransportError } from "@oripa/storefront-client";
import {
  PUBLIC_CATALOG_FIXTURE, PUBLIC_DRAW_PROBLEM_FIXTURES, PUBLIC_GACHA_CATALOG_DISPLAY_FIXTURES,
  PUBLIC_GACHA_PRESENTATION_FIXTURE,
} from "@oripa/storefront-testkit";
import { vi } from "vitest";
import { GachaDetailView } from "@/components/catalog/gacha-detail";
import { PublicClientProvider } from "@/components/catalog/public-client-provider";
import { DrawClientProvider } from "@/components/draw/draw-client-provider";
import { presentDrawProblem, type DrawClientAdapter, type GachaDetail, type GachaPresentationState, type PublicCatalogAdapter } from "@/lib/platform";

const session = vi.hoisted(() => ({ id: "member-a" }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/components/points/point-client-provider", () => ({ usePointClient: () => ({ refreshWallet: vi.fn() }) }));
vi.mock("@/components/auth/session-provider", () => ({
  useSession: () => ({ state: { status: "authenticated", session: { user: { id: session.id } } }, smsAccess: "verified" }),
}));
afterEach(() => { session.id = "member-a"; });

const { charge_anonymous: guest, charge_insufficient: blocked } = PUBLIC_GACHA_CATALOG_DISPLAY_FIXTURES;
const common = guest.presentation.purchase_right;
const member = blocked.presentation.purchase_right;
const settings = { conditions: guest.presentation.conditions, purchase_progress: null, purchase_right: common };
const detail = { ...PUBLIC_CATALOG_FIXTURE.data, presentation: settings, notices: null, prizes: [] } as GachaDetail;
const insufficient = { ...blocked.presentation, allowed_draw_counts: [], purchase_right: { ...member, amount_to_next: "2000" } } satisfies GachaPresentationState;
const eligible = {
  ...PUBLIC_GACHA_PRESENTATION_FIXTURE.data, allowed_draw_counts: [1],
  purchase_right: { ...member, remaining_count: "3", amount_to_next: null },
} satisfies GachaPresentationState;
const cap = { ...insufficient, purchase_right: { ...member, amount_to_next: null } };
const conflict = PUBLIC_DRAW_PROBLEM_FIXTURES.find((p) => p.code === "GACHA_PURCHASE_RIGHT_INSUFFICIENT")!;
function show(initial: GachaPresentationState, data = detail) {
  const getGachaBySlug = vi.fn().mockResolvedValue({ data: { data } });
  const getGachaPresentation = vi.fn().mockResolvedValue({ data: { data: initial } });
  const createDraw = vi.fn();
  const catalog = { getGachaBySlug, getGachaPresentation } as unknown as PublicCatalogAdapter;
  const draw = { createDraw } as unknown as DrawClientAdapter;
  const view = () => (
    <PublicClientProvider client={catalog}>
      <DrawClientProvider client={draw}><GachaDetailView slug={detail.slug} /></DrawClientProvider>
    </PublicClientProvider>
  );
  const { rerender } = render(view());
  return {
    getGachaBySlug, getGachaPresentation, createDraw, switchUser: () => rerender(view()),
    next: (state: GachaPresentationState) => getGachaPresentation.mockResolvedValue({ data: { data: state } }),
  };
}
const buy = "コインを購入する";
const restored = () => fireEvent(window, new PageTransitionEvent("pageshow", { persisted: true }));

describe("チャージオリパ", () => {
  it("既存の注意事項がなくても共通設定を表示し、未ログインでは会員情報を表示しない", async () => {
    show({ ...guest.presentation, allowed_draw_counts: [] });
    expect(await screen.findByText("公開からのコイン購入 5,000円ごとに 1回 引けます（お一人様 3回まで）。引くには 1回 100コインが必要です。")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "ログインして引く" })).toHaveAttribute("href", "/login");
    expect(screen.queryByText(/あと .*回/)).toBeNull();
  });

  it("上限なしの注意事項へ確認画面から移動でき、日次上限と権利は別々に表示する", async () => {
    show(eligible, { ...detail, presentation: { ...settings, purchase_right: { ...common, max_count: null } } });
    expect(await screen.findByText("あと 3回 引けます")).toBeInTheDocument();
    expect(screen.getByText(/本日の残り/)).toBeInTheDocument();
    expect(screen.queryByText("5回引く")).toBeNull();
    fireEvent.click(screen.getByText("1回引く"));
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent("100コイン");
    fireEvent.click(within(dialog).getByText("注意事項・ご利用条件"));
    expect(document.getElementById("gacha-notices")).toHaveAttribute("open");
    expect(screen.getByText(/公開からのコイン購入/)).toHaveTextContent("引けます。引くには");
  });

  it("購入からの復元時は詳細と会員状態を各1回更新し、返却順のボタンだけを表示する", async () => {
    const view = show(insufficient);
    expect(await screen.findByText("あと 2,000円のコイン購入で 1回 引けます")).toBeInTheDocument();
    expect(screen.getByText(buy)).toHaveAttribute("href", "/points");
    expect(screen.queryByLabelText("抽選回数")).toBeNull();
    view.next({ ...eligible, allowed_draw_counts: [1, 5], purchase_right: { ...member, remaining_count: "5", max_count: null } });
    restored();
    fireEvent(window, new PopStateEvent("popstate"));
    expect(screen.queryByText(buy)).toBeNull();
    expect(await screen.findByText("あと 5回 引けます")).toBeInTheDocument();
    expect(within(screen.getByLabelText("抽選回数")).getAllByRole("button").map(b => b.textContent)).toEqual(["1回引く", "5回引く"]);
    expect(view.getGachaBySlug).toHaveBeenCalledTimes(2);
    expect(view.getGachaPresentation).toHaveBeenCalledTimes(2);
  });

  it("古い確認を閉じ、許可回数が空でも1回を補わない", async () => {
    const view = show(eligible);
    fireEvent.click(await screen.findByText("1回引く"));
    view.next({ ...eligible, allowed_draw_counts: [], purchase_right: { ...member, remaining_count: "1", amount_to_next: null } });
    restored();
    await screen.findByText("保有権利");
    expect(cells()[1]).toBe("保有権利1回");
    expect(screen.queryByText("今引ける")).toBeNull();
    expect(screen.queryByText(/あと .*回 引けます/)).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByText("1回引く")).toBeNull();
    expect(view.createDraw).not.toHaveBeenCalled();
    view.next(eligible);
    restored();
    await screen.findByText("あと 3回 引けます");
    expect(cells()[1]).toBe("今引ける3回");
    expect(screen.getByText("1回引く")).toBeEnabled();
  });

  const cells = () => [...document.querySelectorAll(".oripa-draw .oripa-charge__cell")].map(cell => cell.textContent);
  it("日次残りが保有権利より少ないときだけ回数の断定を避け、許可された抽選は残す", async () => {
    const state = {
      ...eligible, daily_limit: { ...eligible.daily_limit, limit: 10, used: 9, remaining: 1 },
      purchase_right: { ...eligible.purchase_right, earned_count: "3", used_count: "1", remaining_count: "2" },
    };
    const view = show(state);
    await screen.findByText("保有権利");
    expect(cells()[1]).toBe("保有権利2回");
    expect(screen.getByText(/本日の残り 1口/)).toBeInTheDocument();
    expect(screen.queryByText(/あと .*回 引けます/)).toBeNull();
    expect(screen.getByText("1回引く")).toBeEnabled();

    view.next({ ...state, daily_limit: { ...state.daily_limit, used: 8, remaining: 2 } });
    restored();
    await screen.findByText("あと 2回 引けます");
    expect(cells()[1]).toBe("今引ける2回");
    expect(screen.getByText("1回引く")).toBeEnabled();
    expect(view.createDraw).not.toHaveBeenCalled();
  });
  it.each([
    ["sale_not_started", "coming_soon", "販売開始前"],
    ["sales_paused", "paused", "販売休止中"],
    ["daily_limit_reached", "on_sale", "本日の上限に到達"],
    ["member_rank_not_eligible", "on_sale", "対象外"],
    ["audience_not_eligible", "on_sale", "対象外"],
    ["purchase_amount_not_eligible", "on_sale", "対象外"],
    ["purchase_count_not_eligible", "on_sale", "対象外"],
  ] as const)("%s では保有数を残し、抽選できるとは案内しない", async (reason, sale_state, label) => {
    show({
      ...eligible, sale_state, eligible: false, ineligible_reason: reason,
      cta: { state: "disabled", action: "draw", reason }, allowed_draw_counts: [],
    });
    await screen.findByText("保有権利");
    expect(cells()[1]).toBe("保有権利3回");
    expect(screen.queryByText(/あと .*回 引けます/)).toBeNull();
    expect(screen.getByRole("button", { name: label })).toBeDisabled();
  });
  it("抽選の欄に、一覧と同じチャージ・今引ける・残り挑戦枠を出す", async () => {
    show(insufficient);
    await screen.findByText("あと 2,000円のコイン購入で 1回 引けます");
    expect(cells()).toEqual(["チャージあと ¥2,000¥3,000 / ¥5,000", "今引ける0回", "残り挑戦枠3 / 3"]);
  });
  it("未ログインでは今引けるを0回、残り挑戦枠を上限のままで出す", async () => {
    show({ ...guest.presentation, allowed_draw_counts: [] });
    await screen.findByRole("link", { name: "ログインして引く" });
    expect(cells()).toEqual(["チャージあと ¥5,000¥0 / ¥5,000", "今引ける0回", "残り挑戦枠3 / 3"]);
  });
  it.each(["ended", "sold_out"] as const)("販売状態 %s ではチャージの枠を出さない", async (sale_state) => {
    show({ ...insufficient, sale_state });
    await screen.findByLabelText("抽選オプション");
    expect(document.querySelector(".oripa-draw .oripa-charge")).toBeNull();
  });

  it("返金後の必要額は上限や単位金額で補正せず桁落ちなく表示する", async () => {
    show({ ...insufficient, purchase_right: { ...member, amount_to_next: "9007199254740993123" } });
    expect(await screen.findByText(/9,007,199,254,740,993,123円/)).toBeInTheDocument();
  });

  it.each(["paused", "coming_soon", "ended", "sold_out"] as const)("販売状態 %s では購入に誘導しない", async (sale_state) => {
    show({ ...insufficient, sale_state });
    await screen.findByLabelText("抽選オプション");
    expect(screen.queryByText(buy)).toBeNull();
    if (sale_state === "ended" || sale_state === "sold_out") expect(screen.queryByText(/公開からのコイン購入/)).toBeNull();
  });

  it.each(["member_rank_not_eligible", "purchase_amount_not_eligible", "daily_limit_reached", "audience_not_eligible"] as const)("ほかの条件 %s を優先する", async reason => {
    show({ ...insufficient, ineligible_reason: reason, cta: { state: "disabled", action: "draw", reason } });
    await screen.findByLabelText("抽選オプション");
    expect(screen.queryByText(buy)).toBeNull();
    expect(screen.queryByText(/円のコイン購入で/)).toBeNull();
  });

  it.each([
    [insufficient, "引ける回数が足りません。コインを購入すると引けるようになります。", true],
    [cap, "上限の 3回 に達しました", false],
    [{ ...eligible, purchase_right: { ...eligible.purchase_right, closed: true } }, "販売終了", false],
  ] as const)("409後に再取得して案内を最新化する %#", async (next, text, offer) => {
    const view = show(eligible);
    view.createDraw.mockRejectedValue(new ApiProblemError(conflict));
    fireEvent.click(await screen.findByText("1回引く"));
    view.next(next);
    fireEvent.click(screen.getByText("オリパを引く"));
    await screen.findAllByText(text);
    expect(Boolean(screen.queryByText(buy))).toBe(offer);
    if (!offer) expect(screen.queryByText(/コインを購入すると/)).toBeNull();
    expect(screen.queryByText(/あと 3回/)).toBeNull();
    expect(view.getGachaPresentation).toHaveBeenCalledTimes(2);
    expect(view.createDraw).toHaveBeenCalledOnce();
  });

  it("別操作で残り5回から3回に減り5回抽選が409になると、購入ではなく再選択を案内する", async () => {
    const right = { ...member, max_count: 5, earned_count: "5", used_count: "0", remaining_count: "5", amount_to_next: null };
    const view = show({ ...eligible, allowed_draw_counts: [1, 5], purchase_right: right }, {
      ...detail, presentation: { ...settings, purchase_right: { ...common, max_count: 5 } },
    });
    view.createDraw.mockRejectedValue(new ApiProblemError(conflict));
    await screen.findByText("あと 5回 引けます");
    fireEvent.click(screen.getByText("5回引く"));
    view.next({ ...eligible, purchase_right: { ...right, used_count: "2", remaining_count: "3" } });
    fireEvent.click(screen.getByText("オリパを引く"));

    await screen.findByText("あと 3回 引けます");
    expect(screen.getByRole("alert")).toHaveTextContent("引ける回数が足りません。抽選回数を選び直してください。");
    expect(screen.queryByText(/コインを購入する|コインを購入すると/)).toBeNull();
    expect(screen.queryByText("5回引く")).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(view.getGachaPresentation).toHaveBeenCalledTimes(2);
    expect(view.createDraw).toHaveBeenCalledWith(detail.id, 5, expect.objectContaining({ idempotency_key: expect.any(String) }));
    fireEvent.click(screen.getByText("1回引く"));
    expect(screen.getByRole("dialog")).toHaveTextContent("1回");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(view.createDraw).toHaveBeenCalledOnce();
  });

  it("権利があってもコイン不足は既存の案内と残数を併記する", async () => {
    const view = show(eligible);
    const points = PUBLIC_DRAW_PROBLEM_FIXTURES.find(p => p.code === "INSUFFICIENT_POINTS")!;
    view.createDraw.mockRejectedValue(new ApiProblemError(points));
    fireEvent.click(await screen.findByText("1回引く"));
    fireEvent.click(screen.getByText("オリパを引く"));
    expect(await screen.findByRole("alert")).toHaveTextContent("コインが不足しているため抽選できません。");
    expect(screen.getByText("あと 3回 引けます")).toBeInTheDocument();
    expect(view.getGachaPresentation).toHaveBeenCalledOnce();
  });

  it("結果不明の操作では復帰後も手動の同一回数に同じキーを使う", async () => {
    const view = show(eligible);
    view.createDraw.mockRejectedValue(new StorefrontTransportError("NETWORK_ERROR", "network"));
    fireEvent.click(await screen.findByText("1回引く"));
    fireEvent.click(screen.getByText("オリパを引く"));
    await screen.findByRole("alert");
    view.next({ ...eligible });
    restored();
    fireEvent.click(await screen.findByText("1回引く"));
    expect(view.createDraw).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByText("オリパを引く"));
    await screen.findByRole("alert");
    expect(view.createDraw.mock.calls[1]?.[2].idempotency_key).toBe(view.createDraw.mock.calls[0]?.[2].idempotency_key);
  });

  it("誤ったHTTPステータスや別の409を権利不足として扱わない", () => {
    for (const problem of [{ ...conflict, status: 403 }, { ...conflict, code: "GACHA_NOT_DRAWABLE" }]) {
      expect(presentDrawProblem(new ApiProblemError(problem)).purchaseRightConflict).toBeUndefined();
    }
  });

  it("通信中の会員切替で前の表示と遅延応答を破棄する", async () => {
    const view = show(eligible);
    await screen.findByText("あと 3回 引けます");
    let resolveOld!: (value: unknown) => void;
    const old = new Promise((resolve) => { resolveOld = resolve; });
    view.getGachaPresentation.mockReturnValueOnce(old);
    restored();
    await waitFor(() => expect(view.getGachaPresentation).toHaveBeenCalledTimes(2));
    session.id = "member-b";
    view.next(cap);
    view.switchUser();
    await screen.findByText("上限の 3回 に達しました");
    await act(async () => resolveOld({ data: { data: eligible } }));
    expect(screen.queryByText("あと 3回 引けます")).toBeNull();
    expect(screen.getByText("上限の 3回 に達しました")).toBeInTheDocument();
  });
});
