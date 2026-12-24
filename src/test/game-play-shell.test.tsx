import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StorefrontShell } from "@/components/layout/storefront-shell";
import { isGamePlayPath } from "@/lib/routes/game";

let pathname = "/";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));
vi.mock("@/components/auth/member-access", () => ({ MemberRouteAccess: ({ children }: { children: React.ReactNode }) => children }));
vi.mock("@/components/points/point-client-provider", () => ({ PointClientProvider: ({ children }: { children: React.ReactNode }) => children }));
vi.mock("@/components/layout/site-header", () => ({ SiteHeader: () => <header>ヘッダー</header> }));
vi.mock("@/components/layout/site-footer", () => ({ SiteFooter: () => <footer>フッター</footer> }));
vi.mock("@/components/layout/mobile-bottom-navigation", () => ({ MobileBottomNavigation: () => <nav>下のメニュー</nav> }));

const id = "01a2a675-48ef-7390-bf00-a843f7af4aca";
afterEach(cleanup);

describe("ゲームの画面の外枠", () => {
  it("ゲームの画面だけ、ヘッダー・フッター・下のメニューを出さない", () => {
    pathname = `/game-gachas/${id}`;
    render(<StorefrontShell firstBuyLayoutEnabled={false}><p>ゲーム</p></StorefrontShell>);
    expect(screen.getByText("ゲーム")).toBeTruthy();
    for (const role of ["banner", "contentinfo", "navigation"]) expect(screen.queryByRole(role)).toBeNull();
  });
  it.each([`/game-gachas/${id}/how-to-play`, `/game-gachas/${id}/lineup`, `/game-gachas/${id}/returns`, "/gachas", "/"])("%s は、これまでどおり出す", (path) => {
    pathname = path;
    render(<StorefrontShell firstBuyLayoutEnabled={false}><p>本文</p></StorefrontShell>);
    for (const role of ["banner", "contentinfo", "navigation"]) expect(screen.getByRole(role)).toBeTruthy();
    expect(isGamePlayPath(path)).toBe(false);
  });
});
