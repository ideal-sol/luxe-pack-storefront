import { fireEvent, render, screen, within } from "@testing-library/react";
import { ApiProblemError } from "@oripa/storefront-client";
import {
  PUBLIC_CATALOG_FIXTURE,
  PUBLIC_CONTENT_FIXTURE,
  PUBLIC_GACHA_PRESENTATION_FIXTURE,
} from "@oripa/storefront-testkit";
import { vi } from "vitest";
import { GachaDetailView } from "@/components/catalog/gacha-detail";
import { PublicClientProvider } from "@/components/catalog/public-client-provider";
import { DrawClientProvider } from "@/components/draw/draw-client-provider";
import type { DrawClientAdapter, GachaDetail, GachaPresentationState, PublicCatalogAdapter } from "@/lib/platform";

const { push, access } = vi.hoisted(() => ({ push: vi.fn(), access: { smsAccess: "verified" } }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/components/points/point-client-provider", () => ({ usePointClient: () => ({ refreshWallet: vi.fn() }) }));
vi.mock("@/components/auth/session-provider", () => ({ useSession: () => ({ state: { status: "authenticated", session: { user: { id: "fixture-user" } } }, smsAccess: access.smsAccess }) }));
afterEach(() => { access.smsAccess = "verified"; });

const metadata = { idempotency_replayed: false, status: 200 } as const;
const detail = PUBLIC_CATALOG_FIXTURE.data as GachaDetail;
const presentation = PUBLIC_GACHA_PRESENTATION_FIXTURE.data as GachaPresentationState;
const rank = detail.ranks[0]!;

function response<T>(data: T) {
  return { data, metadata };
}

function publicClient(overrides: Partial<PublicCatalogAdapter> = {}): PublicCatalogAdapter {
  return {
    getGachaBySlug: vi.fn().mockResolvedValue(response({ data: detail })),
    getGachaPresentation: vi.fn().mockResolvedValue(response({ data: presentation })),
    getNotice: vi.fn().mockResolvedValue(response(PUBLIC_CONTENT_FIXTURE.notice)),
    getStaticPage: vi.fn(),
    listBanners: vi.fn().mockResolvedValue(response({ items: [] })),
    listGachaCategories: vi.fn().mockResolvedValue(response({ data: [] })),
    listGachaTags: vi.fn().mockResolvedValue(response({ data: [] })),
    listGachas: vi.fn().mockResolvedValue(response({ data: [], meta: { has_more: false, next_cursor: null, page_size: 0 } })),
    listNotices: vi.fn().mockResolvedValue(response({ items: [], next_cursor: null })),
    ...overrides,
  } as PublicCatalogAdapter;
}

function renderDetail(client: PublicCatalogAdapter | null = publicClient()) {
  const drawClient = {
    createDraw: vi.fn(),
    getDrawRequest: vi.fn(),
    listGameDraws: vi.fn(),
    listDrawHistory: vi.fn(),
  } as DrawClientAdapter;
  return render(
    <PublicClientProvider client={client}>
      <DrawClientProvider client={drawClient}>
        <GachaDetailView slug={detail.slug} />
      </DrawClientProvider>
    </PublicClientProvider>,
  );
}

function presentationResponse(next: GachaPresentationState) {
  return vi.fn().mockResolvedValue(response({ data: next }));
}

describe("gacha detail UI", () => {
  it("shows lineup grades and removes only an exactly matching parenthesized suffix", async () => {
    const base = detail.prizes![0]!;
    const oldPrize = { ...base };
    delete oldPrize.grade_label;
    const prizes = [
      { ...base, id: "a", name: "カード（PSA10）", grade_label: "PSA10" },
      { ...base, id: "b", name: "カード(PSA9)", grade_label: "BGS10" },
      { ...base, id: "c", name: "現状品（PSA10）", grade_label: null },
      { ...oldPrize, id: "d", name: "元の名前(PSA9)" },
    ];
    renderDetail(publicClient({ getGachaBySlug: vi.fn().mockResolvedValue(response({ data: { ...detail, prizes } })) }));
    const list = await screen.findByRole("region", { name: "景品ラインナップ" });
    const cards = within(list).getAllByRole("group");
    expect(cards.map((card) => card.querySelector(".oripa-lineup__name")?.textContent)).toEqual(["カード", "カード(PSA9)", "現状品（PSA10）", "元の名前(PSA9)"]);
    expect(cards.map((card) => card.querySelector(".oripa-lineup__photo .prize-grade-badge")?.textContent ?? null)).toEqual(["PSA10", "BGS10", null, null]);
  });

  it.each([
    ["pokezou", "pokezou_bench2"],
    ["iseki", "iseki_mamorigami"],
    ["battle", "battle_shogeki"],
    ["orika", "orika_niji"],
  ])("links the %s effect guide immediately after the prize rates", async (series, image) => {
    renderDetail(publicClient({ getGachaBySlug: vi.fn().mockResolvedValue(response({ data: { ...detail, effect_series: series } })) }));
    const rate = await screen.findByText("提供割合（確率）を見る", { selector: "a" });
    const guide = screen.getByText("この企画で流れる演出").closest("a");
    expect(guide).toHaveAccessibleName(/この企画で流れる演出/);
    expect(rate.nextElementSibling).toBe(guide);
    expect(guide).toHaveAttribute("href", `/gachas/${detail.slug}/effect-guide?series=${series}`);
    expect(guide?.querySelector("img")).toHaveAttribute("src", `/brand/effects/${image}.webp`);
  });

  it.each([null, "unknown"])("omits the effect guide for series %s", async (series) => {
    renderDetail(publicClient({ getGachaBySlug: vi.fn().mockResolvedValue(response({ data: { ...detail, effect_series: series } })) }));
    expect(await screen.findByText("提供割合（確率）を見る", { selector: "a" })).toBeInTheDocument();
    expect(screen.queryByText("この企画で流れる演出")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /この企画で流れる演出/ })).not.toBeInTheDocument();
  });

  it("preserves the public lineup while withholding personal eligibility and Draw before SMS", async () => {
    access.smsAccess = "unverified";
    renderDetail();
    expect(await screen.findByRole("heading", { level: 1, name: detail.title })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "SMS認証へ" })).toBeInTheDocument();
    expect(screen.queryByLabelText("抽選オプション")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "1回引く" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "提供割合（確率）を見る" })).toBeInTheDocument();
  });
  it("labels only the canonical shipping-only lineup prize", async () => {
    const lineup = detail.prizes![0]!;
    const normal = { ...lineup, id: "normal", name: "通常景品", shipping_only: false };
    const delivery = { ...lineup, id: "delivery", name: "配送専用景品", shipping_only: true };
    renderDetail(publicClient({ getGachaBySlug: vi.fn().mockResolvedValue(response({ data: {
      ...detail, prizes: [normal, delivery],
    } })) }));
    const normalCard = await screen.findByLabelText(normal.name);
    expect(normalCard).not.toHaveTextContent("配送のみ・コイン交換不可");
    expect(screen.getByLabelText(delivery.name)).toHaveTextContent("配送のみ・コイン交換不可");
  });

  it("renders canonical detail fields, Rank lineup presentation, and presentation state", async () => {
    const getGachaPresentation = presentationResponse(presentation);
    renderDetail(publicClient({ getGachaPresentation }));

    expect(await screen.findByRole("heading", { level: 1, name: detail.title })).toBeInTheDocument();
    // 単価・残り口数・メーターは、下に貼り付くエリアにだけ出す（サムネイルの下には出さない）。
    const tray = screen.getByLabelText("抽選オプション");
    expect(within(tray).getByText(detail.price_points.toLocaleString())).toBeInTheDocument();
    expect(within(tray).getByRole("progressbar", { name: `残り${detail.remaining_count}口、全${detail.total_count}口` })).toBeInTheDocument();
    expect(document.querySelectorAll('[role="progressbar"]')).toHaveLength(1);
    expect(screen.getByText(detail.category.name)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: rank.rank_name })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: rank.lineup_image.alt_text! }).getAttribute("src")
      ?.endsWith(rank.lineup_image.path)).toBe(true);
    expect(screen.queryByText(/設定総数/)).not.toBeInTheDocument();
    // 割合そのものは詳細に出さない（SITE-023）。出すのは提供割合ページへのリンクだけ。
    expect(screen.getAllByText(/提供割合/).map((element) => element.textContent)).toEqual(["提供割合（確率）を見る ›"]);
    expect(screen.queryByText(rank.rank_id)).not.toBeInTheDocument();
    expect(screen.getAllByText("販売中")).toHaveLength(1);
    expect(getGachaPresentation).toHaveBeenCalledWith(detail.id);
  });

  it("keeps the notices and terms section closed at first, with the red reminder", async () => {
    renderDetail(publicClient({ getGachaPresentation: presentationResponse(presentation) }));
    await screen.findByRole("heading", { level: 1, name: detail.title });
    const notices = screen.getByText("注意事項・ご利用条件").closest("details");
    expect(notices).not.toHaveAttribute("open");
    expect(notices).toHaveTextContent("※ご購入前に必ずご確認ください");
    expect(notices).toHaveTextContent(detail.notices!);
  });

  it("renders exactly the Platform-returned Prize-associated Rank set without synthesizing empty Ranks", async () => {
    const returnedOnly = { ...detail, ranks: [rank] } satisfies GachaDetail;
    renderDetail(publicClient({
      getGachaBySlug: vi.fn().mockResolvedValue(response({ data: returnedOnly })),
    }));

    expect(await screen.findByRole("heading", { name: rank.rank_name })).toBeInTheDocument();
    expect(document.querySelectorAll(".oripa-lineup__tier")).toHaveLength(1);
    expect(screen.queryByText("景品なしRank")).not.toBeInTheDocument();
  });

  it("orders multiple canonical Ranks by display_order with rank_id as a stable tie-breaker", async () => {
    const later = {
      ...rank,
      rank_id: "0198a001-0000-7000-8000-000000000012",
      rank_name: "2等",
      display_order: 20,
    };
    const earlier = {
      ...rank,
      rank_id: "0198a001-0000-7000-8000-000000000010",
      rank_name: "1等",
      display_order: 10,
    };
    const unordered = { ...detail, ranks: [later, earlier] } satisfies GachaDetail;
    renderDetail(publicClient({
      getGachaBySlug: vi.fn().mockResolvedValue(response({ data: unordered })),
    }));

    const first = await screen.findByRole("heading", { name: "1等" });
    const second = screen.getByRole("heading", { name: "2等" });
    expect(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("groups every prize in API order and shows its own total inventory only for opted-in ranks", async () => {
    renderDetail();
    await screen.findByRole("heading", { level: 1, name: detail.title });
    const tiles = [...document.querySelectorAll(".oripa-lineup__card")];
    expect(tiles).toHaveLength(detail.prizes!.length);
    expect(tiles.map((tile) => tile.getAttribute("aria-label"))).toEqual(detail.prizes!.map((prize) => prize.name));
    detail.prizes!.forEach((prize, index) => {
      const tile = tiles[index]! as HTMLElement;
      expect(tile.closest(".oripa-lineup__tier")).toHaveAttribute("aria-labelledby", `rank-${prize.rank_id}`);
      if (index < 3) {
        expect(within(tile).getByText(`${prize.total_inventory}点`)).toBeInTheDocument();
        expect(tile.querySelector("img")).toHaveAttribute("src", expect.stringContaining(prize.presentation_asset!.path));
      } else {
        expect(tile.querySelector(".oripa-lineup__stock")).toBeNull();
        expect(within(tile).getByText("画像を準備中")).toBeInTheDocument();
      }
    });
    expect(screen.queryByText(/設定総数/)).not.toBeInTheDocument();
    expect(screen.queryByText("10点")).not.toBeInTheDocument();
    expect(screen.queryByText("4点")).not.toBeInTheDocument();
  });

  it("keeps API prize order, zero inventory, and rank text for an absent image path", async () => {
    const prizes = [...detail.prizes!].reverse().map((prize) => ({ ...prize, total_inventory: 0 }));
    const changed = { ...detail, prizes, ranks: [{ ...rank, lineup_image: { ...rank.lineup_image, path: "" } }] } satisfies GachaDetail;
    renderDetail(publicClient({ getGachaBySlug: vi.fn().mockResolvedValue(response({ data: changed })) }));
    expect(await screen.findByText(rank.rank_name)).toBeInTheDocument();
    const tiles = [...document.querySelectorAll(".oripa-lineup__card")];
    expect(tiles.map((tile) => tile.getAttribute("aria-label"))).toEqual(prizes.filter((prize) => prize.rank_id === rank.rank_id).map((prize) => prize.name));
    expect(screen.getAllByText("0点")).toHaveLength(3);
  });

  it("accepts an omitted additive prize collection without inventing quantities", async () => {
    const legacy = { ...detail };
    delete legacy.prizes;
    renderDetail(publicClient({ getGachaBySlug: vi.fn().mockResolvedValue(response({ data: legacy })) }));
    await screen.findByRole("heading", { level: 1, name: detail.title });
    expect(document.querySelectorAll(".oripa-lineup__stock")).toHaveLength(0);
  });

  it("shows the canonical description once, beside the thumbnail and before the Prize lineup", async () => {
    const view = renderDetail();
    expect(await screen.findByRole("heading", { name: "このオリパについて" })).toBeInTheDocument();
    const info = view.container.querySelector(".oripa-detail__info");
    const prizes = screen.getByRole("region", { name: "景品ラインナップ" });
    const description = screen.getByRole("region", { name: "このオリパについて" });

    expect(info).toContainElement(description);
    expect(description).toHaveTextContent(detail.description!);
    expect(screen.getAllByText(detail.description!)).toHaveLength(1);
    expect(description.compareDocumentPosition(prizes) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("does not add a description section when the canonical description is absent", async () => {
    const withoutDescription = { ...detail, description: null } satisfies GachaDetail;
    renderDetail(publicClient({
      getGachaBySlug: vi.fn().mockResolvedValue(response({ data: withoutDescription })),
    }));
    expect(await screen.findByRole("heading", { level: 1, name: detail.title })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "このオリパについて" })).not.toBeInTheDocument();
  });

  it("distinguishes loading, configuration, not found, and typed errors", async () => {
    const pending = new Promise<never>(() => undefined);
    const loading = renderDetail(publicClient({ getGachaBySlug: vi.fn(() => pending) }));
    expect(screen.getByRole("status")).toHaveTextContent("オリパ詳細を読み込み中");
    loading.unmount();

    const configuration = renderDetail(null);
    expect(screen.getByText("オリパ詳細を表示できません")).toBeInTheDocument();
    expect(screen.getByText("現在、オリパ詳細を表示できません")).toBeInTheDocument();
    expect(screen.queryByText(/Catalog|CONFIGURATION/)).not.toBeInTheDocument();
    configuration.unmount();

    const notFoundProblem = new ApiProblemError({
      code: "CATALOG_NOT_FOUND",
      request_id: "request-detail-not-found",
      retryable: false,
      status: 404,
      title: "Catalog not found",
      type: "https://storefront.test/problems/catalog-not-found",
    });
    const notFound = renderDetail(publicClient({ getGachaBySlug: vi.fn().mockRejectedValue(notFoundProblem) }));
    expect(await screen.findByText("オリパが見つかりません")).toBeInTheDocument();
    notFound.unmount();

    const typedProblem = new ApiProblemError({
      code: "CATALOG_UNAVAILABLE",
      request_id: "request-detail-error",
      retryable: true,
      status: 503,
      title: "Catalog unavailable",
      type: "https://storefront.test/problems/catalog-unavailable",
    });
    renderDetail(publicClient({ getGachaPresentation: vi.fn().mockRejectedValue(typedProblem) }));
    expect(await screen.findByText("オリパ詳細を取得できませんでした")).toBeInTheDocument();
    expect(screen.getByText(/時間をおいて/)).toBeInTheDocument();
  });

  it("uses neutral fallbacks for a missing main image and a failed canonical lineup image", async () => {
    const missingAssets = {
      ...detail,
      presentation_asset: null,
    } satisfies GachaDetail;
    renderDetail(publicClient({ getGachaBySlug: vi.fn().mockResolvedValue(response({ data: missingAssets })) }));
    expect((await screen.findAllByText("画像を準備中")).length).toBeGreaterThan(0);
    expect(document.querySelector(".oripa-detail__visual img")).toBeNull();
    fireEvent.error(screen.getByRole("img", { name: rank.lineup_image.alt_text! }));
    expect(await screen.findByText(rank.rank_name)).toBeInTheDocument();
  });

  it("renders only Backend-returned draw counts and opens the confirmation straight from a count button", async () => {
    renderDetail();
    const one = await screen.findByRole("button", { name: "1回引く" });
    expect(screen.getByRole("button", { name: "5回引く" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "10回引く" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: "100回引く" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "10回引く" }));
    const dialog = screen.getByRole("dialog", { name: "抽選内容を確認" });
    expect(dialog).toHaveTextContent(`${detail.title} を${(detail.price_points * 10).toLocaleString()}コイン 消費して 10回 引きます。よろしいですか？`);
    expect(within(dialog).getByRole("button", { name: "オリパを引く" })).toBeEnabled();
    expect(within(dialog).queryByText("CONFIRM")).not.toBeInTheDocument();
    // 注意事項へのリンクは、確認を閉じて注意事項を開く
    fireEvent.click(within(dialog).getByRole("button", { name: "注意事項・ご利用条件" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByText("注意事項・ご利用条件").closest("details")).toHaveAttribute("open");
    expect(one).toBeEnabled();
  });

  it("links to the published commerce page and omits the notices action when there are no notices", async () => {
    renderDetail(publicClient({
      getGachaBySlug: vi.fn().mockResolvedValue(response({ data: { ...detail, notices: null, prizes: [] } })),
      listFooterPages: vi.fn().mockResolvedValue(response({ items: [{ slug: "commerce", title: "特定商取引法に基づく表記" }] })),
    }));
    fireEvent.click(await screen.findByRole("button", { name: "1回引く" }));
    const dialog = within(screen.getByRole("dialog"));
    expect(dialog.getByRole("link", { name: "特定商取引法に基づく表記" })).toHaveAttribute("href", "/pages/commerce");
    expect(dialog.queryByRole("button", { name: "注意事項・ご利用条件" })).not.toBeInTheDocument();
    fireEvent.click(dialog.getByRole("button", { name: "キャンセル" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("uses the canonical login CTA for an anonymous presentation", async () => {
    const anonymous: GachaPresentationState = {
      ...presentation,
      allowed_draw_counts: [],
      cta: { action: "login", reason: "authentication_required", state: "enabled" },
      eligible: false,
      ineligible_reason: "authentication_required",
      user_state: "unauthenticated",
    };
    renderDetail(publicClient({ getGachaPresentation: presentationResponse(anonymous) }));
    expect(await screen.findByRole("link", { name: "ログインして引く" })).toHaveAttribute("href", "/login");
  });

  it.each([
    ["coming_soon", "sale_not_started", "販売開始前", "販売開始前"],
    ["on_sale", "audience_not_eligible", "販売中", "対象外"],
    ["on_sale", "member_rank_not_eligible", "販売中", "対象外"],
    ["on_sale", "purchase_count_not_eligible", "販売中", "対象外"],
    ["on_sale", "purchase_amount_not_eligible", "販売中", "対象外"],
    ["sold_out", "sold_out", "完売", "SOLD OUT"],
    ["ended", "sale_ended", "販売終了", "販売終了"],
  ] as const)("renders the %s Backend sale state and its fixed disabled tray", async (saleState, reason, label, actionLabel) => {
    const next: GachaPresentationState = {
      ...presentation,
      allowed_draw_counts: [],
      cta: { action: null, reason, state: "hidden" },
      eligible: false,
      ineligible_reason: reason,
      sale_state: saleState,
    };
    renderDetail(publicClient({ getGachaPresentation: presentationResponse(next) }));
    expect((await screen.findAllByText(label)).length).toBeGreaterThan(0);
    expect(screen.getByLabelText("抽選オプション")).toHaveAttribute("data-cta-state", "hidden");
    expect(screen.getByRole("button", { name: actionLabel })).toBeDisabled();
    expect(screen.queryByLabelText("抽選回数")).not.toBeInTheDocument();
  });

  it("renders authenticated ineligibility and the returned daily count values", async () => {
    const limited: GachaPresentationState = {
      ...presentation,
      allowed_draw_counts: [],
      cta: { action: null, reason: "daily_limit_reached", state: "disabled" },
      daily_limit: { ...presentation.daily_limit, limit: 10, remaining: 0, unlimited: false, used: 10 },
      eligible: false,
      ineligible_reason: "daily_limit_reached",
    };
    renderDetail(publicClient({ getGachaPresentation: presentationResponse(limited) }));
    expect(await screen.findByText("本日の抽選上限に達しています。")).toBeInTheDocument();
    expect(screen.getByText(/お一人様 1日10口まで/)).toHaveTextContent("お一人様 1日10口まで（本日の残り 0口）");
    expect(screen.getByLabelText("抽選オプション")).toHaveAttribute("data-cta-state", "disabled");
  });

  it("renders the explicit unlimited daily state", async () => {
    const unlimited: GachaPresentationState = {
      ...presentation,
      daily_limit: { ...presentation.daily_limit, limit: 0, remaining: null, unlimited: true, used: null },
    };
    renderDetail(publicClient({ getGachaPresentation: presentationResponse(unlimited) }));
    expect(await screen.findByRole("button", { name: "1回引く" })).toBeEnabled();
    expect(screen.queryByText(/お一人様/)).not.toBeInTheDocument();
  });
});

it("resolves new detail, lineup and prize images through CloudFront", async () => {
  vi.stubEnv("NEXT_PUBLIC_ASSET_PUBLIC_BASE_URL", "https://cdn.example.test");
  try {
    const next = { ...detail,
      presentation_asset: { ...detail.presentation_asset!, path: "/gacha/detail.webp", media_type: "image" as const },
      ranks: detail.ranks.map((item) => ({ ...item, lineup_image: { ...item.lineup_image!, path: "/rank-masters/lineup.webp", media_type: "image" as const } })),
      prizes: detail.prizes!.map((item) => ({ ...item, presentation_asset: { ...item.presentation_asset!, path: "/gacha/prize.webp", media_type: "image" as const } })),
    };
    renderDetail(publicClient({ getGachaBySlug: vi.fn().mockResolvedValue(response({ data: next })) }));
    await screen.findByRole("heading", { level: 1, name: detail.title });
    expect(document.querySelector(".oripa-detail__visual img")).toHaveAttribute("src", "https://cdn.example.test/gacha/detail.webp");
    expect(document.querySelector(".rank-lineup-image img")).toHaveAttribute("src", "https://cdn.example.test/rank-masters/lineup.webp");
    expect(document.querySelector(".oripa-lineup__card img")).toHaveAttribute("src", "https://cdn.example.test/gacha/prize.webp");
  } finally { vi.unstubAllEnvs(); }
});

it("connects all formally classified lineup names to purchase notices without badges", async () => {
  const first = detail.prizes![0]!;
  const prizes = ["限定B", "限定D"].map((name, i) => ({ ...first, id: String(i), name, exchange_only: true }));
  renderDetail(publicClient({ getGachaBySlug: vi.fn().mockResolvedValue(response({ data: { ...detail, notices: null, prizes } })) }));
  const notice = await screen.findByRole("region", { name: "コイン交換限定景品の注意事項" });
  expect(within(notice).getAllByRole("listitem").map((item) => item.textContent)).toEqual(["限定B", "限定D"]);
  expect(screen.getByLabelText("限定B")).not.toHaveTextContent("コイン交換限定");
});
