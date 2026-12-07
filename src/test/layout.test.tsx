import { render, screen, waitFor, within } from "@testing-library/react";
import { PUBLIC_FOOTER_PAGES_FIXTURE } from "@oripa/storefront-testkit";
import { vi } from "vitest";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { MobileBottomNavigation } from "@/components/layout/mobile-bottom-navigation";
import { SessionProvider } from "@/components/auth/session-provider";
import { ToastProvider } from "@/components/common/toast-provider";
import { PublicClientProvider } from "@/components/catalog/public-client-provider";
import type { AuthClientAdapter } from "@/lib/platform";
import type { PublicCatalogAdapter } from "@/lib/platform";
import { PointClientProvider } from "@/components/points/point-client-provider";

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));

describe("shared layout", () => {
  beforeEach(() => vi.stubEnv("NEXT_PUBLIC_APP_NAME", "OripaZ"));
  afterEach(() => vi.unstubAllEnvs());

  it.each(["OripaZ", "Test Store", "オリポケ"])("renders the public header with app name %s", async (appName) => {
    vi.stubEnv("NEXT_PUBLIC_APP_NAME", appName);
    const client = {
      getCurrentSession: vi.fn().mockResolvedValue({ data: { authenticated: false, user: null }, metadata: { status: 200, idempotency_replayed: false } }),
    } as unknown as AuthClientAdapter;
    const view = render(<ToastProvider><SessionProvider client={client}><PointClientProvider client={null}><SiteHeader /></PointClientProvider></SessionProvider></ToastProvider>);
    expect(screen.getByRole("banner")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "パック" })).not.toBeInTheDocument();
    const mainNavigation = screen.getByRole("navigation", { name: "メインナビゲーション" });
    expect(Array.from(mainNavigation.querySelectorAll("a:not(.button)")).slice(0, 3).map((link) => [link.textContent, link.getAttribute("href")]))
      .toEqual([["オリパ", "/gachas"], ["コインを購入する", "/points"], ["お知らせ", "/notices"]]);
    // 獲得景品・マイページはログイン中だけ出す
    expect(mainNavigation.querySelector('a[href="/mypage/prizes"]')).toBeNull();
    expect(mainNavigation.querySelector('a[href="/mypage"]')).toBeNull();
    expect(screen.getByRole("link", { name: `${appName} ホーム` })).toBeInTheDocument();
    expect(screen.getByText(appName)).toBeInTheDocument();
    const brandImage = view.container.querySelector(appName === "オリポケ" ? ".wordmark__logo" : ".wordmark__mark");
    expect(brandImage).toHaveAttribute("src", appName === "オリポケ" ? "/brand/logo.webp" : "/brand/mark.svg");
    expect(brandImage).toHaveAttribute("aria-hidden", "true");
    expect(view.container).not.toHaveTextContent("LUXE PACK");
    expect((await screen.findAllByRole("link", { name: "新規登録" })).length).toBeGreaterThan(0);
    const mobileAccount = within(screen.getByRole("navigation", { name: "モバイルアカウント" }));
    expect(mobileAccount.getByRole("link", { name: "ログイン" })).toHaveAttribute("href", "/login");
    expect(mobileAccount.getByRole("link", { name: "新規登録" })).toHaveAttribute("href", "/register");
  });

  it.each(["OripaZ", "Test Store", "オリポケ"])("renders Backend-ordered Footer pages with app name %s", async (appName) => {
    vi.stubEnv("NEXT_PUBLIC_APP_NAME", appName);
    const secondPage = {
      id: "0198a001-0000-7000-8000-000000000304",
      slug: "privacy",
      title: "プライバシーポリシー",
    } as const;
    const client = {
      listFooterPages: vi.fn().mockResolvedValue({
        data: { items: [PUBLIC_FOOTER_PAGES_FIXTURE.response.items[0], secondPage] },
        metadata: { status: 200, idempotency_replayed: false },
      }),
    } as unknown as PublicCatalogAdapter;
    const view = render(<PublicClientProvider client={client}><SiteFooter /></PublicClientProvider>);
    expect(screen.getByRole("contentinfo")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "パック" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "コイン" })).toHaveAttribute("href", "/points");
    expect(screen.getByRole("link", { name: "お知らせ" })).toHaveAttribute("href", "/notices");
    expect(screen.getByText(appName)).toBeInTheDocument();
    expect(view.container.querySelector(".wordmark__mark")).toHaveAttribute("src", "/brand/mark.svg");
    expect(view.container).toHaveTextContent(`© ${appName}`);
    expect(view.container).not.toHaveTextContent("LUXE PACK");
    expect(screen.getByText("サイトについて")).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: "利用規約" })).toHaveAttribute("href", "/pages/terms");
    expect(screen.getByRole("link", { name: "プライバシーポリシー" })).toHaveAttribute("href", "/pages/privacy");
    expect(screen.queryByText(PUBLIC_FOOTER_PAGES_FIXTURE.excluded.footer_off.title)).not.toBeInTheDocument();
    expect(screen.queryByText(PUBLIC_FOOTER_PAGES_FIXTURE.excluded.outside_publication_period.title)).not.toBeInTheDocument();

    const labels = Array.from(view.container.querySelectorAll(".site-footer__information a"))
      .map((item) => item.textContent);
    expect(labels).toEqual(["利用規約", "プライバシーポリシー"]);
  });

  it("keeps the Footer intact for an empty canonical collection", async () => {
    const client = {
      listFooterPages: vi.fn().mockResolvedValue({
        data: { items: [] },
        metadata: { status: 200, idempotency_replayed: false },
      }),
    } as unknown as PublicCatalogAdapter;
    render(<PublicClientProvider client={client}><SiteFooter /></PublicClientProvider>);
    await waitFor(() => expect(client.listFooterPages).toHaveBeenCalledOnce());
    expect(screen.getByRole("contentinfo")).toBeInTheDocument();
    expect(screen.getByText("ご利用案内")).toBeInTheDocument();
    expect(screen.getByText("アカウント")).toBeInTheDocument();
    expect(screen.getByText("サイトについて")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "利用規約" })).not.toBeInTheDocument();
  });

  it("contains Footer navigation failures without breaking other regions", async () => {
    const client = {
      listFooterPages: vi.fn().mockRejectedValue(new Error("fixture transport failure")),
    } as unknown as PublicCatalogAdapter;
    render(<PublicClientProvider client={client}><SiteFooter /></PublicClientProvider>);
    await waitFor(() => expect(client.listFooterPages).toHaveBeenCalledOnce());
    expect(screen.getByRole("contentinfo")).toBeInTheDocument();
    expect(screen.getByText("OripaZ")).toBeInTheDocument();
    expect(screen.getByText("ご利用案内")).toBeInTheDocument();
    expect(screen.getByText("アカウント")).toBeInTheDocument();
  });

  it("renders mobile navigation", () => {
    render(<MobileBottomNavigation />);
    const navigation = screen.getByRole("navigation", { name: "モバイルナビゲーション" });
    expect(Array.from(navigation.querySelectorAll("a")).map((link) => [link.textContent, link.getAttribute("href")]))
      .toEqual([["ホーム", "/"], ["オリパ", "/gachas"], ["獲得景品", "/mypage/prizes"], ["お知らせ", "/notices"], ["マイページ", "/mypage"]]);
    expect(screen.getByRole("link", { name: /ホーム/ })).toHaveAttribute("aria-current", "page");
    expect(screen.queryByRole("link", { name: /コイン/ })).not.toBeInTheDocument();
  });
});
