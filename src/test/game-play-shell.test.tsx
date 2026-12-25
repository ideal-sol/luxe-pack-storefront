import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ToastProvider, useToast } from "@/components/common/toast-provider";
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
  it("ヘッダーのないプレイ画面でも通知を表示し、閉じられる", () => {
    function Notify() {
      const { showToast } = useToast();
      return <button onClick={() => showToast("通知", "接続を確認しました")}>通知を表示</button>;
    }
    pathname = `/game-gachas/${id}`;
    render(<ToastProvider><StorefrontShell firstBuyLayoutEnabled={false}><Notify /></StorefrontShell></ToastProvider>);
    fireEvent.click(screen.getByText("通知を表示"));
    expect(screen.getByText("接続を確認しました")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "通知を閉じる" }));
    expect(screen.queryByText("接続を確認しました")).toBeNull();
  });

  it.each(["", "/", "?from=/gachas", "/?from=/gachas#play"])("プレイ画面は共通ナビゲーションを出さない %s", (suffix) => {
    pathname = `/game-gachas/${id}${suffix}`;
    render(<StorefrontShell firstBuyLayoutEnabled={false}><p>ゲーム</p></StorefrontShell>);
    expect(screen.getByText("ゲーム")).toBeTruthy();
    expect(screen.getByRole("main")).toHaveClass("site-main--game-play");
    for (const role of ["banner", "contentinfo", "navigation"]) expect(screen.queryByRole(role)).toBeNull();
  });
  it.each([`/game-gachas/${id}/how-to-play`, `/game-gachas/${id}/lineup`, `/game-gachas/${id}/returns`,
    "/game-gachas/?from=list", "/gachas?category=game", "/gachas", "/"])("%s は、これまでどおり出す", (path) => {
    pathname = path;
    render(<StorefrontShell firstBuyLayoutEnabled={false}><p>本文</p></StorefrontShell>);
    for (const role of ["banner", "contentinfo", "navigation"]) expect(screen.getByRole(role)).toBeTruthy();
    expect(isGamePlayPath(path)).toBe(false);
  });
});
