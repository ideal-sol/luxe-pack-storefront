"use client";

import "@/styles/game-catalog.css";
import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import { useSession } from "@/components/auth/session-provider";
import { gameId } from "@/lib/game-route";
import { GameConnection, initial, type Surface } from "@/lib/game/connection";
import { smsVerificationRoute } from "@/lib/routes/navigation";
import { CatalogAsset } from "./catalog-asset";
import { GameInformation } from "./game-information";
import { CatalogLoading, CatalogMessage } from "./catalog-message";

export function GameHost({ id }: { id: string }) {
  const { state, refreshSession } = useSession();
  const [snapshot, setSnapshot] = useState<{ id: string; state: typeof state; view: typeof initial }>();
  const view = snapshot?.state === state && snapshot.id === id ? snapshot.view : initial;
  const mount = useRef<HTMLDivElement>(null);
  const surface = useRef<Surface>({});
  const host = useRef<GameConnection | null>(null);
  const member = state.status === "authenticated" ? state.session.user?.id : null;
  const guest = state.status === "unauthenticated" || state.status === "session-expired";
  const valid = gameId(id);

  useLayoutEffect(() => {
    if (!valid || !mount.current) return;
    if (state.status === "loading") {
      // The first auth read can itself predate a tab switch. The provider
      // discards superseded responses by its refresh sequence.
      const resume = () => {
        if (document.visibilityState === "visible") void refreshSession();
      };
      document.addEventListener("visibilitychange", resume);
      return () => document.removeEventListener("visibilitychange", resume);
    }
    if (!guest && !member) return;
    const connection = new GameConnection(id, Boolean(member), mount.current, surface.current, view => setSnapshot({ id, state, view }),
      member ? { member, refresh: refreshSession } : undefined);
    host.current = connection;
    connection.start();
    return () => {
      connection.dispose();
      host.current = null;
    };
  }, [id, valid, member, guest, refreshSession, state]);

  if (!valid || view.status === "missing") return <CatalogMessage
    description="指定されたオリパは公開されていないか、見つかりません。" title="オリパが見つかりません" />;
  const returnTo = "?returnTo=" + encodeURIComponent("/game-gachas/" + id);
  const cover = view.detail ?? view.cover;
  const title = cover?.title ?? "ゲームオリパ";
  const authFailure = state.status === "error" || state.status === "configuration-unavailable";
  return <article className="gacha-detail game-detail">
    <nav aria-label="パンくず" className="gacha-detail__breadcrumb">
      <Link href="/">ホーム</Link><span aria-hidden="true">/</span><span aria-current="page">{title}</span>
    </nav>
    <header className="game-title">
      {cover && <div className="game-cover">
        <CatalogAsset alt={cover.thumbnail?.alt_text ?? title} fallbackLabel="画像を準備中"
          game src={cover.thumbnail?.path ?? null} />
      </div>}
      <h1 className="gacha-section-heading">{title}</h1>
    </header>
    <section aria-live="polite">
      {view.ended && <p>販売を終了しました。この画面から、販売終了前に回した結果を確認できます。</p>}
      {(view.detail?.publicState === "paused" || (view.detail?.publicState === "selling" && view.detail.bets.every(bet => !bet.available))) && <p>販売を一時停止しています。</p>}
      {authFailure ? <button type="button" className="button button--ghost" onClick={() => void refreshSession()}>
        認証状態をもう一度確認する</button>
        : state.status === "loading" || view.status === "loading" ? <CatalogLoading label="接続を準備しています" />
        : view.status === "guest" ? <Link className="button button--dark" href={"/login" + returnTo}>ログインしてゲームを開く</Link>
        : view.status === "failed" ? <>
          <p>接続できませんでした。</p>
          <button type="button" className="button button--dark" onClick={() => host.current?.retry()}>もう一度接続する</button>
        </> : view.status === "checking" ? <p>接続を確かめています</p>
        : view.status === "unsupported" ? <p>このゲームの通信バージョンには対応していません。</p> : null}
      {view.sms && member && <Link className="button button--dark" href={smsVerificationRoute + returnTo}>SMS 認証へ</Link>}
    </section>
    <div ref={mount} />
    <GameInformation id={id} key={id + ":" + (member ?? state.status)} host={host} detail={view.detail} />
  </article>;
}
