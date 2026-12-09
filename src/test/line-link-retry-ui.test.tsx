import { PUBLIC_EXTERNAL_IDENTITY_FIXTURE } from "@oripa/storefront-testkit";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LineLinkRetry } from "@/components/account/line-link-retry";
import { contactLoginReturn } from "@/lib/contact-return";
import { lineLinkLoginRoute, lineLinkRetryRoute, publicRoutes } from "@/lib/routes/navigation";

const session = vi.hoisted(() => ({ status: "unauthenticated" as string }));
vi.mock("@/components/auth/session-provider", () => ({ useSession: () => ({ state: { status: session.status } }) }));

/** LINE連携 別ブラウザへ戻ったときの案内（改修指示 v1.1 §4.2） */
describe("LINE連携の失敗の案内", () => {
  beforeEach(() => { session.status = "unauthenticated"; });

  it("is a public route that Platform can send a visitor to", () => {
    expect(lineLinkRetryRoute).toBe("/line-link/retry");
    expect(PUBLIC_EXTERNAL_IDENTITY_FIXTURE.line_browser_retry).toEqual({
      status: 303,
      location: lineLinkRetryRoute,
    });
    expect(publicRoutes).toContain("/line-link/retry");
  });

  it("explains what to do in Japanese and sends a visitor to login, returning to the LINE screen", () => {
    const view = render(<LineLinkRetry />);
    expect(view.container).toHaveTextContent("LINE認証のあとに別のブラウザが開いた、または認証の有効期限が切れた可能性があります。");
    expect(view.container).toHaveTextContent("このブラウザでログインし、もう一度LINE連携をお試しください。");
    expect(screen.getByRole("link", { name: "ログインしてLINE連携へ進む" })).toHaveAttribute("href", "/login?returnTo=%2Fmypage%2Fline");
    expect(lineLinkLoginRoute).toBe("/login?returnTo=%2Fmypage%2Fline");
    expect(screen.queryByRole("link", { name: "LINE連携の画面へ" })).not.toBeInTheDocument();
    expect(view.container).not.toHaveTextContent(/EXTERNAL_IDENTITY|AUTHENTICATION_FAILED|request_id|401/);
  });

  it("sends a logged-in member straight to the LINE screen", () => {
    session.status = "authenticated";
    render(<LineLinkRetry />);
    expect(screen.getByRole("link", { name: "LINE連携の画面へ" })).toHaveAttribute("href", "/mypage/line");
    expect(screen.queryByRole("link", { name: "ログインしてLINE連携へ進む" })).not.toBeInTheDocument();
  });

  it("allows only the exact LINE screen path as a login destination", () => {
    expect(contactLoginReturn("/mypage/line")).toBe("/mypage/line");
    for (const value of ["/mypage/line?x=1", "/mypage/line/", "/mypage/lines", "//evil.example/mypage/line", "https://evil.example/mypage/line", "/mypage/line#x", "/mypage/prizes"]) {
      expect(contactLoginReturn(value)).toBe("/mypage");
    }
    // 既存の許可は変えない
    expect(contactLoginReturn("/contact")).toBe("/contact");
    expect(contactLoginReturn(undefined)).toBe("/mypage");
  });
});
