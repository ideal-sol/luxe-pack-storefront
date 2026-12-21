"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Fragment, useEffect, useLayoutEffect } from "react";
import { LoadingState } from "@/components/common/loading-state";
import { LoginRequiredState } from "@/components/common/state-panel";
import { requiresSmsVerification } from "@/lib/routes/navigation";
import { smsVerificationHref } from "@/lib/sms-return";
import { useSession } from "./session-provider";

export function MemberAccess({ children, redirect = false, loading = <LoadingState /> }: {
  readonly children: React.ReactNode;
  readonly redirect?: boolean;
  readonly loading?: React.ReactNode;
}) {
  const { state, smsAccess, refreshSession } = useSession();
  if (state.status === "unauthenticated" || state.status === "session-expired") return <LoginRequiredState />;
  if (state.status === "error" || state.status === "configuration-unavailable" || smsAccess === "error") {
    return <section className="verification-card" role="alert">
      <p>認証状態を確認できませんでした。もう一度お試しください。</p>
      <button className="button button--ghost" onClick={() => void refreshSession()} type="button">再試行</button>
    </section>;
  }
  if (state.status !== "authenticated" || smsAccess === "loading") return <>{loading}</>;
  if (smsAccess !== "verified") return <section className="verification-card">
    {redirect && <SmsRedirect />}
    <p>ご利用にはSMS認証が必要です。</p>
    <Link className="button button--dark" href={smsVerificationHref()}>SMS認証へ</Link>
  </section>;
  return <>{children}</>;
}

function SmsRedirect() {
  const router = useRouter();
  useEffect(() => { router.replace(smsVerificationHref()); }, [router]);
  return null;
}

// Keep listening even when MemberAccess removes its children during a session
// or SMS read. Each return supersedes all earlier reads, including pending ones.
function HistoryAccess({ children }: { readonly children: React.ReactNode }) {
  const { refreshSession } = useSession();
  useLayoutEffect(() => {
    const path = window.location.pathname;
    function resume() {
      if (window.location.pathname === path) void refreshSession();
    }
    function show(event: PageTransitionEvent) {
      if (event.persisted) resume();
    }
    function visible() {
      if (document.visibilityState === "visible") resume();
    }
    window.addEventListener("pageshow", show);
    window.addEventListener("popstate", resume);
    document.addEventListener("visibilitychange", visible);
    return () => {
      window.removeEventListener("pageshow", show);
      window.removeEventListener("popstate", resume);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [refreshSession]);
  return <MemberAccess redirect>{children}</MemberAccess>;
}

export function MemberRouteAccess({ children }: { readonly children: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname === "/mypage/draws") return <HistoryAccess>{children}</HistoryAccess>;
  if (pathname.startsWith("/points/purchase/")) return <>{children}</>;
  return requiresSmsVerification(pathname) ? <MemberAccess redirect>{children}</MemberAccess> : <>{children}</>;
}

export function SessionBoundContent({ children }: { readonly children: React.ReactNode }) {
  const { state, smsAccess } = useSession();
  // Do not start member-specific reads for a transient session or SMS identity.
  if (state.status === "loading" || (state.status === "authenticated" && smsAccess === "loading")) {
    return <LoadingState />;
  }
  const identity = state.status === "authenticated" ? `${state.session.user?.id}:${smsAccess}` : state.status;
  return <Fragment key={identity}>{children}</Fragment>;
}
