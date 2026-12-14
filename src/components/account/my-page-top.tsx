"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useSession } from "@/components/auth/session-provider";
import { SmsVerificationRequiredDialog } from "@/components/account/sms-verification-required-dialog";
import { ConfirmationDialog } from "@/components/common/confirmation-dialog";
import { LoadingState } from "@/components/common/loading-state";
import { ErrorState, LoginRequiredState } from "@/components/common/state-panel";
import { useToast } from "@/components/common/toast-provider";
import { presentAuthProblem, presentSmsProblem } from "@/lib/platform";
import { MyPageRankCard } from "@/components/member-rank/my-page-rank-card";
import { loadMyMemberRank, type MyMemberRank } from "@/lib/platform/member-rank-client";
import {
  accountClosureRoute,
  createMyPageSupportNavigation,
  myPageAccountNavigation,
  myPageAccountSectionId,
  myPageMainNavigation,
  smsVerificationRoute,
} from "@/lib/routes/navigation";
import { consumeSmsRegistrationPrompt } from "@/lib/sms-registration-prompt";
import "@/styles/member-rank.css";

export function MyPageTop({
  accountUpdated,
  contactHref,
}: {
  readonly accountUpdated?: "email" | "password";
  readonly contactHref?: string;
}) {
  const router = useRouter();
  const { getSmsVerificationStatus, logout, state } = useSession();
  const { showToast } = useToast();
  const copyMemberId = async (memberId: string) => {
    try {
      await navigator.clipboard.writeText(memberId);
      showToast("会員ID", "会員IDをコピーしました。");
    } catch {
      showToast("コピーできませんでした", "お手数ですが、会員IDを長押し（または選択）してコピーしてください。");
    }
  };
  const [loggingOut, setLoggingOut] = useState(false);
  const [addressGateOpen, setAddressGateOpen] = useState(false);
  const [checkingAddress, setCheckingAddress] = useState(false);
  const [registrationPromptOpen, setRegistrationPromptOpen] = useState(false);
  const successShown = useRef(false);
  const promptUser = useRef<string | null>(null);
  const [memberRank, setMemberRank] = useState<{ userId: string; rank: MyMemberRank } | null>(null);
  const rankUserId = state.status === "authenticated" ? state.session.user?.id ?? null : null;

  useEffect(() => {
    // 会員ランク（デザイン 10_マイページ：画面の上部に主役として出す）。読めないとき・機能が無効のときは出さない。
    if (!rankUserId) return;
    let active = true;
    void loadMyMemberRank()
      .then((rank) => { if (active) setMemberRank({ userId: rankUserId, rank }); })
      .catch(() => { if (active) setMemberRank(null); });
    return () => { active = false; };
  }, [rankUserId]);

  useEffect(() => {
    if (!accountUpdated || successShown.current) return;
    successShown.current = true;
    window.history.replaceState(window.history.state, "", "/mypage");
    showToast(
      accountUpdated === "email" ? "メールアドレス変更" : "パスワード変更",
      accountUpdated === "email" ? "メールアドレスを変更しました。" : "パスワードを変更しました。",
    );
  }, [accountUpdated, showToast]);

  useEffect(() => {
    const userId = state.status === "authenticated" ? state.session.user?.id : null;
    if (!userId || promptUser.current === userId) return;
    promptUser.current = userId;
    setRegistrationPromptOpen(consumeSmsRegistrationPrompt(userId));
  }, [state]);

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logout();
      showToast("ログアウト", "ログアウトしました。");
    } catch (error) {
      showToast("ログアウトできませんでした", presentAuthProblem(error).message);
    } finally {
      setLoggingOut(false);
    }
  }

  async function navigateFromAccount(event: React.MouseEvent<HTMLAnchorElement>, href: string) {
    if (href !== "/mypage/address" || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (checkingAddress) return;
    setCheckingAddress(true);
    try {
      const sms = await getSmsVerificationStatus();
      if (sms.verified) {
        router.push(href);
      } else {
        setAddressGateOpen(true);
      }
    } catch (error) {
      showToast("お届け先を開けませんでした", presentSmsProblem(error).message);
    } finally {
      setCheckingAddress(false);
    }
  }

  if (state.status === "loading") return <LoadingState />;
  if (state.status === "unauthenticated" || state.status === "session-expired") return <LoginRequiredState />;
  if (state.status === "configuration-unavailable" || state.status === "error") return <ErrorState />;

  const user = state.session.user;
  if (!user) return <LoginRequiredState />;

  return (
    <div className="mypage-dashboard">
      <div className="mypage-top">
        <div className="mypage-top__main">
          <MyPageRankCard rank={memberRank?.userId === rankUserId ? memberRank.rank : null} />
          <nav aria-label="マイページのメニュー" className="mypage-main-menu">
            {myPageMainNavigation.map((item) => (
              item.href.startsWith("#") ? (
                <a href={item.href} key={item.label} onClick={(event) => scrollToSection(event, item.href)}>{item.label}<span aria-hidden="true" className="mypage-chevron">›</span></a>
              ) : (
                <Link href={item.href} key={item.label}>{item.label}<span aria-hidden="true" className="mypage-chevron">›</span></Link>
              )
            ))}
          </nav>
        </div>
        <div className="mypage-top__side">
          <Link className="mypage-buy-coins" href="/points">コインを購入する</Link>
          <section aria-label="会員の状態" className="mypage-info">
            <dl>
              <div><dt>メール認証</dt><dd>{user.email_verified ? "確認済み" : "未確認"}</dd></div>
              <div><dt>アカウント状態</dt><dd>{user.state === "active" ? "利用中" : "制限あり"}</dd></div>
              <div className="mypage-info__member-id">
                <dt>会員ID</dt>
                <dd>
                  <code>{user.id}</code>
                  <button
                    aria-label="会員IDをコピー"
                    className="mypage-info__copy"
                    onClick={() => void copyMemberId(user.id)}
                    type="button"
                  >
                    コピー
                  </button>
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </div>

      <MenuSection id={myPageAccountSectionId} items={myPageAccountNavigation} label="会員情報" onNavigate={navigateFromAccount}>
        {/* 退会の導線（デザイン 04_マイページ.html の「アカウント」欄。決済代行会社の指摘により明示する） */}
        <div className="mypage-closure">
          <Link className="mypage-closure__link" href={accountClosureRoute}>
            <span><strong>退会（アカウントの削除）</strong><small>退会手続きへ</small></span>
            <span aria-hidden="true" className="mypage-chevron">›</span>
          </Link>
          <div className="mypage-closure__notes">
            <p>退会に費用はかかりません。退会手続きの画面で内容をご確認ください。</p>
            <p>退会されますと、保有しているコインと、受け取り前のカードはすべて失われます。受け取りたいカードがある場合は、発送のご依頼を済ませてから退会してください。</p>
          </div>
        </div>
      </MenuSection>
      <MenuSection items={createMyPageSupportNavigation(contactHref)} label="お知らせ・サポート" />

      <button className="mypage-logout" disabled={loggingOut} onClick={handleLogout} type="button">
        {loggingOut ? "ログアウト中…" : "ログアウト"}
      </button>
      <ConfirmationDialog
        cancelLabel="あとで認証する"
        confirmLabel="SMS認証する"
        description="お届け先の登録や配送依頼を利用するには、携帯電話番号のSMS認証が必要です。"
        onCancel={() => setRegistrationPromptOpen(false)}
        onConfirm={() => router.push(smsVerificationRoute)}
        open={registrationPromptOpen}
        title="SMS認証のご案内"
      />
      <SmsVerificationRequiredDialog context="address" onCancel={() => setAddressGateOpen(false)} open={addressGateOpen} />
    </div>
  );
}

