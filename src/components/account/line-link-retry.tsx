"use client";

import Link from "next/link";
import { useSession } from "@/components/auth/session-provider";
import { lineAccountRoute, lineLinkLoginRoute } from "@/lib/routes/navigation";

/**
 * 表示だけの部品。連携の可否は判断しない。
 * ログイン済みなら LINE連携の画面へ、そうでなければログイン（ログイン後は LINE連携の画面へ戻る）へ進める。
 * エラーのコードや英語の表記、request_id は出さない。
 */
export function LineLinkRetry() {
  const { state } = useSession();
  const authenticated = state.status === "authenticated";
  return (
    <section aria-label="LINE連携のやり直し" className="line-link-retry">
      <p className="line-link-retry__lead">
        LINE認証のあとに別のブラウザが開いた、または認証の有効期限が切れた可能性があります。
      </p>
      <p className="line-link-retry__lead">
        このブラウザでログインし、もう一度LINE連携をお試しください。
      </p>
      {authenticated
        ? <Link className="line-link-retry__button" href={lineAccountRoute}>LINE連携の画面へ</Link>
        : <Link className="line-link-retry__button" href={lineLinkLoginRoute}>ログインしてLINE連携へ進む</Link>}
    </section>
  );
}
