"use client";

import "@/styles/game-design.css";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ApiProblemError, type PublicComponents } from "@oripa/storefront-client";
import { gameHowToRoute, gameLineupRoute, gameListRoute, gameReturnsRoute } from "@/lib/routes/game";
import { CatalogAsset } from "./catalog-asset";
import { CatalogLoading, CatalogMessage } from "./catalog-message";
import { useGameChoices, useGameDetail, type GameLive } from "./game-detail-state";
import { prizeDisplayName } from "./prize-grade";
import { usePublicClient } from "./public-client-provider";

type Lineup = PublicComponents["schemas"]["GameLineup"];
type Prize = Extract<Lineup, { visible: true }>["prizes"][number];
type Props = { readonly id: string };

const number = new Intl.NumberFormat("ja-JP");
const day = new Intl.DateTimeFormat("ja-JP", { day: "2-digit", month: "2-digit", timeZone: "Asia/Tokyo", year: "numeric" });
const rankColors = ["#F0315C", "#F08A00", "#E0B400", "#2FB36B", "#2E86DE", "#8A63D2"];

function Frame({ children, className, id, route, title }: Props & {
  readonly children: React.ReactNode;
  readonly className: "cl" | "rr";
  readonly route: (id: string) => string;
  readonly title: string;
}) {
  const cards = useGameChoices();
  return <div className={`game-design ${className}`}>
    <div className="rr-hd"><Link aria-label="ゲーム一覧へ戻る" className="bk" href={gameListRoute}>‹</Link><h1>{title}</h1></div>
    {cards.length > 1 && <>
      <div className="rr-lb">ゲーム</div>
      <nav aria-label="ゲーム" className="rr-seg g2">
        {cards.map((card) => <Link aria-current={card.id === id ? "page" : undefined} className={card.id === id ? "on" : undefined}
          href={route(card.id)} key={card.id} replace scroll={false}>{card.title}</Link>)}
      </nav>
    </>}
    {children}
  </div>;
}

function Unavailable({ reload, status }: { readonly reload: () => void; readonly status: "loading" | "missing" | "ended" | "failed" }) {
  if (status === "loading") return <CatalogLoading label="ゲームオリパを読み込み中" />;
  if (status === "failed") return <CatalogMessage action={reload} description="通信の状態を確かめて、もう一度お試しください。" title="情報を取得できませんでした" tone="error" />;
  return <CatalogMessage description={status === "ended" ? "このオリパは販売を終了しました。" : "指定されたオリパは公開されていないか、見つかりません。"}
    title={status === "ended" ? "販売を終了しました" : "オリパが見つかりません"} />;
}

export function GameLineupPage({ id }: Props) {
  const { state, reload } = useGameDetail(id, true);
  const [selection, select] = useState<number>();
  if (selection !== undefined && state.status === "live" && !state.detail.bets.some(row => row.betCoin === selection)) {
    select(undefined);
  }
  // 公開の内容が入れ替わっていたら、詳細を1回だけ自動で取り直す。続けて食い違うときは、再読み込みのボタンに任せる。
  const resynced = useRef(false);
  const resetSync = useCallback(() => { resynced.current = false; }, []);
  const resync = useCallback(() => {
    if (resynced.current) return;
    resynced.current = true;
    reload();
  }, [reload]);
  return <Frame className="cl" id={id} route={gameLineupRoute} title="排出カードリスト">
    {state.status !== "live" ? <Unavailable reload={reload} status={state.status} />
      : <Bets detail={state.detail} id={id} onRetry={() => { resetSync(); reload(); }} onStale={resync}
        onValid={resetSync} select={coin => { resetSync(); select(coin); }} selection={selection} />}
    <div className="gh-link">
      <Link className="gl" href={gameReturnsRoute(id)}>実績還元率を見る<i aria-hidden="true">›</i></Link>
      <Link className="gl" href={gameHowToRoute(id)}>遊び方を見る<i aria-hidden="true">›</i></Link>
    </div>
  </Frame>;
}

function Bets({ detail, id, onRetry, onStale, onValid, select, selection }: Props & {
  readonly detail: GameLive;
  readonly onRetry: () => void;
  readonly onStale: () => void;
  readonly onValid: () => void;
  readonly select: (coin: number) => void;
  readonly selection: number | undefined;
}) {
  const bet = detail.bets.find((row) => row.betCoin === selection) ?? detail.bets[0]!;
  return <>
    <div className="rr-lb" id="game-bets">コイン帯</div>
    <div aria-labelledby="game-bets" className="cl-bets" role="group">
      {detail.bets.map((row) => <button aria-pressed={row === bet} className={row === bet ? "on" : undefined} key={row.betCoin}
        onClick={() => select(row.betCoin)} type="button">{number.format(row.betCoin)}</button>)}
    </div>
    {!bet.available && <p className="cl-note">この段は、いま販売を一時停止しています。</p>}
    {bet.showLineup ? <Prizes coin={bet.betCoin} id={id} key={`${detail.publicationRevisionId}:${bet.betCoin}`}
      onRetry={onRetry} onStale={onStale} onValid={onValid} revision={detail.publicationRevisionId} />
      : <p className="cl-note">この段の一覧は公開していません。</p>}
  </>;
}

