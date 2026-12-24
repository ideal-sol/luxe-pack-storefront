"use client";

import "@/styles/game-catalog.css";
import "@/styles/game-design.css";
import Link from "next/link";
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { ApiProblemError, type PublicComponents } from "@oripa/storefront-client";
import { gameId } from "@/lib/game-route";
import { gameVolatility } from "@/lib/presentation/game-design";
import { gameHowToRoute, gameReturnsRoute } from "@/lib/routes/game";
import { CatalogAsset } from "./catalog-asset";
import { GamePlayButton } from "./game-play";
import { usePublicClient } from "./public-client-provider";
import { useGachaRestore } from "./use-gacha-restore";

type Card = PublicComponents["schemas"]["GameCatalogCard"];
type Page = { category: string; items: Card[]; next: string | null; loading: boolean; failed: boolean };
function initial(category: string): Page {
  return { category, items: [], next: null, loading: true, failed: false };
}

export function useGameCards(category = "") {
  const { client } = usePublicClient();
  const [state, setState] = useState(() => initial(category));
  const current = useRef<symbol | null>(null);
  const pending = useRef(false);
  const load = useCallback(async (page?: Page) => {
    if (!client || (page && (page.category !== category || pending.current))) return;
    pending.current = true;
    const order = Symbol();
    current.current = order;
    const query = { limit: 100, ...(category ? { category } : {}) };
    let start = page ?? initial(category);
    setState({ ...start, loading: true, failed: false });
    for (let attempt = 0; ; attempt++) {
      try {
        const { data } = await client.listGameGachas({ ...query, ...(start.next ? { cursor: start.next } : {}) });
        if (order !== current.current) return;
        const cards = new Map(start.items.map(card => [card.id, card]));
        for (const card of data.items) {
          if (gameId(card.id) && (card.publicState === "selling" || card.publicState === "paused")) cards.set(card.id, card);
        }
        setState({ category, items: Array.from(cards.values()), next: data.nextCursor, loading: false, failed: false });
        break;
      } catch (error) {
        if (order !== current.current) return;
        if (error instanceof ApiProblemError && error.status === 422 && error.code === "GAME_CURSOR_EXPIRED") {
          start = initial(category);
          setState(start);
          if (attempt === 0) continue;
        }
        setState({ ...start, loading: false, failed: true });
        break;
      }
    }
    pending.current = false;
  }, [category, client]);

  useLayoutEffect(() => {
    let active = true;
    queueMicrotask(() => { if (active) void load(); });
    return () => { active = false; current.current = null; pending.current = false; };
  }, [load]);
  useGachaRestore(() => void load());
  const page = state.category === category ? state : initial(category);
  return { ...page, more: () => void load(page), empty: !page.items.length && !page.failed && !page.loading };
}

export function GamePages({ page, home = false }: { page: ReturnType<typeof useGameCards>; home?: boolean }) {
  if (page.failed) return <div className="catalog-browser__more game-more" role="alert">
    ゲームオリパを取得できませんでした。
    <button className="button button--ghost" onClick={page.more} type="button">ゲームオリパを再読み込み</button>
  </div>;
  if (!home && page.next) return <div className="catalog-browser__more">
    <button className="button button--dark" disabled={page.loading} onClick={page.more} type="button">
      {page.loading ? "読み込み中…" : "ゲームオリパをさらに表示"}
    </button>
  </div>;
  return page.loading ? <p className="game-more">ゲームオリパを読み込み中…</p> : null;
}

/** 「遊び方」「このガチャで遊ぶ」。小さいカードと「ゲーム」のタブの大きいカードで共通。 */
function GameActions({ card }: { card: Card }) {
  return <>
    <Link className="how" href={gameHowToRoute(card.id)}>遊び方</Link>
    {card.publicState === "paused" ? <span className="play" data-paused="true">一時停止中</span>
      : <GamePlayButton className="play" id={card.id} title={card.title}>このガチャで遊ぶ</GamePlayButton>}
  </>;
}

/** TOP と「すべて」の小さいカード。絵の下に実績還元率の帯、ガチャ名と必要コインの代わりに2つのボタンを置く（2026-12-24）。 */
export function GameCards({ cards }: { cards: readonly Card[] }) {
  return cards.map(card => (
    <article aria-label={card.title} className="oripa-card game-card" key={card.id}>
      <Link className="oripa-card__link" href={"/game-gachas/" + card.id} aria-label={card.title + "の詳細を見る"}>
        <div className="oripa-card__thumb">
          <CatalogAsset alt={card.thumbnail?.alt_text ?? card.title} fallbackLabel="画像を準備中" game src={card.thumbnail?.path ?? null} />
        </div>
      </Link>
      <Link aria-label={card.title + "の実績還元率公開中"} className="game-card__returns" href={gameReturnsRoute(card.id)}>実績還元率公開中 ›</Link>
      <div className="oripa-card__tags">
        <span className="oripa-tag oripa-tag--category">ゲーム</span>
        <span className={"oripa-tag oripa-tag--" + (card.publicState === "paused" ? "muted" : "sale")}>
          {card.publicState === "paused" ? "一時停止" : "販売中"}
        </span>
      </div>
      <div className="game-card__actions"><GameActions card={card} /></div>
    </article>
  ));
}

/** 「ゲーム」のタブの一覧（デザイン 13）。遊ぶ前に、必ず重要事項のポップアップを通る。 */
export function GameShowcase({ cards }: { cards: readonly Card[] }) {
  return <div className="game-design"><div className="gm-list">
    {cards.map(card => {
      const volatility = gameVolatility(card.tags);
      return <article aria-label={card.title} className="gm-card" key={card.id}>
        <div className="shot">
          <CatalogAsset alt={card.thumbnail?.alt_text ?? card.title} fallbackLabel="画像を準備中" game src={card.thumbnail?.path ?? null} />
          {volatility && <span className="ara">荒さ <b>{volatility}</b></span>}
        </div>
        <Link className="rt" href={gameReturnsRoute(card.id)}>実績還元率公開中 ›</Link>
        <div className="bd">
          <div className="btns">
            <GameActions card={card} />
          </div>
        </div>
      </article>;
    })}
  </div></div>;
}
