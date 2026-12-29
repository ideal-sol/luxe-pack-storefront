import { splitEndedGachas } from "@/components/catalog/gacha-sort";
import { metadata as homeMetadata } from "@/app/page";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ApiProblemError } from "@oripa/storefront-client";
import {
  PUBLIC_AUTH_FIXTURE,
  PUBLIC_GAME_CATALOG_FIXTURES as game,
  PUBLIC_CATALOG_FIXTURE,
  PUBLIC_CONTENT_FIXTURE,
  PUBLIC_GACHA_CATALOG_DISPLAY_FIXTURES,
  PUBLIC_TOP_BANNERS_FIXTURE,
} from "@oripa/storefront-testkit";
import { vi } from "vitest";
import { SessionProvider } from "@/components/auth/session-provider";
import { GachaCatalog } from "@/components/catalog/gacha-catalog";
import { GachaCard } from "@/components/catalog/gacha-card";
import { PublicClientProvider } from "@/components/catalog/public-client-provider";
import { HomeHeroCards } from "@/components/catalog/home-hero-cards";
import { PublicHome } from "@/components/catalog/public-home";
import type { AuthClientAdapter, GachaSummary, PublicCatalogAdapter } from "@/lib/platform";

const replace = vi.fn();
vi.mock("next/navigation", () => ({
  usePathname: () => "/gachas",
  useRouter: () => ({ replace }),
}));

const metadata = { idempotency_replayed: false, status: 200 } as const;
const summary = PUBLIC_CATALOG_FIXTURE.data;
const categoryCollection = { data: [summary.category] };
const gachaCollection = { data: [summary], meta: { has_more: false, next_cursor: null, page_size: 1 } };
const displayFixtures = PUBLIC_GACHA_CATALOG_DISPLAY_FIXTURES as unknown as Readonly<
  Record<keyof typeof PUBLIC_GACHA_CATALOG_DISPLAY_FIXTURES, GachaSummary>
>;

function response<T>(data: T) {
  return { data, metadata };
}

function publicClient(overrides: Partial<PublicCatalogAdapter> = {}): PublicCatalogAdapter {
  return {
    getNotice: vi.fn().mockResolvedValue(response(PUBLIC_CONTENT_FIXTURE.notice)),
    getStaticPage: vi.fn(),
    listGameGachas: vi.fn().mockResolvedValue(response({ items: [], nextCursor: null })),
    getGameLineup: vi.fn(),
    listLoginGachas: vi.fn().mockResolvedValue(response({ items: [] })),
    getLoginGacha: vi.fn(),
    listBanners: vi.fn().mockResolvedValue(response(PUBLIC_TOP_BANNERS_FIXTURE.response)),
    listGachaCategories: vi.fn().mockResolvedValue(response(categoryCollection)),
    listGachaTags: vi.fn().mockResolvedValue(response({ data: summary.tags })),
    listGachas: vi.fn().mockResolvedValue(response(gachaCollection)),
    listNotices: vi.fn().mockResolvedValue(response({ items: [PUBLIC_CONTENT_FIXTURE.notice], next_cursor: null })),
    ...overrides,
  } as PublicCatalogAdapter;
}

function renderPublic(ui: React.ReactNode, client: PublicCatalogAdapter | null) {
  return render(<PublicClientProvider client={client}>{ui}</PublicClientProvider>);
}

describe("home page search metadata", () => {
  it("uses its own title and description for search results", () => {
    const siteName = process.env.NEXT_PUBLIC_APP_NAME?.trim() || "OripaZ";
    expect(homeMetadata.title).toEqual({ absolute: `【公式】${siteName}｜ポケモンカード専門のオンラインオリパ` });
    expect(homeMetadata.description).toBe(`PSA10やシュリンク付き未開封BOXが当たる、ポケモンカード専門のオンラインオリパ「${siteName}」。当たったカードは最短即日発送、いらないカードはコインに交換できます。`);
    expect(homeMetadata.referrer).toBe("no-referrer");
  });
});

