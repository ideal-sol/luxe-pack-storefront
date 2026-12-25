"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { gameListRoute, gameRoute } from "@/lib/routes/game";
import { CatalogLoading, CatalogMessage } from "./catalog-message";
import { GameBackLink } from "./game-back-link";
import { useGameDetail } from "./game-detail-state";
import { GameHost } from "./game-host";
import { GameNotice, GameNoticeDialog } from "./game-notice";

// 「確認した」を押してからゲームの画面が開くまでの間だけ覚える。保存はしないので、開き直すともう一度確認になる。
let pendingGame: { id: string; entry?: unknown } | undefined;

/** 「このガチャで遊ぶ」。重要事項を確認してから、ゲームの画面へ進む。 */
export function GamePlayButton({ children, className, id, title }: {
  readonly children: React.ReactNode;
  readonly className: string;
  readonly id: string;
  readonly title: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [navigating, startNavigation] = useTransition();
  // Next が先に読込画面を表示する場合、遷移先の履歴項目だけに確認を引き継ぐ。
  // 中断や別ページへの移動では破棄し、履歴やストレージには書き込まない。
  useEffect(() => {
    if (!navigating) return;
    return () => {
      if (pendingGame?.id !== id) return;
      if (window.location.pathname === gameRoute(id)) pendingGame.entry = window.history.state;
      else pendingGame = undefined;
    };
  }, [id, navigating]);
  function confirm() {
    pendingGame = { id };
    setOpen(false);
    startNavigation(() => router.push(gameRoute(id)));
  }
  return <>
    <button className={className} disabled={navigating} onClick={() => setOpen(true)} type="button">{children}</button>
    {open && <GameNotice id={id} onClose={() => setOpen(false)} onConfirm={confirm} title={title} />}
  </>;
}

/** ゲームの画面。一覧を通らずに開いたとき（URL・ログイン後・再読み込み）も、先に重要事項を出す。 */
export function GamePlay({ id }: { readonly id: string }) {
  const [ready, setReady] = useState(() => pendingGame?.id === id &&
    (pendingGame.entry === undefined || pendingGame.entry === window.history.state));
  useEffect(() => { pendingGame = undefined; }, [id]);
  if (ready) return <GameHost id={id} />;
  return <GameEntrance id={id} onConfirm={() => setReady(true)} />;
}

function GameEntrance({ id, onConfirm }: { readonly id: string; readonly onConfirm: () => void }) {
  const router = useRouter();
  const { state, reload } = useGameDetail(id);
  // 終了前の結果の確認は GameHost が受け持つ。
  if (state.status === "ended") return <GameHost id={id} />;
  if (state.status === "missing") return <><GameBackLink /><CatalogMessage
    description="指定されたオリパは公開されていないか、見つかりません。" title="オリパが見つかりません" /></>;
  if (state.status === "loading") return <><GameBackLink /><CatalogLoading label="ゲームを準備しています" /></>;
  if (state.status === "failed") {
    return <><GameBackLink /><CatalogMessage action={reload} description="通信の状態を確かめて、もう一度お試しください。" title="ゲームの情報を取得できませんでした" tone="error" /></>;
  }
  return <GameNoticeDialog id={id} state={state} reload={reload} onClose={() => router.push(gameListRoute)}
    onConfirm={onConfirm} title={state.detail.title} />;
}
