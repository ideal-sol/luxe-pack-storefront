import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Children, isValidElement } from "react";
import { vi } from "vitest";
import MyPage from "@/app/mypage/page";
import { SessionProvider } from "@/components/auth/session-provider";
import { MyPageTop } from "@/components/account/my-page-top";
import { ToastProvider } from "@/components/common/toast-provider";
import { MobileBottomNavigation } from "@/components/layout/mobile-bottom-navigation";
import type { AuthClientAdapter, AuthSession } from "@/lib/platform";
import {
  accountNavigation,
  createMyPageSupportNavigation,
  lineAccountRoute,
  myPageAccountNavigation,
  myPageMainNavigation,
  publicRoutes,
  smsVerificationRoute,
} from "@/lib/routes/navigation";
import { markSmsRegistrationPrompt } from "@/lib/sms-registration-prompt";

const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ usePathname: () => "/mypage", useRouter: () => ({ push }) }));
const { loadMyMemberRank } = vi.hoisted(() => ({ loadMyMemberRank: vi.fn() }));
vi.mock("@/lib/platform/member-rank-client", async (original) => ({ ...await original<object>(), loadMyMemberRank }));
beforeEach(() => { loadMyMemberRank.mockReset(); loadMyMemberRank.mockResolvedValue(disabledRank); });

const disabledRank = { enabled: false, rank: null, period: null, rank_points: null, next_rank: null, maintain: null, demotion_protection: null, benefits: null, as_of: null };
function enabledRank(rank: { code: string; name: string; level: number }, next: { code: string; name: string; reach_line: number; remaining: number } | null) {
  return { enabled: true, rank, period: { month: "2026-11-01", resets_at: "2026-11-30T15:00:00Z" }, rank_points: 42000, next_rank: next, maintain: null, demotion_protection: null, benefits: null, as_of: "2026-11-01T08:00:00Z" };
}

const authenticated: AuthSession = {
  authenticated: true,
  user: {
    email_verified: true,
    id: "0198a001-0000-7000-8000-000000000601",
    state: "active",
  },
};
const anonymous: AuthSession = { authenticated: false, user: null };
const metadata = { idempotency_replayed: false, status: 200 } as const;
const contactHref = "https://contact.example.test/";

function response<T>(data: T) {
  return { data, metadata };
}

function client(session: AuthSession = authenticated, overrides: Partial<AuthClientAdapter> = {}): AuthClientAdapter {
  return {
    completeEmailVerification: vi.fn(),
    getCurrentSession: vi.fn().mockResolvedValue(response(session)),
    getSmsVerificationStatus: vi.fn().mockResolvedValue(response({ challenge: null, phone: "+819012345678", phone_masked: "+819****5678", verified: true, verified_at: "2026-09-02T10:00:00Z" })),
    login: vi.fn(),
    logout: vi.fn().mockResolvedValue({ data: undefined, metadata: { ...metadata, status: 204 } }),
    register: vi.fn(),
    resendEmailVerification: vi.fn(),
    ...overrides,
  } as AuthClientAdapter;
}

function renderMyPage(
  authClient: AuthClientAdapter | null,
  accountUpdated?: "email" | "password",
  configuredContactHref: string | null = contactHref,
) {
  return render(
    <ToastProvider>
      <SessionProvider client={authClient}>
        <MyPageTop {...(accountUpdated ? { accountUpdated } : {})} {...(configuredContactHref ? { contactHref: configuredContactHref } : {})} />
      </SessionProvider>
    </ToastProvider>,
  );
}

async function configuredContactHref() {
  const page = await MyPage({});
  const myPageTop = Children.toArray(page.props.children).find(
    (child) => isValidElement(child) && child.type === MyPageTop,
  );
  return isValidElement<{ readonly contactHref?: string }>(myPageTop) ? myPageTop.props.contactHref : undefined;
}