/**
 * 同じページの中の欄（例：「会員情報」）へ、なめらかに移る。
 * ページ全体の scroll-behavior: smooth は外しているため（globals.css）、ここで動きを指定する。動きを減らす設定のときは一瞬で移る。
 */
function scrollToSection(event: React.MouseEvent<HTMLAnchorElement>, href: string) {
  const target = document.getElementById(href.slice(1));
  if (!target || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  target.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  window.history.replaceState(window.history.state, "", href);
}

function MenuSection({
  children,
  id,
  items,
  label,
  onNavigate,
}: {
  readonly children?: React.ReactNode;
  readonly id?: string;
  readonly items: readonly { readonly description: string; readonly href: string; readonly label: string }[];
  readonly label: string;
  readonly onNavigate?: (event: React.MouseEvent<HTMLAnchorElement>, href: string) => void;
}) {
  return (
    <section className="mypage-menu" id={id}>
      <h2>{label}</h2>
      <nav aria-label={label}>
        {items.map((item) => (
          item.href.startsWith("https://") ? (
            <a href={item.href} key={item.href} rel="noopener noreferrer" target="_blank">
              <span><strong>{item.label}</strong><small>{item.description}</small></span>
              <span aria-hidden="true" className="mypage-chevron">›</span>
            </a>
          ) : (
            <Link href={item.href} key={item.href} onClick={(event) => onNavigate?.(event, item.href)}>
              <span><strong>{item.label}</strong><small>{item.description}</small></span>
              <span aria-hidden="true" className="mypage-chevron">›</span>
            </Link>
          )
        ))}
      </nav>
      {children}
    </section>
  );
}
