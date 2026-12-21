"use client";

import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { ApiProblemError, type PublicComponents } from "@oripa/storefront-client";
import type { GameConnection } from "@/lib/game/connection";
import type { Detail } from "@/lib/game/protocol";
import { CatalogAsset } from "./catalog-asset";
import { PrizeGradeBadge, prizeDisplayName } from "./prize-grade";
import { usePublicClient } from "./public-client-provider";

type Lineup = PublicComponents["schemas"]["GameLineup"];
type Live = PublicComponents["schemas"]["GameLiveDetail"];
type Result = { detail: Live; coin: number; attempt: number; data: Lineup | null };
type Props = { id: string; host: RefObject<GameConnection | null>; detail: Detail | null };
const number = new Intl.NumberFormat("ja-JP");
const date = new Intl.DateTimeFormat("ja-JP", { month: "numeric", day: "numeric", timeZone: "Asia/Tokyo" });
const privateList = "この段の一覧は公開していません";

function Returns({ bets }: Pick<Live, "bets">) {
  return <section>
    <h2>実績還元率</h2>
    <ul className="game-rates">
      {bets.map(({ betCoin, actualReturn: rate, available }) => (
        <li key={betCoin}>
          <span>{number.format(betCoin)} コイン{!available && <small>一時停止</small>}</span>
          <strong>{rate.displayPercent === null ? "—" : rate.displayPercent + rate.unit}</strong>
          <span>{date.format(Date.parse(rate.startAt))}〜{date.format(Date.parse(rate.endExclusive) - 1)} の実績</span>
        </li>
      ))}
    </ul>
  </section>;
}

function Prizes({ lineup }: { lineup: Lineup }) {
  if (!lineup.visible) return <p>{privateList}</p>;
  if (!lineup.prizes.length) return <p>表示できる景品はありません。</p>;
  return <ul className="game-prizes">
    {lineup.prizes.map(({ name, gradeLabel, image, rank, exchangePoints }, index) => (
      <li key={index}>
        <div className="game-prize-image">
          <CatalogAsset alt={image?.alt_text ?? name} fallbackLabel="画像を準備中" game src={image?.path ?? null} />
        </div>
        <div><span className="game-rank">{rank}等</span><PrizeGradeBadge grade={gradeLabel} /></div>
        <strong>{prizeDisplayName(name, gradeLabel)}</strong>
        <span>交換 {number.format(exchangePoints)} pt</span>
      </li>
    ))}
  </ul>;
}

export function GameInformation({ id, host, detail }: Props) {
  const { client } = usePublicClient();
  const [selection, select] = useState<number>();
  const [attempt, retry] = useState(0);
  const [result, setResult] = useState<Result>();
  const resyncing = useRef(false);
  const live = detail?.publicState === "ended" ? null : detail;
  const bet = live?.bets.find(row => row.betCoin === selection) ?? live?.bets[0];
  // Forget removed selections even if a future revision reintroduces them.
  if (live && selection !== undefined && selection !== bet?.betCoin) select(undefined);

  useLayoutEffect(() => {
    const connection = host.current;
    if (!connection || !live || !client || !bet?.showLineup || !connection.isCurrentDetail(id, live)) return;
    const coin = bet.betCoin;
    const revision = live.publicationRevisionId;
    let active = true;
    const current = () => active && connection.isCurrentDetail(id, live);
    // Each selection owns a separate lifetime, including A -> B -> A.
    async function load() {
      if (!client || !live || !connection || !current()) return;
      try {
        const { data } = await client.getGameLineup(id, coin, revision);
        if (!current()) return;
        const valid = !data.visible || (data.betCoin === coin && data.publicationRevisionId === revision);
        setResult({ detail: live, coin, attempt, data: valid ? data : null });
        if (valid) resyncing.current = false;
      } catch (error) {
        if (!current()) return;
        setResult({ detail: live, coin, attempt, data: null });
        if (!resyncing.current && error instanceof ApiProblemError &&
          (error.status === 404 || (error.status === 409 && error.code === "GAME_REVISION_CHANGED"))) {
          resyncing.current = true;
          connection.refreshDetail();
        }
      }
    }
    queueMicrotask(() => void load());
    return () => { active = false; };
  }, [attempt, bet, client, host, id, live]);

  if (!live || !bet) return null;
  const data = result?.detail === live && result.coin === bet.betCoin && result.attempt === attempt ? result.data : undefined;
  function reload() {
    resyncing.current = false;
    retry(value => value + 1);
  }
  return <div className="game-info">
    {live.description?.trim() && <p>{live.description}</p>}
    {live.howToPlay?.trim() && <section><h2>遊び方</h2><p>{live.howToPlay}</p></section>}
    {live.importantNotes?.trim() && <section><h2>重要事項</h2><p>{live.importantNotes}</p></section>}
    <Returns bets={live.bets} />
    <section>
      <h2>排出リスト</h2>
      <label>閲覧する段
        <select value={bet.betCoin} onChange={event => { select(Number(event.target.value)); reload(); }}>
          {live.bets.map(row => <option value={row.betCoin} key={row.betCoin}>
            {number.format(row.betCoin)} コイン{row.available ? "" : "（一時停止）"}
          </option>)}
        </select>
      </label>
      {!bet.showLineup ? <p>{privateList}</p>
        : data === null || !client ? <div role="alert">
          <p>排出リストを取得できませんでした。</p>
          <button className="button button--ghost" type="button" onClick={reload}>排出リストを再読み込み</button>
        </div>
        : !data ? <p role="status">排出リストを読み込み中…</p> : <Prizes lineup={data} />}
    </section>
    {live.notices?.trim() && <section><h2>注意事項</h2><p>{live.notices}</p></section>}
  </div>;
}
