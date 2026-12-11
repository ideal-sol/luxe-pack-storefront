import { fireEvent, render, screen, waitFor, waitForElementToBeRemoved, within } from "@testing-library/react";
import {
  PUBLIC_AUTH_FIXTURE,
  PUBLIC_POINT_BALANCE_FIXTURES,
  PUBLIC_POINT_PRODUCT_FIXTURES,
} from "@oripa/storefront-testkit";
import { vi } from "vitest";
import PointsPage from "@/app/points/page";
import { SessionProvider } from "@/components/auth/session-provider";
import { PointClientProvider } from "@/components/points/point-client-provider";
import type { AuthClientAdapter, AuthSession, PointClientAdapter, PointProductCollection } from "@/lib/platform";

const metadata = { idempotency_replayed: false, status: 200 } as const;
const jstDateTime = new Intl.DateTimeFormat("ja-JP", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Tokyo",
});

function authClient(session: AuthSession = PUBLIC_AUTH_FIXTURE.authenticated_session) {
  return {
    getCurrentSession: vi.fn().mockResolvedValue({ data: session, metadata }),
    getSmsVerificationStatus: vi.fn().mockResolvedValue({ data: { verified: true, phone: null, phone_masked: null, verified_at: null, challenge: null }, metadata }),
  } as unknown as AuthClientAdapter;
}

function pointClient({
  balance = PUBLIC_POINT_BALANCE_FIXTURES.positive,
  products = PUBLIC_POINT_PRODUCT_FIXTURES.authenticated_eligible,
}: {
  readonly balance?: typeof PUBLIC_POINT_BALANCE_FIXTURES.positive | typeof PUBLIC_POINT_BALANCE_FIXTURES.zero;
  readonly products?: PointProductCollection;
} = {}) {
  return {
    getWallet: vi.fn().mockResolvedValue({ data: balance, metadata }),
    listPointLedgerEntries: vi.fn(),
    listPointProducts: vi.fn().mockResolvedValue({ data: products, metadata }),
  } as unknown as PointClientAdapter;
}

function pointClientWithNonCanonicalProducts(products: unknown) {
  return {
    getWallet: vi.fn().mockResolvedValue({ data: PUBLIC_POINT_BALANCE_FIXTURES.positive, metadata }),
    listPointLedgerEntries: vi.fn(),
    listPointProducts: vi.fn().mockResolvedValue({ data: products, metadata }),
  } as unknown as PointClientAdapter;
}

async function renderPoints(client: PointClientAdapter, session: AuthSession = PUBLIC_AUTH_FIXTURE.authenticated_session) {
  const view = render(
    <SessionProvider client={authClient(session)}>
      <PointClientProvider client={client}><PointsPage /></PointClientProvider>
    </SessionProvider>,
  );
  // Observe the Product read before querying roles, independently of 24h eligibility.
  await waitForElementToBeRemoved(screen.getByText("コイン商品を読み込み中"));
  return view;
}

function selectAllUsers() {
  fireEvent.click(screen.getByRole("tab", { name: "すべてのお客様" }));
}