describe("public catalog UI", () => {
  it("renders multiple public gacha cards and detail links", async () => {
    renderPublic(
      <GachaCatalog />,
      publicClient({ listGachas: vi.fn().mockResolvedValue(response({ ...gachaCollection, data: [summary, summary] })) }),
    );
    expect(await screen.findAllByRole("link", { name: `${summary.title}の詳細を見る` })).toHaveLength(2);
    expect(screen.getAllByRole("link", { name: `${summary.title}の詳細を見る` })[0]).toHaveAttribute("href", `/gachas/${summary.slug}`);
  });

  it.each([
    ["on_sale", "販売中"],
    ["coming_soon", "販売開始前"],
    ["ended", "販売終了"],
    ["sold_out", "完売"],
    ["authenticated_eligible", "販売中"],
    ["authenticated_ineligible", "販売中"],
    ["anonymous", "販売中"],
  ] as const)("renders the Backend sale state of the %s presentation as the only status on the card", (fixtureName, saleLabel) => {
    const view = render(<GachaCard gacha={displayFixtures[fixtureName]} />);
    expect(Array.from(view.container.querySelectorAll(".oripa-tag")).map((tag) => tag.textContent))
      .toEqual([saleLabel, displayFixtures[fixtureName].category.name]);
    // 会員ごとの対象・対象外の文は、カードには出さない（オリパ詳細で出す）
    expect(view.container).not.toHaveTextContent(/抽選対象|対象条件|ログインが必要/);
  });

  it.each(["ended", "sold_out"] as const)("hides the price, the remaining count and the meter for %s items", (fixtureName) => {
    const fixture = displayFixtures[fixtureName];
    const view = render(<GachaCard gacha={fixture} />);
    expect(screen.queryByText(new Intl.NumberFormat("ja-JP").format(fixture.price_points))).not.toBeInTheDocument();
    expect(view.container.querySelector(".oripa-card__price")).toBeEmptyDOMElement();
    expect(view.container.querySelector(".oripa-card__rest")).toHaveTextContent(fixtureName === "ended" ? "販売終了" : "完売");
    expect(view.container).not.toHaveTextContent(/残り|コイン \/ 1回/);
    expect(view.container.querySelector(".oripa-card__meter")).toBeNull();
    expect(view.container.querySelector(".oripa-card")).toHaveAttribute("data-dimmed", "true");
  });

  it("shows Backend-enabled on-sale facts without the drawn count or a detail button", () => {
    const fixture = displayFixtures.on_sale;
    const view = render(<GachaCard gacha={fixture} />);
    expect(view.container.querySelector(".oripa-card__price")).toHaveTextContent(`${new Intl.NumberFormat("ja-JP").format(fixture.price_points)}コイン / 1回`);
    expect(screen.getByLabelText(`残り${fixture.remaining_count}口、全${fixture.total_count}口`)).toBeInTheDocument();
    expect(view.container.querySelector(".oripa-card__meter")).not.toBeNull();
    expect(view.container.querySelector(".oripa-card")).not.toHaveAttribute("data-dimmed");
    expect(view.container).not.toHaveTextContent(/抽選済み|詳細を見る/);
  });

  it("puts ended and sold-out items at the bottom, newest publish end first", async () => {
    const data = [
      { ...displayFixtures.ended, id: "ended-old", publish_end_at: "2026-11-01T00:00:00Z" },
      { ...displayFixtures.sold_out, id: "sold-out-no-end", publish_end_at: null },
      { ...displayFixtures.sold_out, id: "sold-out-new", publish_end_at: "2026-12-01T00:00:00Z" },
      displayFixtures.authenticated_ineligible,
    ];
    renderPublic(
      <GachaCatalog />,
      publicClient({ listGachas: vi.fn().mockResolvedValue(response({ ...gachaCollection, data })) }),
    );
    expect(await screen.findAllByRole("link", { name: `${summary.title}の詳細を見る` })).toHaveLength(4);
    expect(Array.from(document.querySelectorAll(".oripa-card .oripa-tag:first-child")).map((item) => item.textContent))
      .toEqual(["販売中", "完売", "販売終了", "完売"]);
  });

  it("orders ended items by publish end date, keeping items without one last", () => {
    const { active, ended } = splitEndedGachas([
      { ...displayFixtures.sold_out, id: "a", publish_end_at: null },
      { ...displayFixtures.ended, id: "b", publish_end_at: "2026-10-01T00:00:00Z" },
      { ...displayFixtures.on_sale, id: "c" },
      { ...displayFixtures.ended, id: "d", publish_end_at: "2026-12-05T00:00:00Z" },
    ]);
    expect(active.map((gacha) => gacha.id)).toEqual(["c"]);
    expect(ended.map((gacha) => gacha.id)).toEqual(["d", "b", "a"]);
  });

  it("distinguishes loading, empty, typed error, and configuration unavailable", async () => {
    const pending = new Promise<never>(() => undefined);
    const loading = renderPublic(<GachaCatalog />, publicClient({ listGachas: vi.fn(() => pending) }));
    expect(screen.getByRole("status")).toHaveTextContent("オリパを読み込み中");
    loading.unmount();

    const empty = renderPublic(
      <GachaCatalog />,
      publicClient({ listGachas: vi.fn().mockResolvedValue(response({ data: [], meta: { has_more: false, next_cursor: null, page_size: 0 } })) }),
    );
    await screen.findByText("オリパがありません");
    empty.unmount();

    const problem = new ApiProblemError({
      code: "CATALOG_UNAVAILABLE",
      request_id: "request-catalog-error",
      retryable: true,
      status: 503,
      title: "Catalog unavailable",
      type: "https://storefront.test/problems/catalog-unavailable",
    });
    const error = renderPublic(<GachaCatalog />, publicClient({ listGachas: vi.fn().mockRejectedValue(problem) }));
    await screen.findByText("オリパを取得できませんでした");
    expect(screen.getByText(/時間をおいて/)).toBeInTheDocument();
    error.unmount();

    renderPublic(<GachaCatalog />, null);
    expect(screen.getByText("オリパ一覧を表示できません")).toBeInTheDocument();
  });

  it("shows the neutral image fallback when the asset is missing", async () => {
    const withoutAsset = { ...summary, presentation_asset: null };
    renderPublic(
      <GachaCatalog />,
      publicClient({ listGachas: vi.fn().mockResolvedValue(response({ ...gachaCollection, data: [withoutAsset] })) }),
    );
    expect(await screen.findByRole("img", { name: summary.title })).toBeInTheDocument();
    expect(screen.getByText("画像を準備中")).toBeInTheDocument();
  });

  it("applies a canonical category filter, fetching up to 100 items", async () => {
    const listGachas = vi.fn().mockResolvedValue(response(gachaCollection));
    renderPublic(<GachaCatalog />, publicClient({ listGachas }));
    const category = await screen.findByRole("button", { name: summary.category.name });
    fireEvent.click(category);
    await waitFor(() => expect(listGachas).toHaveBeenLastCalledWith({ category: summary.category.slug, limit: 100 }));
    expect(replace).toHaveBeenCalledWith(`/gachas?category=${summary.category.slug}`);
  });

  it("lists oripas newest first by default, on both the list and home", async () => {
    const at = (id: string, publish_start_at: string) => ({ ...summary, id, publish_start_at, slug: id, title: id });
    const data = [at("old", "2026-11-01T03:00:00Z"), at("new", "2026-12-07T03:00:00Z"), at("mid", "2026-11-20T03:00:00Z")];
    const listGachas = () => vi.fn().mockResolvedValue(response({ ...gachaCollection, data }));
    const hrefs = (root: HTMLElement) => Array.from(root.querySelectorAll(".oripa-card a")).map((link) => link.getAttribute("href"));

    const list = renderPublic(<GachaCatalog />, publicClient({ listGachas: listGachas(), listLoginGachas: vi.fn().mockResolvedValue(response({ items: [] })) }));
    await screen.findByRole("link", { name: "newの詳細を見る" });
    expect(hrefs(list.container)).toEqual(["/gachas/new", "/gachas/mid", "/gachas/old"]);
    list.unmount();

    const home = renderPublic(<PublicHome />, publicClient({ listGachas: listGachas(), listLoginGachas: vi.fn().mockResolvedValue(response({ items: [] })) }));
    await screen.findByRole("link", { name: "newの詳細を見る" });
    expect(hrefs(home.container)).toEqual(["/gachas/new", "/gachas/mid", "/gachas/old"]);
    // いちばん新しい1枚を目立たせる
    expect(home.container.querySelector('.oripa-card[data-highlight="true"] a')).toHaveAttribute("href", "/gachas/new");
  });

  it("appends the next cursor page to 100 results and sorts the loaded set by sale start", async () => {
    const first = Array.from({ length: 100 }, (_, index) => ({
      ...summary, id: String(index), slug: String(index), publish_start_at: "2026-11-01T00:00:00Z",
    }));
    const listGachas = vi.fn()
      .mockResolvedValueOnce(response({ data: first, meta: { has_more: true, next_cursor: "next", page_size: 100 } }))
      .mockResolvedValueOnce(response({ ...gachaCollection, data: [{ ...summary, slug: "newest", publish_start_at: "2026-12-01T00:00:00Z" }] }));
    const view = renderPublic(<GachaCatalog />, publicClient({ listGachas }));
    const more = await waitFor(() => {
      const button = view.container.querySelector(".catalog-browser__more button");
      expect(button).toHaveTextContent("さらに表示");
      return button!;
    });
    expect(view.container.querySelectorAll(".oripa-card")).toHaveLength(100);
    fireEvent.click(more);
    await waitFor(() => expect(view.container.querySelectorAll(".oripa-card")).toHaveLength(101));
    expect(listGachas).toHaveBeenLastCalledWith({ cursor: "next", limit: 100 });
    expect(view.container.querySelector(".oripa-card a")).toHaveAttribute("href", "/gachas/newest");
    expect(view.container.querySelector(".catalog-browser__more")).not.toBeInTheDocument();
  });

  it("shows login-bonus oripas first, before the regular ones, only on the すべて filter", async () => {
    const login = { id: "login-1", gacha_type: "login_daily", price_points: 10, thumbnail: null, title: "毎日ログボ" };
    const listGachas = vi.fn().mockResolvedValue(response(gachaCollection));
    const view = renderPublic(<GachaCatalog />, publicClient({ listGachas, listLoginGachas: vi.fn().mockResolvedValue(response({ items: [login] })) }));
    expect(await screen.findByRole("link", { name: "毎日ログボの詳細を見る" })).toHaveAttribute("href", "/login-gachas/login-1");
    expect(Array.from(view.container.querySelectorAll(".oripa-card a")).map((link) => link.getAttribute("href")))
      .toEqual(["/login-gachas/login-1", `/gachas/${summary.slug}`]);
    expect(screen.queryByText(/PACKS/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: summary.category.name }));
    await waitFor(() => expect(listGachas).toHaveBeenLastCalledWith({ category: summary.category.slug, limit: 100 }));
    await screen.findByRole("link", { name: `${summary.title}の詳細を見る` });
    expect(screen.queryByRole("link", { name: "毎日ログボの詳細を見る" })).not.toBeInTheDocument();
  });

  it("requests the 100-item home lineup once, without filters, sorting or section headings (design 2026-11-13)", async () => {
    replace.mockClear();
    const client = publicClient();
    renderPublic(<PublicHome />, client);
    expect(await screen.findByRole("link", { name: `${summary.title}の詳細を見る` })).toHaveAttribute("href", `/gachas/${summary.slug}`);
    expect(client.listGachas).toHaveBeenCalledOnce();
    expect(client.listGachas).toHaveBeenCalledWith({ limit: 100 });
    expect(client.listGachaCategories).not.toHaveBeenCalled();
    expect(client.listGachaTags).not.toHaveBeenCalled();
    expect(screen.queryByRole("navigation", { name: /カテゴリー|タグ/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "並べ替え" })).not.toBeInTheDocument();
    for (const text of ["PICKUP", "無料・ログインボーナス", "オリパ一覧", "FIND YOUR PACK", "PACK LINEUP", "詳細を見る"]) {
      expect(screen.queryByText(text)).not.toBeInTheDocument();
    }
    expect(replace).not.toHaveBeenCalled();
  });

  it("puts login-bonus oripas at the top and highlights only the newest regular oripa", async () => {
    const second = { ...summary, id: "second", slug: "second", title: "2番目の企画" };
    const daily = { id: "login-1", gacha_type: "login_daily", price_points: 10, thumbnail: null, title: "毎日ログボ" };
    const signup = { id: "login-2", gacha_type: "signup_once", price_points: 0, thumbnail: null, title: "新規登録の1回" };
    const view = renderPublic(<PublicHome />, publicClient({
      listGachas: vi.fn().mockResolvedValue(response({ ...gachaCollection, data: [summary, second] })),
      listLoginGachas: vi.fn().mockResolvedValue(response({ items: [daily, signup] })),
    }));
    await screen.findByRole("link", { name: "毎日ログボの詳細を見る" });
    const cards = Array.from(view.container.querySelectorAll<HTMLElement>(".oripa-grid .oripa-card"));
    expect(cards.map((card) => card.querySelector("a")!.getAttribute("href")))
      .toEqual(["/login-gachas/login-1", "/login-gachas/login-2", `/gachas/${summary.slug}`, "/gachas/second"]);
    expect(cards.map((card) => card.getAttribute("data-highlight"))).toEqual([null, null, "true", null]);
    expect(cards[0]).toHaveTextContent("ログインボーナス");
    expect(cards[0]!.querySelector(".oripa-card__rest")).toHaveTextContent("1日1回");
    expect(cards[1]).toHaveTextContent("新規登録限定");
    expect(cards[1]!.querySelector(".oripa-card__price")).toHaveTextContent("無料");
    expect(cards[1]!.querySelector(".oripa-card__rest")).toHaveTextContent("1人1回");
    expect(cards[0]!.querySelector(".oripa-card__meter")).toBeNull();
  });

  it("keeps the regular oripas when the login-bonus request fails", async () => {
    renderPublic(<PublicHome />, publicClient({ listLoginGachas: vi.fn().mockRejectedValue(new Error("temporary failure")) }));
    expect(await screen.findByRole("link", { name: `${summary.title}の詳細を見る` })).toBeInTheDocument();
    expect(screen.queryByText("オリパを取得できませんでした")).not.toBeInTheDocument();
  });

  it("retries the home lineup after an error", async () => {
    const listGachas = vi.fn().mockRejectedValueOnce(new Error("temporary failure"))
      .mockResolvedValueOnce(response({ ...gachaCollection, data: [] }));
    renderPublic(<PublicHome />, publicClient({ listGachas }));
    await screen.findByText("オリパを取得できませんでした");
    fireEvent.click(screen.getByRole("button", { name: "再読み込み" }));
    await screen.findByText("ラインナップを準備中です");
    expect(listGachas).toHaveBeenLastCalledWith({ limit: 100 });
  });

  it("renders the campaign banners, the lineup and the notices on home", async () => {
    renderPublic(<PublicHome />, publicClient());
    await screen.findByRole("img", { name: PUBLIC_TOP_BANNERS_FIXTURE.response.items[0].title });
    expect(screen.getByRole("link", { name: "トップ表示バナーを見る" })).toHaveAttribute("href", "/gachas");
    expect(screen.getByRole("link", { name: `${summary.title}の詳細を見る` })).toHaveAttribute("href", `/gachas/${summary.slug}`);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByText(PUBLIC_CONTENT_FIXTURE.notice.title)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /一覧を見る/ })).toHaveAttribute("href", "/notices");
    expect(screen.getByRole("link", { name: new RegExp(PUBLIC_CONTENT_FIXTURE.notice.title) }))
      .toHaveAttribute("href", `/notices/${PUBLIC_CONTENT_FIXTURE.notice.id}`);
    expect(document.body).not.toHaveTextContent(/EMPTY|ERROR|NEWS|FLOW|SAFETY/);
  });

  it("distinguishes home loading, empty, typed error, and configuration unavailable", async () => {
    const pending = new Promise<never>(() => undefined);
    const loading = renderPublic(<PublicHome />, publicClient({ listGachas: vi.fn(() => pending) }));
    expect(screen.getByRole("status")).toHaveTextContent("オリパを読み込み中");
    loading.unmount();

    const emptyClient = publicClient({
      listBanners: vi.fn().mockResolvedValue(response({ items: [] })),
      listGachas: vi.fn().mockResolvedValue(response({ data: [], meta: { has_more: false, next_cursor: null, page_size: 0 } })),
      listNotices: vi.fn().mockResolvedValue(response({ items: [], next_cursor: null })),
    });
    const empty = renderPublic(<PublicHome />, emptyClient);
    await screen.findByText("ラインナップを準備中です");
    // バナー・お知らせが無いときは、その区画ごと出さない
    expect(screen.queryByRole("region", { name: "キャンペーン" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "お知らせ" })).not.toBeInTheDocument();
    empty.unmount();

    const problem = new ApiProblemError({
      code: "CATALOG_UNAVAILABLE",
      request_id: "request-home-error",
      retryable: true,
      status: 503,
      title: "Catalog unavailable",
      type: "https://storefront.test/problems/catalog-unavailable",
    });
    const error = renderPublic(<PublicHome />, publicClient({ listGachas: vi.fn().mockRejectedValue(problem) }));
    await screen.findByText("オリパを取得できませんでした");
    expect(screen.getByText(/時間をおいて/)).toBeInTheDocument();
    error.unmount();

    renderPublic(<PublicHome />, null);
    expect(screen.getByText("公開情報を表示できません")).toBeInTheDocument();
    expect(screen.getByText("現在、オリパ情報を表示できません")).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent(/Catalog|CONFIGURATION/);
  });

  it("keeps the lineup available while the Banner request is loading or fails, and shows no banner area", async () => {
    const pending = new Promise<never>(() => undefined);
    const loading = renderPublic(<PublicHome />, publicClient({ listBanners: vi.fn(() => pending) }));
    expect(await screen.findByRole("link", { name: `${summary.title}の詳細を見る` })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "キャンペーン" })).not.toBeInTheDocument();
    loading.unmount();

    renderPublic(<PublicHome />, publicClient({ listBanners: vi.fn().mockRejectedValue(new Error("temporary failure")) }));
    expect(await screen.findByRole("link", { name: `${summary.title}の詳細を見る` })).toHaveAttribute("href", `/gachas/${summary.slug}`);
    expect(screen.queryByRole("region", { name: "キャンペーン" })).not.toBeInTheDocument();
    expect(document.body).not.toHaveTextContent("バナーを取得できませんでした");
  });

  it("renders one canonical Banner without unnecessary Carousel controls", async () => {
    const banner = PUBLIC_TOP_BANNERS_FIXTURE.response.items[0];
    renderPublic(<PublicHome />, publicClient());
    expect(await screen.findByRole("img", { name: banner.title })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: `${banner.title}を見る` })).toHaveAttribute("href", banner.link_url);
    expect(screen.queryByText(banner.title)).not.toBeInTheDocument();
    expect(screen.queryByText("FEATURED")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "次のバナー" })).not.toBeInTheDocument();
  });

  it("renders every Backend-returned Banner and changes the active Carousel item", async () => {
    const first = PUBLIC_TOP_BANNERS_FIXTURE.response.items[0];
    const second = { ...first, id: "0198a001-0000-7000-8000-000000000315", link_url: "/notices", title: "お知らせバナー" };
    const returnedDespiteFixtureExclusion = {
      ...first,
      id: PUBLIC_TOP_BANNERS_FIXTURE.excluded.top_off.id,
      link_url: "https://example.com/banner",
      title: PUBLIC_TOP_BANNERS_FIXTURE.excluded.top_off.title,
    };
    renderPublic(
      <PublicHome />,
      publicClient({ listBanners: vi.fn().mockResolvedValue(response({ items: [first, second, returnedDespiteFixtureExclusion] })) }),
    );

    expect(await screen.findByRole("link", { name: `${first.title}を見る` })).toHaveAttribute("href", first.link_url);
    expect(screen.getByRole("link", { name: `${second.title}を見る` })).toHaveAttribute("href", second.link_url);
    expect(screen.getByRole("link", { name: `${returnedDespiteFixtureExclusion.title}を見る` }))
      .toHaveAttribute("href", returnedDespiteFixtureExclusion.link_url);
    expect(screen.getByRole("button", { name: "1件目のバナーを表示" })).toHaveAttribute("aria-current", "true");
    fireEvent.click(screen.getByRole("button", { name: "次のバナー" }));
    expect(screen.getByRole("button", { name: "2件目のバナーを表示" })).toHaveAttribute("aria-current", "true");
    fireEvent.keyDown(screen.getByRole("region", { name: "トップバナー" }), { key: "ArrowRight" });
    expect(screen.getByRole("button", { name: "3件目のバナーを表示" })).toHaveAttribute("aria-current", "true");
  });

  it("does not show a Banner that has no image, and invents no placeholder", async () => {
    const banner = { ...PUBLIC_TOP_BANNERS_FIXTURE.response.items[0], image_url: undefined };
    const view = renderPublic(<PublicHome />, publicClient({ listBanners: vi.fn().mockResolvedValue(response({ items: [banner] })) }));
    await screen.findByRole("link", { name: `${summary.title}の詳細を見る` });
    expect(view.container.querySelector(".campaign-banner")).toBeNull();
    expect(screen.queryByText("BANNER PREPARING")).not.toBeInTheDocument();
  });

  it("renders the public catalog while Session is still loading", async () => {
    const sessionPending = new Promise<never>(() => undefined);
    const authClient = {
      getCurrentSession: vi.fn(() => sessionPending),
    } as unknown as AuthClientAdapter;
    render(
      <SessionProvider client={authClient}>
        <PublicClientProvider client={publicClient()}><GachaCatalog /></PublicClientProvider>
      </SessionProvider>,
    );
    expect(await screen.findByRole("link", { name: `${summary.title}の詳細を見る` })).toBeInTheDocument();
  });

  it.each([
    ["unauthenticated", PUBLIC_AUTH_FIXTURE.anonymous_session],
    ["authenticated", PUBLIC_AUTH_FIXTURE.authenticated_session],
  ])("keeps public catalog visible for an %s Session", async (_, session) => {
    const authClient = {
      getCurrentSession: vi.fn().mockResolvedValue(response(session)),
    } as unknown as AuthClientAdapter;
    const view = render(
      <SessionProvider client={authClient}>
        <PublicClientProvider client={publicClient()}><GachaCatalog /></PublicClientProvider>
      </SessionProvider>,
    );
    expect(await screen.findByRole("link", { name: `${summary.title}の詳細を見る` })).toBeInTheDocument();
    view.unmount();
  });

});