describe("my page top", () => {
  beforeEach(() => {
    push.mockReset();
    window.sessionStorage.clear();
  });
  it("reads the contact destination from server-side APP_CONTACT", async () => {
    const original = process.env.APP_CONTACT;
    try {
      process.env.APP_CONTACT = `  ${contactHref}  `;
      expect(await configuredContactHref()).toBe(contactHref);
      process.env.APP_CONTACT = "   ";
      expect(await configuredContactHref()).toBeUndefined();
    } finally {
      if (original === undefined) delete process.env.APP_CONTACT;
      else process.env.APP_CONTACT = original;
    }
  });
  it("copies the member ID with one click and reports the result", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    renderMyPage(client());
    fireEvent.click(await screen.findByRole("button", { name: "会員IDをコピー" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(authenticated.user!.id));
    expect(await screen.findByText("会員IDをコピーしました。")).toBeInTheDocument();
  });
  it("tells the member how to copy manually when the clipboard is unavailable", async () => {
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: vi.fn().mockRejectedValue(new Error("denied")) } });
    renderMyPage(client());
    fireEvent.click(await screen.findByRole("button", { name: "会員IDをコピー" }));
    expect(await screen.findByText(/会員IDを長押し/)).toBeInTheDocument();
  });
  it("renders only the canonical Session summary for an authenticated member", async () => {
    renderMyPage(client());
    expect(await screen.findByRole("navigation", { name: "マイページのメニュー" })).toBeInTheDocument();
    // デザイン 10：「会員メニュー」の面、マーク、英語の小見出しは出さない
    expect(screen.queryByRole("heading", { name: "会員メニュー" })).not.toBeInTheDocument();
    expect(document.querySelector("img")).not.toBeInTheDocument();
    expect(document.body).not.toHaveTextContent(/MEMBER ACCOUNT|PURCHASES|COINS|DRAW HISTORY|PRIZES|MEMBER RANK/);
    expect(screen.getByText("メール認証")).toBeInTheDocument();
    expect(screen.getByText("確認済み")).toBeInTheDocument();
    expect(screen.getByText("アカウント状態")).toBeInTheDocument();
    expect(screen.getByText("利用中")).toBeInTheDocument();
    expect(screen.getByText("会員ID")).toBeInTheDocument();
    expect(screen.getByText(authenticated.user!.id)).toBeInTheDocument();
    expect(screen.queryByText(/\d+pt/i)).not.toBeInTheDocument();
    expect(screen.queryByText("--")).not.toBeInTheDocument();
  });

  it("moves smoothly to the 会員情報 section within the page", async () => {
    renderMyPage(client());
    const menu = await screen.findByRole("navigation", { name: "マイページのメニュー" });
    const section = document.getElementById("mypage-account")!;
    const scrollIntoView = vi.fn();
    section.scrollIntoView = scrollIntoView;
    const link = Array.from(menu.querySelectorAll("a")).find((anchor) => anchor.getAttribute("href") === "#mypage-account")!;
    expect(fireEvent.click(link)).toBe(false);
    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: "smooth", block: "start" });
    expect(window.location.hash).toBe("#mypage-account");
  });

  it("uses the centralized member and support routes", async () => {
    renderMyPage(client());
    const menu = await screen.findByRole("navigation", { name: "マイページのメニュー" });
    expect(Array.from(menu.querySelectorAll("a")).map((link) => [link.textContent?.replace("›", ""), link.getAttribute("href")])).toEqual([
      ["獲得景品", "/mypage/prizes"],
      ["発送を依頼する", "/mypage/prizes"],
      ["会員ランクについて", "/mypage/member-rank"],
      ["会員情報", "#mypage-account"],
    ]);
    expect(myPageMainNavigation.map((item) => item.label)).toEqual(["獲得景品", "発送を依頼する", "会員ランクについて", "会員情報"]);
    expect(document.getElementById("mypage-account")).toContainElement(screen.getByRole("navigation", { name: "会員情報" }));
    for (const item of [...myPageAccountNavigation, ...createMyPageSupportNavigation(contactHref)]) {
      expect(screen.getByRole("link", { name: new RegExp(item.label) })).toHaveAttribute("href", item.href);
    }
    expect(screen.getByRole("link", { name: "コインを購入する" })).toHaveAttribute("href", "/points");
    expect(screen.getByRole("link", { name: /お届け先登録/ })).toHaveAttribute("href", "/mypage/address");
    expect(screen.getByRole("link", { name: /SMS認証/ })).toHaveAttribute("href", smsVerificationRoute);
    expect(screen.getByRole("link", { name: /メールアドレス変更/ })).toHaveAttribute("href", "/mypage/email");
    expect(screen.getByRole("link", { name: /パスワード変更/ })).toHaveAttribute("href", "/mypage/password");
    expect(screen.getByRole("link", { name: /LINE連携・友だち追加・特典を確認する/ })).toHaveAttribute("href", lineAccountRoute);
    expect(screen.getByRole("link", { name: /お知らせ/ })).toHaveAttribute("href", "/notices");
    expect(screen.getByRole("link", { name: /お問い合わせ/ })).toHaveAttribute("href", contactHref);
    expect(screen.getByRole("link", { name: /お問い合わせ/ })).toHaveAttribute("target", "_blank");
    expect(screen.getByRole("link", { name: /お問い合わせ/ })).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("購入履歴・コイン履歴・オリパ履歴の入口を出さない（画面は残す）", async () => {
    renderMyPage(client());
    await screen.findByRole("navigation", { name: "マイページのメニュー" });
    for (const href of ["/mypage/purchases", "/mypage/points", "/mypage/draws"]) {
      expect(document.querySelector(`a[href="${href}"]`)).not.toBeInTheDocument();
    }
    expect(accountNavigation.slice(1, 4).map((item) => item.href)).toEqual(["/mypage/purchases", "/mypage/points", "/mypage/draws"]);
  });

  it("keeps the confirmed support order and uses no /contact destination", async () => {
    renderMyPage(client());
    const support = await screen.findByRole("navigation", { name: "お知らせ・サポート" });
    const links = Array.from(support.querySelectorAll("a"));
    expect(links.map((link) => link.querySelector("strong")?.textContent)).toEqual([
      "お問い合わせ",
      "お知らせ",
      "ご利用ガイド",
      "利用規約",
      "プライバシーポリシー",
    ]);
    expect(links[0]).toHaveAttribute("href", contactHref);
    expect(links.some((link) => link.getAttribute("href") === "/contact")).toBe(false);
  });

  it("hides the contact link when APP_CONTACT is unavailable", async () => {
    renderMyPage(client(), undefined, null);
    const support = await screen.findByRole("navigation", { name: "お知らせ・サポート" });
    expect(screen.queryByRole("link", { name: /お問い合わせ/ })).not.toBeInTheDocument();
    expect(Array.from(support.querySelectorAll("a")).map((link) => link.querySelector("strong")?.textContent)).toEqual([
      "お知らせ",
      "ご利用ガイド",
      "利用規約",
      "プライバシーポリシー",
    ]);
  });

  it.each([
    ["mobile", 375],
    ["desktop", 1440],
  ])("keeps the Account layout with the LINE entry at the %s viewport", async (_viewport, width) => {
    Object.defineProperty(window, "innerWidth", { configurable: true, value: width });
    window.dispatchEvent(new Event("resize"));
    renderMyPage(client());
    const account = await screen.findByRole("navigation", { name: "会員情報" });
    const links = Array.from(account.querySelectorAll("a"));
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/mypage/address",
      "/mypage/sms-verification",
      "/mypage/email",
      "/mypage/password",
      "/mypage/line",
    ]);
    expect(links[0]).toHaveTextContent("お届け先登録");
    expect(links[1]).toHaveTextContent("SMS認証");
    expect(links[2]).toHaveTextContent("メールアドレス変更");
    expect(links[3]).toHaveTextContent("パスワード変更");
    expect(links[4]).toHaveTextContent("LINE連携・友だち追加・特典を確認する");
    expect(screen.getByRole("link", { name: /LINE連携・友だち追加・特典を確認する/ })).toHaveAttribute("href", lineAccountRoute);
    expect(screen.getAllByRole("link")).toHaveLength(
      myPageMainNavigation.length + 1 + myPageAccountNavigation.length + 1 + createMyPageSupportNavigation(contactHref).length,
    );
    expect(screen.getByRole("link", { name: /退会（アカウントの削除）/ })).toHaveAttribute("href", "/mypage/account-closure");
    expect(screen.getByText(/保有しているコインと、受け取り前のカードはすべて失われます/)).toBeInTheDocument();
  });

  it("retains the LINE direct-route and indexed navigation contracts", () => {
    expect(accountNavigation[9]).toEqual({ href: "/mypage/line", label: "LINE連携" });
    expect(accountNavigation[10]).toEqual({ href: "/mypage/member-rank", label: "会員ランク" });
    expect(lineAccountRoute).toBe("/mypage/line");
    expect(publicRoutes).toContain("/mypage/line");
    expect(publicRoutes).toContain(smsVerificationRoute);
  });

  it("consumes the user-scoped registration SMS prompt only once", async () => {
    markSmsRegistrationPrompt(authenticated.user!.id);
    const first = renderMyPage(client());
    expect(await screen.findByRole("dialog")).toHaveTextContent("SMS認証のご案内");
    fireEvent.click(screen.getByRole("button", { name: "あとで認証する" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    first.unmount();

    renderMyPage(client());
    await screen.findByRole("navigation", { name: "マイページのメニュー" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("guards the address navigation for an unverified phone", async () => {
    const getSmsVerificationStatus = vi.fn().mockResolvedValue(response({ challenge: null, phone: null, phone_masked: null, verified: false, verified_at: null }));
    renderMyPage(client(authenticated, { getSmsVerificationStatus }));
    fireEvent.click(await screen.findByRole("link", { name: /お届け先登録/ }));
    expect(await screen.findByRole("dialog")).toHaveTextContent("お届け先の登録にはSMS認証が必要です");
    fireEvent.click(screen.getByRole("button", { name: "SMS認証する" }));
    expect(push).toHaveBeenCalledWith(smsVerificationRoute);
  });

  it("distinguishes Session loading and unauthenticated states", async () => {
    const pending = new Promise<never>(() => undefined);
    const loading = renderMyPage(client(authenticated, { getCurrentSession: vi.fn(() => pending) }));
    expect(screen.getByRole("status")).toHaveTextContent("読み込み中");
    loading.unmount();

    renderMyPage(client(anonymous));
    expect(await screen.findByText("ログインしてください")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "ログインへ" })).toHaveAttribute("href", "/login");
  });

  it("logs out through the existing Session boundary", async () => {
    const logout = vi.fn().mockResolvedValue({ data: undefined, metadata: { ...metadata, status: 204 } });
    renderMyPage(client(authenticated, { logout }));
    fireEvent.click(await screen.findByRole("button", { name: "ログアウト" }));
    await waitFor(() => expect(logout).toHaveBeenCalledTimes(1));
    expect(await screen.findByText("ログインしてください")).toBeInTheDocument();
  });

  it.each([
    ["email", "メールアドレスを変更しました。"],
    ["password", "パスワードを変更しました。"],
  ] as const)("shows the one-time %s success and removes its query marker", async (accountUpdated, message) => {
    window.history.replaceState({}, "", `/mypage?account-updated=${accountUpdated}`);
    renderMyPage(client(), accountUpdated);
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(window.location.pathname).toBe("/mypage");
    expect(window.location.search).toBe("");
  });

  it("keeps unconfirmed member products and profile fields out of the page", async () => {
    renderMyPage(client());
    await screen.findByRole("navigation", { name: "マイページのメニュー" });
    for (const label of ["Premium Plan", "Jackpot", "Coupon", "招待", "Rank", "ランク", "プロフィール"]) {
      expect(screen.queryByText(label)).not.toBeInTheDocument();
    }
  });

  it("keeps My Page current in Mobile Bottom Navigation", () => {
    render(<MobileBottomNavigation />);
    expect(screen.getByRole("navigation", { name: "モバイルナビゲーション" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /マイページ/ })).toHaveAttribute("aria-current", "page");
  });

  it("会員ランクを画面の上部に主役として出す（ランク名・ランクポイント・次のランクまで・メーター）", async () => {
    loadMyMemberRank.mockResolvedValue(enabledRank({ code: "silver", level: 3, name: "シルバー" }, { code: "gold", name: "ゴールド", reach_line: 100000, remaining: 58000 }));
    renderMyPage(client());
    const card = await screen.findByRole("link", { name: "会員ランク シルバー" });
    expect(card).toHaveAttribute("href", "/mypage/member-rank");
    expect(card).toHaveClass("mrank-t2");
    expect(card).toHaveTextContent("ランクポイント 42,000");
    expect(card).toHaveTextContent("次の ゴールド まであと 58,000");
    expect(card.querySelector(".mypage-rank__meter i")).toHaveStyle({ width: "42%" });
    // メニューより前（画面の最初）に置く
    const menu = screen.getByRole("navigation", { name: "マイページのメニュー" });
    expect(card.compareDocumentPosition(menu) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(document.querySelectorAll(".mypage-rank")).toHaveLength(1);
  });

  it("最上位のランクでは次のランクの代わりに最上位である旨を出す", async () => {
    loadMyMemberRank.mockResolvedValue(enabledRank({ code: "vip", level: 7, name: "VIP" }, null));
    renderMyPage(client());
    expect(await screen.findByRole("link", { name: "会員ランク VIP" })).toHaveTextContent("最上位のランクです");
  });

  it.each([
    ["無効", () => loadMyMemberRank.mockResolvedValue(disabledRank)],
    ["読み込めない", () => loadMyMemberRank.mockRejectedValue(new Error("offline"))],
  ])("会員ランクが%sときは出さず、ほかの表示はそのまま", async (_label, arrange) => {
    arrange();
    renderMyPage(client());
    expect(await screen.findByRole("navigation", { name: "マイページのメニュー" })).toBeInTheDocument();
    await waitFor(() => expect(loadMyMemberRank).toHaveBeenCalled());
    expect(document.querySelector(".mypage-rank")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /会員ランクについて/ })).toHaveAttribute("href", "/mypage/member-rank");
    expect(screen.getByText("確認済み")).toBeInTheDocument();
  });

  it("会員ランクの画面は会員向けの直接のルートのまま", () => {
    expect(publicRoutes).toContain("/mypage/member-rank");
    expect(publicRoutes).not.toContain("/pages/member-rank");
  });
});
