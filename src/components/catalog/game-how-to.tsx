"use client";

import "@/styles/game-design.css";
import Link from "next/link";
import type { ReactNode } from "react";
import { gameDesignVariables, gameKind } from "@/lib/presentation/game-design";
import { gameHowToRoute, gameLineupRoute, gameListRoute, gameReturnsRoute } from "@/lib/routes/game";
import { PageTitle } from "@/components/common/page-title";
import { PageContainer } from "@/components/layout/page-container";
import { CatalogAsset } from "./catalog-asset";
import { CatalogLoading, CatalogMessage } from "./catalog-message";
import { useGameChoices, useGameDetail } from "./game-detail-state";
import { HowToHyoryu } from "./game-how-to-hyoryu";
import { HowToKouzan } from "./game-how-to-kouzan";
import { HowToRush } from "./game-how-to-rush";
import { GamePlayButton } from "./game-play";

export type HowToSlots = Record<"links" | "other" | "pick" | "play", ReactNode>;

/** 遊び方（デザイン 15・16・20）。専用のページがあるゲームはデザインどおりに、無いゲームは管理画面の「遊び方」の文章を出す。 */
export function GameHowTo({ id }: { readonly id: string }) {
  const { state, reload } = useGameDetail(id);
  const cards = useGameChoices();
  const detail = state.status === "live" ? state.detail : null;
  const kind = gameKind(detail?.title);
  // 切り替えのボタンは一覧と同じ並び。同じ種類のゲームが何本あっても、出すのはいまの1本だけ。
  const others = cards.filter((card) => card.id !== id && gameKind(card.title) !== null && gameKind(card.title) !== kind);
  const choices = cards.some((card) => card.id === id) ? cards.filter((card) => card.id === id || others.includes(card))
    : [{ id, title: detail?.title ?? "" }, ...others];
  const links = <div className="gh-link">
    <Link className="gl" href={gameReturnsRoute(id)}>実績還元率を見る<i aria-hidden="true">›</i></Link>
    <Link className="gl" href={gameLineupRoute(id)}>排出カードリストを見る<i aria-hidden="true">›</i></Link>
    <p>段ごとの商品と、実際に出た還元率は上のページでご確認いただけます。</p>
  </div>;
  const play = detail && (detail.publicState === "paused"
    ? <span className="gh-play" data-paused="true">一時停止中</span>
    : <GamePlayButton className="gh-play" id={id} title={detail.title}>このガチャで遊ぶ</GamePlayButton>);
  const slots: HowToSlots = {
    links, play,
    pick: <nav aria-label="ゲーム" className="gh-pick">
      {choices.map((card) => <Link aria-current={card.id === id ? "page" : undefined} className={card.id === id ? "on" : undefined}
        href={gameHowToRoute(card.id)} key={card.id}>{card.title}</Link>)}
    </nav>,
    other: others.length > 0 && <div className="gh-others">{others.map((card) => <Link className="gh-other" href={gameHowToRoute(card.id)} key={card.id}>
      <CatalogAsset alt="" fallbackLabel="" game src={card.thumbnail?.path ?? null} />
      <div className="tx"><div className="k">{others.length > 1 ? "ほかのゲーム" : "もうひとつのゲーム"}</div><div className="v">{card.title}</div></div>
      <span className="go">遊び方へ</span>
    </Link>)}</div>,
  };
  return <div className="game-design game-how-to" style={kind ? gameDesignVariables(kind) : undefined}>
    <PageContainer className="route-page">
      <Link className="prize-rate__back" href={gameListRoute}><span aria-hidden="true">←</span>ゲーム一覧へ戻る</Link>
      <PageTitle title="遊び方" />
      {state.status === "loading" && <CatalogLoading label="遊び方を読み込み中" />}
      {state.status === "failed" && <CatalogMessage action={reload} description="通信の状態を確かめて、もう一度お試しください。" title="情報を取得できませんでした" tone="error" />}
      {(state.status === "missing" || state.status === "ended") && <CatalogMessage description="指定されたオリパは公開されていないか、見つかりません。" title="オリパが見つかりません" />}
      {detail && !kind && <div className="game-how-to__plain">
        <h2>{detail.title}</h2>
        <p>{detail.howToPlay?.trim() || "遊び方は準備中です。"}</p>
        {links}{play}
      </div>}
    </PageContainer>
    {kind === "kouzan" && <HowToKouzan {...slots} />}
    {kind === "rush" && <HowToRush {...slots} />}
    {kind === "hyoryu" && <HowToHyoryu {...slots} />}
  </div>;
}