it("resolves new TOP banners, catalog cards and decorative Gacha images through CloudFront", async () => {
  vi.stubEnv("NEXT_PUBLIC_ASSET_PUBLIC_BASE_URL", "https://cdn.example.test");
  try {
    const banners = { ...PUBLIC_TOP_BANNERS_FIXTURE.response, items: PUBLIC_TOP_BANNERS_FIXTURE.response.items.map((item) => ({ ...item, image_url: "/top-banner/New_Banner.webp" })) };
    const gacha = { ...summary, presentation_asset: { ...summary.presentation_asset!, path: "/gacha/New_Card.webp", media_type: "image" as const } };
    renderPublic(<><HomeHeroCards /><PublicHome /></>, publicClient({
      listBanners: vi.fn().mockResolvedValue(response(banners)),
      listGachas: vi.fn().mockResolvedValue(response({ ...gachaCollection, data: [gacha] })),
    }));
    await waitFor(() => expect(document.querySelector('.campaign-banner img')).toHaveAttribute("src", "https://cdn.example.test/top-banner/New_Banner.webp"));
    await waitFor(() => expect(document.querySelector('.home-hero__card img')).toHaveAttribute("src", "https://cdn.example.test/gacha/New_Card.webp"));
    expect(document.querySelector('.oripa-card img[src="https://cdn.example.test/gacha/New_Card.webp"]')).toHaveAttribute("src", "https://cdn.example.test/gacha/New_Card.webp");
  } finally { vi.unstubAllEnvs(); }
});