function Prizes({ coin, id, onRetry, onStale, onValid, revision }: Props & {
  readonly coin: number;
  readonly onRetry: () => void;
  readonly onStale: () => void;
  readonly onValid: () => void;
  readonly revision: string;
}) {
  const { client } = usePublicClient();
  const [data, setData] = useState<Lineup | null>();
  useEffect(() => {
    if (!client) return;
    let active = true;
    void client.getGameLineup(id, coin, revision).then(({ data: next }) => {
      if (!active) return;
      const valid = !next.visible || (next.betCoin === coin && next.publicationRevisionId === revision);
      if (valid) onValid();
      setData(valid ? next : null);
    }).catch((error: unknown) => {
      if (!active) return;
      setData(null);
      if (error instanceof ApiProblemError && (error.status === 404 || (error.status === 409 && error.code === "GAME_REVISION_CHANGED"))) onStale();
    });
    return () => { active = false; };
  }, [client, coin, id, onStale, onValid, revision]);
  if (data === undefined) return <CatalogLoading label="排出カードリストを読み込み中" />;
  if (data === null) {
    return <CatalogMessage action={onRetry} description="通信の状態を確かめて、もう一度お試しください。" title="排出カードリストを取得できませんでした" tone="error" />;
  }
  if (!data.visible) return <p className="cl-note">この段の一覧は公開していません。</p>;
  if (!data.prizes.length) return <p className="cl-note">表示できる景品はありません。</p>;
  const groups = rankColors.map((color, index) => ({ color, rank: index + 1, prizes: data.prizes.filter((prize) => prize.rank === index + 1) }));
  return <>
    <p className="cl-note">この段で当たる商品の一覧です。コイン数は<b>交換コイン数</b>です。</p>
    <div className="cards">
      {groups.filter((group) => group.prizes.length > 0).map((group) => (
        <section aria-label={`${group.rank}等`} className="g" key={group.rank}>
          <div className="gh">
            <span className="bd" style={{ "--c": group.color } as React.CSSProperties}>{group.rank}等</span>
            <span className="nm">{group.prizes.length} 種</span>
          </div>
          {group.prizes.map((prize, index) => <PrizeRow key={index} prize={prize} />)}
        </section>
      ))}
    </div>
  </>;
}

/** 鑑定の表記は景品のグレード欄から。無い景品には何も書かない（名前から推測しない）。 */
function gradeText(grade: string | null) {
  const label = grade?.trim();
  if (!label) return null;
  return `鑑定品（${label.replace(/^(PSA|BGS|CGC|ARS)\s*(\d)/i, "$1 $2")}）`;
}

function PrizeRow({ prize }: { readonly prize: Prize }) {
  const grade = gradeText(prize.gradeLabel);
  return <div className="it">
    <span className="th"><CatalogAsset alt="" fallbackLabel="" game src={prize.image?.path ?? null} /></span>
    <span className="tx">{prizeDisplayName(prize.name, prize.gradeLabel)}{grade && <small>{grade}</small>}</span>
    <span className="co">{number.format(prize.exchangePoints)}<small>コイン</small></span>
  </div>;
}

export function GameReturnsPage({ id }: Props) {
  const { state, reload } = useGameDetail(id, true);
  return <Frame className="rr" id={id} route={gameReturnsRoute} title="実績還元率">
    {state.status !== "live" ? <Unavailable reload={reload} status={state.status} /> : <Returns bets={state.detail.bets} />}
    <div className="gh-link">
      <Link className="gl" href={gameLineupRoute(id)}>排出カードリストを見る<i aria-hidden="true">›</i></Link>
      <Link className="gl" href={gameHowToRoute(id)}>遊び方を見る<i aria-hidden="true">›</i></Link>
    </div>
  </Frame>;
}

function Returns({ bets }: Pick<GameLive, "bets">) {
  const period = bets[0]!.actualReturn;
  return <>
    <div className="rr-lb">集計期間</div>
    <div className="rr-term">直近1週間</div>
    <p className="rr-when">{day.format(Date.parse(period.startAt))} 〜 {day.format(Date.parse(period.endExclusive) - 1)}</p>
    <div aria-label="消費コインごとの実績還元率" className="rr-tb" role="table">
      <div className="h" role="row"><span role="columnheader">消費コイン</span><span role="columnheader">実績還元率</span></div>
      {bets.map(({ actualReturn: { displayPercent: percent, unit }, betCoin }) => (
        <div className="r" key={betCoin} role="row">
          <span className="bt" role="cell">{number.format(betCoin)}<small>コイン</small></span>
          {percent === null ? <span className="rt none" role="cell">データなし</span>
            : <span className={Number(percent) >= 100 ? "rt hot" : "rt"} role="cell">{percent}<small>{unit}</small></span>}
        </div>
      ))}
    </div>
    <p className="rr-note">※実績還元率とは、表示の集計期間内にこのゲームで行われた購入について、獲得した商品の<b>コイン交換額の合計</b>を、購入に使用した<b>コインの合計</b>で割って算出した実績値です。コイン交換額は当社が定めた数値であり、獲得商品の市場価格や換金価値を示すものではありません。また、将来の結果や個々のご購入における獲得を保証するものではありません。</p>
  </>;
}