describe("SITE-032 Limited Bonus Coin presentation", () => {
  it("preserves the existing Product presentation when limited_bonus is omitted", async () => {
    const { limited_bonus: omittedLimitedBonus, ...product } = PUBLIC_POINT_PRODUCT_FIXTURES.authenticated_eligible.data[0];
    await renderPoints(pointClient({ products: { first_user_offer: PUBLIC_POINT_PRODUCT_FIXTURES.authenticated_after_first_purchase.first_user_offer, data: [product] } }));
    selectAllUsers();

    expect(omittedLimitedBonus).toBeDefined();
    expect(await screen.findByRole("heading", { name: "スタンダード1000コイン" })).toBeInTheDocument();
    expect(screen.getByText("1,100")).toBeInTheDocument();
    expect(document.querySelector(".coin-product__price")).toHaveTextContent("販売価格1,000円");
    expect(document.body).not.toHaveTextContent(/購入対象です。|購入可能|購入手続きは準備中/);
    expect(screen.getByRole("link", { name: "購入に進む" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "期間限定ボーナスコイン" })).not.toBeInTheDocument();
    expect(screen.queryByText("通常ボーナス")).not.toBeInTheDocument();
  });

  it("safely omits a Contract-external nullish Limited Bonus without treating it as a canonical fixture", async () => {
    const nonCanonicalTransportPayload = {
      data: [{ ...PUBLIC_POINT_PRODUCT_FIXTURES.authenticated_eligible.data[0], limited_bonus: null }],
    };
    await renderPoints(pointClientWithNonCanonicalProducts(nonCanonicalTransportPayload));

    expect(await screen.findByText("1,100")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "期間限定ボーナスコイン" })).not.toBeInTheDocument();
  });

  it("renders the active Backend state, canonical presentation, amount, and JST period", async () => {
    const canonical = PUBLIC_POINT_PRODUCT_FIXTURES.authenticated_eligible.data[0].limited_bonus;
    const original = structuredClone(canonical);
    await renderPoints(pointClient());
    selectAllUsers();

    const presentation = await screen.findByRole("region", { name: canonical.presentation.label });
    expect(presentation).toHaveAttribute("data-limited-bonus-state", canonical.state);
    expect(within(presentation).getByText(canonical.presentation.label)).toBeInTheDocument();
    expect(within(presentation).getByText(canonical.presentation.amount_text)).toBeInTheDocument();
    expect(within(presentation).getByText(jstDateTime.format(new Date(canonical.starts_at)))).toHaveAttribute("datetime", canonical.starts_at);
    expect(within(presentation).getByText(jstDateTime.format(new Date(canonical.ends_at)))).toHaveAttribute("datetime", canonical.ends_at);
    expect(canonical).toEqual(original);
  });

  it("renders the upcoming Backend state without deriving it from the current time", async () => {
    const products = PUBLIC_POINT_PRODUCT_FIXTURES.authenticated_after_first_purchase;
    const canonical = products.data[1].limited_bonus;
    await renderPoints(pointClient({ products }));
    fireEvent.click(screen.getByRole("tab", { name: "初回課金の方はこちら" }));

    const presentation = await screen.findByRole("region", { name: canonical.presentation.label });
    expect(presentation).toHaveAttribute("data-limited-bonus-state", "upcoming");
    expect(within(presentation).getByText(canonical.presentation.amount_text)).toBeInTheDocument();
    expect(within(presentation).getByText(jstDateTime.format(new Date(canonical.starts_at)))).toHaveAttribute("datetime", canonical.starts_at);
    expect(within(presentation).getByText(jstDateTime.format(new Date(canonical.ends_at)))).toHaveAttribute("datetime", canonical.ends_at);
  });

  it("omits the canonical inactive presentation when Backend is_visible is false", async () => {
    const canonical = PUBLIC_POINT_PRODUCT_FIXTURES.unavailable.data[0].limited_bonus;
    await renderPoints(pointClient({ products: PUBLIC_POINT_PRODUCT_FIXTURES.unavailable }));

    expect(await screen.findByRole("heading", { name: "スタンダード1000コイン" })).toBeInTheDocument();
    expect(canonical.state).toBe("inactive");
    expect(canonical.presentation.is_visible).toBe(false);
    expect(screen.queryByRole("region", { name: canonical.presentation.label })).not.toBeInTheDocument();
    expect(screen.queryByText(canonical.presentation.amount_text ?? "non-rendered-inactive-amount")).not.toBeInTheDocument();
  });

  it("keeps grant.total_points and Limited Bonus separate without adding a normal Bonus row", async () => {
    const product = PUBLIC_POINT_PRODUCT_FIXTURES.authenticated_eligible.data[0];
    await renderPoints(pointClient());
    selectAllUsers();

    const card = await screen.findByRole("article");
    expect(within(card).getByText(new Intl.NumberFormat("ja-JP").format(product.grant.total_points))).toBeInTheDocument();
    expect(within(card).getByText(product.limited_bonus.presentation.amount_text)).toBeInTheDocument();
    expect(card).not.toHaveTextContent(new Intl.NumberFormat("ja-JP").format(product.grant.total_points + product.limited_bonus.amount));
    expect(card.querySelector(".point-product-card__standard-bonus")).not.toBeInTheDocument();
    expect(within(card).queryByText("通常ボーナス")).not.toBeInTheDocument();
  });
});