describe("purchase rights on regular catalog cards", () => {
  const blocked = PUBLIC_GACHA_CATALOG_DISPLAY_FIXTURES.charge_insufficient.presentation;
  const usable = {
    ...displayFixtures.authenticated_eligible.presentation!,
    daily_limit: { ...blocked.daily_limit, unlimited: true, remaining: null },
    purchase_right: { ...blocked.purchase_right, remaining_count: "9007199254740993" },
  };
  it.each([PublicHome, GachaCatalog])("uses only the list response and refreshes on restore %#", async View => {
    const listGachas = vi.fn().mockResolvedValueOnce(response({
      ...gachaCollection, data: [{ ...summary, presentation: usable }],
    })).mockResolvedValue(response(gachaCollection));
    const getGachaPresentation = vi.fn();
    renderPublic(<View />, publicClient({ listGachas, getGachaPresentation }));
    expect(await screen.findByText("9,007,199,254,740,993回")).toBeInTheDocument();
    expect(screen.getByText("今引ける")).toBeInTheDocument();
    fireEvent(window, new PageTransitionEvent("pageshow", { persisted: true }));
    await waitFor(() => expect(listGachas).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(document.querySelector(".oripa-charge")).toBeNull());
    expect(getGachaPresentation).not.toHaveBeenCalled();
  });
  it.each([
    { ...usable, purchase_right: null },
    { ...usable, sale_state: "ended" as const },
    { ...usable, sale_state: "sold_out" as const },
    { ...usable, purchase_right: { ...usable.purchase_right, closed: true } },
  ])("omits the charge panel when unavailable or closed %#", presentation => {
    render(<GachaCard gacha={{ ...summary, presentation } as GachaSummary} />);
    expect(document.querySelector(".oripa-charge")).toBeNull();
    expect(screen.queryByText(/あと .*回/)).toBeNull();
  });
  const cells = () => [...document.querySelectorAll(".oripa-charge__cell")].map(cell => cell.textContent);
  it("keeps the full balance when fewer draws are left today", () => {
    const presentation = {
      ...usable, allowed_draw_counts: [1],
      daily_limit: { ...usable.daily_limit, unlimited: false, limit: 10, used: 9, remaining: 1 },
      purchase_right: { ...usable.purchase_right, remaining_count: "2" },
    };
    render(<GachaCard gacha={{ ...summary, presentation } as GachaSummary} />);
    expect(cells()[1]).toBe("保有権利2回");
  });
  it.each([
    { ...usable, allowed_draw_counts: [] },
    { ...usable, eligible: false },
    { ...usable, cta: { ...usable.cta, state: "disabled" as const } },
    { ...usable, cta: { ...usable.cta, action: "login" as const } },
  ])("shows held rights without promising a draw %#", presentation => {
    render(<GachaCard gacha={{ ...summary, presentation } as GachaSummary} />);
    expect(cells()[1]).toBe("保有権利9,007,199,254,740,993回");
  });
  it("keeps unused rights available at the earning cap", () => {
    const right = { ...blocked.purchase_right, earned_count: "3", used_count: "1", remaining_count: "2", amount_to_next: null };
    render(<GachaCard gacha={{ ...summary, presentation: { ...usable, purchase_right: right, allowed_draw_counts: [1] } } as GachaSummary} />);
    expect(cells()).toEqual(["チャージ上限に到達お一人様 3回まで", "今引ける2回", "残り挑戦枠2 / 3"]);
  });
  it("shows the next charge, usable count and slots for a member who still needs to buy", () => {
    render(<GachaCard gacha={{ ...summary, presentation: blocked } as GachaSummary} />);
    expect(cells()).toEqual(["チャージあと ¥3,000¥2,000 / ¥5,000", "今引ける0回", "残り挑戦枠3 / 3"]);
  });
  it("shows zero for guests and keeps the slots at the cap", () => {
    render(<GachaCard gacha={{ ...summary, presentation: displayFixtures.charge_anonymous.presentation! } as GachaSummary} />);
    expect(cells()).toEqual(["チャージあと ¥5,000¥0 / ¥5,000", "今引ける0回", "残り挑戦枠3 / 3"]);
  });
  it("counts slots as the cap minus draws and marks the cap", () => {
    const right = { ...blocked.purchase_right, counted_amount: "16000", earned_count: "3", used_count: "3", remaining_count: "0", amount_to_next: null };
    render(<GachaCard gacha={{ ...summary, presentation: { ...blocked, purchase_right: right } } as GachaSummary} />);
    expect(cells()).toEqual(["チャージ上限に到達お一人様 3回まで", "今引ける0回", "残り挑戦枠0 / 3"]);
  });
  it("keeps the progress at zero after a refund and hides slots without a cap", () => {
    const right = { ...blocked.purchase_right, max_count: null, counted_amount: "4000", earned_count: "0", used_count: "1", remaining_count: "0", amount_to_next: "6000" };
    render(<GachaCard gacha={{ ...summary, presentation: { ...blocked, purchase_right: right } } as GachaSummary} />);
    expect(cells()).toEqual(["チャージあと ¥6,000¥0 / ¥5,000", "今引ける0回"]);
  });
});