describe("SITE-030 Coin Product read regression", () => {
  it("renders canonical totals and converts only Backend currency terminology", async () => {
    const client = pointClient();
    const originalTitle = PUBLIC_POINT_PRODUCT_FIXTURES.authenticated_eligible.data[0].title;
    const view = await renderPoints(client);
    selectAllUsers();

    await waitFor(() => expect(screen.getByLabelText("現在のコイン残高")).toHaveTextContent("1,000"));
    expect(await screen.findByRole("heading", { name: "スタンダード1000コイン" })).toBeInTheDocument();
    expect(screen.getByText("1,100")).toBeInTheDocument();
    expect(screen.getByText("コイン", { selector: ".coin-product__coins span" })).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent(/購入対象です。|購入可能|購入手続きは準備中/);
    const detailLink = screen.getByRole("link", { name: "購入に進む" });
    expect(detailLink).toHaveAttribute(
      "href",
      `/points/purchase/${PUBLIC_POINT_PRODUCT_FIXTURES.authenticated_eligible.data[0].id}`,
    );
    expect(detailLink.querySelector("button")).not.toBeInTheDocument();
    expect(client.getWallet).toHaveBeenCalledOnce();
    expect(client.listPointProducts).toHaveBeenCalledTimes(2);
    expect(PUBLIC_POINT_PRODUCT_FIXTURES.authenticated_eligible.data[0].title).toBe(originalTitle);
    expect(view.container).not.toHaveTextContent(/ポイント|\bpt\b/i);
  });

  it.each([
    ["active", PUBLIC_POINT_PRODUCT_FIXTURES.authenticated_eligible],
    ["unavailable", PUBLIC_POINT_PRODUCT_FIXTURES.authenticated_after_first_purchase],
    ["expired", PUBLIC_POINT_PRODUCT_FIXTURES.unavailable],
  ] as const)("renders normal all-users products independently of the %s 24h offer", async (state, products) => {
    const client = pointClient({ products });
    await renderPoints(client);

    expect(products.first_user_offer.state).toBe(state);
    expect(screen.getByRole("tab", {
      name: state === "active" ? "初回課金の方はこちら（24時間限定）" : "初回課金の方はこちら",
    })).toHaveAttribute("aria-selected", state === "active" ? "true" : "false");
    selectAllUsers();

    expect(screen.getByRole("tab", { name: "すべてのお客様" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("heading", { name: "スタンダード1000コイン" })).toBeInTheDocument();
    expect(client.listPointProducts).toHaveBeenCalledTimes(2);
  });

  it("encodes only the canonical public Product identifier in the detail Route", async () => {
    const canonical = PUBLIC_POINT_PRODUCT_FIXTURES.authenticated_eligible.data[0];
    const productId = "public/product?review=true";
    await renderPoints(pointClient({ products: { first_user_offer: PUBLIC_POINT_PRODUCT_FIXTURES.authenticated_eligible.first_user_offer, data: [{ ...canonical, id: productId }] } }));
    selectAllUsers();

    expect(await screen.findByRole("link", { name: "購入に進む" })).toHaveAttribute(
      "href",
      "/points/purchase/public%2Fproduct%3Freview%3Dtrue",
    );
  });

  it("B-6: 商品一覧より前に、コインの定価（1コイン＝1円）とボーナスの説明を常時表示する", async () => {
    await renderPoints(pointClient({ balance: PUBLIC_POINT_BALANCE_FIXTURES.zero, products: PUBLIC_POINT_PRODUCT_FIXTURES.anonymous_empty }));
    const notice = screen.getByRole("region", { name: "コインの定価は1コイン＝1円です。" });
    expect(notice).toHaveTextContent("割引販売を行う場合は、お支払金額に対してボーナスコインを付与いたします。お支払金額と付与されるコイン数は、各商品に表示しています。");
    const products = screen.getByRole("region", { name: "コイン商品" });
    expect(notice.compareDocumentPosition(products) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it.each([
    [PUBLIC_AUTH_FIXTURE.authenticated_session, PUBLIC_POINT_PRODUCT_FIXTURES.anonymous_empty],
    [PUBLIC_AUTH_FIXTURE.authenticated_session, PUBLIC_POINT_PRODUCT_FIXTURES.authenticated_eligible],
    [PUBLIC_AUTH_FIXTURE.anonymous_session, PUBLIC_POINT_PRODUCT_FIXTURES.anonymous],
  ])("商品数・ログイン状態にかかわらず商品一覧の後に未成年向け注記を表示する", async (session, productsResponse) => {
    await renderPoints(pointClient({ products: productsResponse }), session);
    const notice = screen.getByRole("region", { name: "未成年の方のご利用について" });
    expect(notice).toHaveTextContent("18歳未満の方はご利用いただけません。18歳以上20歳未満の方は、保護者の方の同意が必要です。コインの購入には上限を設けています。");
    const products = screen.getByRole("region", { name: "コイン商品" });
    expect(products.compareDocumentPosition(notice) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("keeps the minor notice visible during product loading and after a read failure", async () => {
    let rejectProducts!: (error: Error) => void;
    const client = pointClient();
    client.listPointProducts = vi.fn().mockReturnValue(new Promise((_, reject) => { rejectProducts = reject; }));
    render(<SessionProvider client={authClient()}><PointClientProvider client={client}><PointsPage /></PointClientProvider></SessionProvider>);
    expect(screen.getByText("コイン商品を読み込み中")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "未成年の方のご利用について" })).toBeInTheDocument();
    await waitFor(() => expect(client.listPointProducts).toHaveBeenCalled());
    rejectProducts(new Error("Product read failed"));
    await waitForElementToBeRemoved(screen.getByText("コイン商品を読み込み中"));
    expect(screen.getByRole("region", { name: "未成年の方のご利用について" })).toBeInTheDocument();
  });

  it("renders zero balance and a canonical empty product collection", async () => {
    await renderPoints(pointClient({ balance: PUBLIC_POINT_BALANCE_FIXTURES.zero, products: PUBLIC_POINT_PRODUCT_FIXTURES.anonymous_empty }));
    await waitFor(() => expect(screen.getByLabelText("現在のコイン残高")).toHaveTextContent("0"));
    expect(await screen.findByText("コイン商品はありません")).toBeInTheDocument();
    expect(screen.queryByRole("article")).not.toBeInTheDocument();
  });

  it("preserves category-relative Backend order and first-user eligibility", async () => {
    const first = PUBLIC_POINT_PRODUCT_FIXTURES.authenticated_eligible.data[1];
    const products: PointProductCollection = {
      first_user_offer: PUBLIC_POINT_PRODUCT_FIXTURES.authenticated_eligible.first_user_offer,
      data: [
        { ...first, id: "0198a001-0000-7000-8000-000000000399", title: "先に返された初回商品" },
        first,
        PUBLIC_POINT_PRODUCT_FIXTURES.authenticated_eligible.data[0],
      ],
    };
    await renderPoints(pointClient({ products }));
    expect(await screen.findByRole("tab", { name: "初回課金の方はこちら（24時間限定）" })).toHaveAttribute("aria-selected", "true");
    const headings = screen.getAllByRole("article").map((card) => within(card).getByRole("heading", { level: 3 }).textContent);
    expect(headings).toEqual(["先に返された初回商品", "初回限定1000コイン"]);
    expect(document.body).not.toHaveTextContent(/購入対象です。|購入可能|購入手続きは準備中/);
  });

  it("shows the Backend first-purchase ineligible reason without enabling purchase", async () => {
    await renderPoints(pointClient({ products: PUBLIC_POINT_PRODUCT_FIXTURES.authenticated_after_first_purchase }));
    fireEvent.click(await screen.findByRole("tab", { name: "初回課金の方はこちら" }));
    expect(await screen.findByText("この初回ユーザー商品は現在購入できません。")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "現在購入できません" })).toBeDisabled();
  });

  it("uses the canonical anonymous login CTA", async () => {
    const client = pointClient();
    client.listPointProducts = vi.fn().mockResolvedValue({ data: PUBLIC_POINT_PRODUCT_FIXTURES.anonymous, metadata });
    await renderPoints(client, PUBLIC_AUTH_FIXTURE.anonymous_session);
    expect(await screen.findByRole("link", { name: "ログインして購入に進む" })).toHaveAttribute("href", "/login");
    expect(screen.getByLabelText("現在のコイン残高")).toHaveTextContent("--");
    await waitFor(() => expect(client.getWallet).not.toHaveBeenCalled());
  });
});