describe("game cards", () => {
  const card = { ...game.page.items[0]!, title: "鉱山", minBetCoin: 300, maxBetCoin: 5000 };
  const second = { ...card, id: game.history.items[0]!.roundId, title: "洞窟", publicState: "paused" };
  const error = (code: string) => new ApiProblemError({
    code, status: 422, request_id: "request-game", title: "Invalid", type: "about:blank", retryable: false,
  });
  const first = response({ items: [card], nextCursor: "+/a=" });
  const last = response({ items: [second], nextCursor: null });
  it.each([PublicHome, GachaCatalog])("orders game, login, regular, charge and ended groups %#", async View => {
    const listGameGachas = vi.fn().mockResolvedValue(response({ items: [card, card, second], nextCursor: null }));
    const client = publicClient({
      listGameGachas,
      listLoginGachas: vi.fn().mockResolvedValue(response({ items: [{ id: "login", title: "限定", price_points: 0 }] })),
      listGachas: vi.fn().mockResolvedValue(response({ ...gachaCollection, data: [
        { ...displayFixtures.ended, id: "end" }, { ...displayFixtures.charge_insufficient, id: "charge" },
        { ...displayFixtures.on_sale, id: "regular" },
      ] })),
    });
    const { container } = renderPublic(<View />, client);
    await screen.findByLabelText("鉱山", { selector: "article" });
    await waitFor(() => expect(container.querySelectorAll(".oripa-card")).toHaveLength(6));
    // 実績還元率へのリンクは、小さいゲームのカードに1つずつ付く。並び順はカード本体のリンクで見る。
    expect(container.querySelectorAll(".game-card .game-card__returns")).toHaveLength(2);
    const links = [...container.querySelectorAll(".oripa-card__link")].map(a => a.getAttribute("href"));
    // ゲーム → ログインボーナス・新規限定 → 通常（新着順） → 販売終了（2026-12-23 先方のご要望）
    expect(links.slice(0, 2)).toEqual([card, second].map(item => "/game-gachas/" + item.id));
    expect(links[2]).toContain("login-gachas");
    expect(container.querySelectorAll(".oripa-card")[5]).toHaveTextContent("販売終了");
    expect(container.querySelectorAll(".oripa-card")[4]).not.toHaveTextContent("販売終了");
    expect(container.querySelectorAll(".game-card .oripa-charge, .game-card[data-highlight=true]")).toHaveLength(0);
    expect(container.querySelector(".oripa-charge")).toBeInTheDocument();
    // ガチャ名と必要コインは出さず、「遊び方」「このガチャで遊ぶ」を置く（2026-12-24）。
    expect(screen.queryByText("鉱山")).toBeNull();
    expect(screen.queryByText("300〜5,000 コイン")).toBeNull();
    expect(screen.getAllByRole("link", { name: "遊び方" })).toHaveLength(2);
    expect(screen.getAllByRole("button", { name: "このガチャで遊ぶ" })).toHaveLength(1);
    expect(screen.getByText("一時停止中")).toBeInTheDocument();
    expect(screen.getByText("一時停止")).toBeInTheDocument();
    fireEvent(window, new PageTransitionEvent("pageshow", { persisted: true }));
    await waitFor(() => expect(listGameGachas).toHaveBeenCalledTimes(2));
    expect(await screen.findAllByLabelText("鉱山", { selector: "article" })).toHaveLength(1);
  });

  it.each(["", "pokemon", "game"])("starts with the tabs and no visible title, so the tabs keep one position (%s)", async (initialCategory) => {
    const { container } = renderPublic(<GachaCatalog initialCategory={initialCategory} />, publicClient({}));
    await screen.findByRole("button", { name: "すべて" });
    expect(container.querySelector(".catalog-browser")!.firstElementChild).toBe(screen.getByRole("navigation", { name: "オリパの絞り込み" }));
    expect(container.querySelector(".page-title")).toBeNull();
  });

  it.each([PublicHome, GachaCatalog])("keeps game only and ordinary only on independent errors %#", async View => {
    for (const fail of ["games", "ordinary", "empty"]) {
      const view = renderPublic(<View />, publicClient({
        listGachas: fail === "ordinary" ? vi.fn().mockRejectedValue(new Error()) :
          vi.fn().mockResolvedValue(response({ ...gachaCollection, data: fail === "empty" ? [] : [summary] })),
        listGameGachas: fail === "games" ? vi.fn().mockRejectedValue(new Error()) : vi.fn().mockResolvedValue(last),
      }));
      if (fail === "games") {
        await screen.findByText("ゲームオリパを取得できませんでした。");
        expect(view.container.querySelector(".oripa-card")).toBeInTheDocument();
      } else {
        await screen.findByLabelText("洞窟", { selector: "article" });
        expect(screen.queryByText(/オリパがありません|ラインナップを準備中/)).toBeNull();
      }
      view.unmount();
    }
  });

  it("drops all game pages once on expiry, preserves category and ignores duplicate clicks", async () => {
    const listGameGachas = vi.fn().mockResolvedValueOnce(first)
      .mockResolvedValueOnce(response({ items: [second], nextCursor: "next" }))
      .mockRejectedValueOnce(error("GAME_CURSOR_EXPIRED")).mockResolvedValueOnce(last);
    renderPublic(<GachaCatalog initialCategory="cards" />, publicClient({ listGameGachas }));
    const more = await screen.findByText("ゲームオリパをさらに表示");
    fireEvent.click(more);
    fireEvent.click(more);
    await screen.findByLabelText("洞窟", { selector: "article" });
    expect(screen.getByLabelText("鉱山", { selector: "article" })).toBeInTheDocument();
    fireEvent.click(screen.getByText("ゲームオリパをさらに表示"));
    await waitFor(() => expect(listGameGachas).toHaveBeenCalledTimes(4));
    expect(listGameGachas.mock.calls.map(([q]) => q)).toEqual([{}, { cursor: "+/a=" }, { cursor: "next" }, {}]
      .map(extra => ({ category: "cards", limit: 100, ...extra })));
    expect(await screen.findByLabelText("洞窟", { selector: "article" })).toBeInTheDocument();
    expect(screen.queryByLabelText("鉱山", { selector: "article" })).toBeNull();
    expect(screen.queryByText("ゲームオリパをさらに表示")).toBeNull();
  });

  it.each([["GAME_CURSOR_EXPIRED", 2], ["INVALID_GAME_INPUT", 1], ["OTHER", 1]] as const)(
    "bounds retries for %s", async (code, count) => {
      const listGameGachas = vi.fn().mockRejectedValue(error(code));
      renderPublic(<GachaCatalog />, publicClient({ listGameGachas }));
      const reload = await screen.findByText("ゲームオリパを再読み込み");
      expect(listGameGachas).toHaveBeenCalledTimes(count);
      listGameGachas.mockResolvedValue(last);
      fireEvent.click(reload);
      await screen.findByLabelText("洞窟", { selector: "article" });
    });

  it("ignores delayed previous category pages", async () => {
    let release!: (item: unknown) => void;
    const listGameGachas = vi.fn().mockResolvedValueOnce(first)
      .mockImplementationOnce(() => new Promise(ok => { release = ok; })).mockResolvedValue(last);
    renderPublic(<GachaCatalog />, publicClient({ listGameGachas }));
    fireEvent.click(await screen.findByText("ゲームオリパをさらに表示"));
    fireEvent.click(screen.getByRole("button", { name: summary.category.name }));
    await screen.findByLabelText("洞窟", { selector: "article" });
    release(first);
    await new Promise(ok => setTimeout(ok, 0));
    expect(screen.queryByLabelText("鉱山", { selector: "article" })).toBeNull();
  });
});
