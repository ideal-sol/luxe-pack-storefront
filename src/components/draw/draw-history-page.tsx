"use client";

import "@/styles/game-catalog.css";
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { ApiProblemError, StorefrontTransportError, type PublicComponents } from "@oripa/storefront-client";
import { useSession } from "@/components/auth/session-provider";
import { CatalogAsset } from "@/components/catalog/catalog-asset";
import { CatalogLoading, CatalogMessage } from "@/components/catalog/catalog-message";
import { LoginRequiredState } from "@/components/common/state-panel";
import {
  presentPlatformProblem,
  type DrawHistoryEntry,
  type PlatformProblemPresentation,
} from "@/lib/platform";
import { SESSION_ACCESS_REJECTED } from "@/lib/platform/browser-client";
import { useGachaRestore } from "@/components/catalog/use-gacha-restore";
import { PrizeGradeBadge, prizeDisplayName } from "@/components/catalog/prize-grade";
import { useDrawClient } from "./draw-client-provider";

type GameEntry = PublicComponents["schemas"]["GameHistoryItem"];
type Entry = GameEntry | DrawHistoryEntry;
type Page = { items: readonly Entry[]; next: string | null };

const number = new Intl.NumberFormat("ja-JP");

function formatOccurredAt(value: string) {
  return new Intl.DateTimeFormat("ja-JP", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Tokyo",
  }).format(new Date(value));
}

function authenticationRequired(error: unknown) {
  const status = error instanceof ApiProblemError ? error.status :
    error instanceof StorefrontTransportError ? error.metadata?.status : undefined;
  return status === 401 || status === 403;
}

function HistoryCard({ entry }: { readonly entry: DrawHistoryEntry }) {
  const asset = entry.gacha.presentation_asset;

  return (
    <li>
      <article className="draw-history-card">
        <div className="draw-history-card__image">
          <CatalogAsset
            alt={asset?.alt_text ?? entry.gacha.title}
            fallbackLabel="画像を準備中"
            {...(asset?.path ? { src: asset.path } : {})}
          />
        </div>
        <div className="draw-history-card__body">
          <div className="draw-history-card__heading">
            <div>
              <h2>{entry.gacha.title}</h2>
            </div>
            <span data-status-code={entry.status.code}>{entry.status.label}</span>
          </div>
          <time dateTime={entry.occurred_at}>{formatOccurredAt(entry.occurred_at)}</time>
          <dl>
            <div><dt>申込回数</dt><dd>{number.format(entry.requested_count)}回</dd></div>
            <div><dt>実行回数</dt><dd>{number.format(entry.executed_count)}回</dd></div>
          </dl>
        </div>
      </article>
    </li>
  );
}

function GameHistoryCard({ entry }: { entry: GameEntry }) {
  return <li>
    <article className="draw-history-card game-history">
      <div className="draw-history-card__body">
        <div className="draw-history-card__heading">
          <h2>{entry.title}</h2><span>ゲーム</span>
        </div>
        <time dateTime={entry.occurredAt}>{formatOccurredAt(entry.occurredAt)}（日本時間）</time>
        <p>{prizeDisplayName(entry.name, entry.gradeLabel)} <PrizeGradeBadge grade={entry.gradeLabel} /></p>
        <dl>
          <div><dt>消費コイン</dt><dd>{number.format(entry.betCoin)}</dd></div>
          <div><dt>交換ポイント</dt><dd>{number.format(entry.exchangePoints)} pt</dd></div>
        </dl>
      </div>
    </article>
  </li>;
}

// Each section has its own opaque cursor. Unmounting a member invalidates
// both initial reads and continuations, including delayed auth failures.
function HistorySection({ game, reject }: { game: boolean; reject: () => void }) {
  const { client } = useDrawClient();
  const [page, setPage] = useState<Page>();
  const [problem, setProblem] = useState<PlatformProblemPresentation>();
  const [busy, setBusy] = useState(false);
  const generation = useRef<symbol | null>(null);
  const pending = useRef(false);
  const label = game ? "ゲームオリパ履歴" : "オリパ履歴";
  const heading = game ? "game-history-heading" : "draw-history-heading";

  const load = useCallback(async (previous?: Page) => {
    if (!client || pending.current) return;
    const order = Symbol();
    generation.current = order;
    pending.current = true;
    setBusy(true);
    setProblem(undefined);
    const query = { limit: 10, ...(previous?.next ? { cursor: previous.next } : {}) };
    try {
      const { data } = await (game ? client.listGameDraws(query) : client.listDrawHistory(query));
      if (order !== generation.current) return;
      setPage({ items: [...(previous?.items ?? []), ...data.items],
        next: "nextCursor" in data ? data.nextCursor : data.next_cursor });
    } catch (error) {
      if (order !== generation.current) return;
      if (authenticationRequired(error)) {
        reject();
        const code = error instanceof ApiProblemError ? error.code : "SESSION_EXPIRED";
        window.dispatchEvent(new CustomEvent(SESSION_ACCESS_REJECTED, { detail: code }));
      }
      setProblem(presentPlatformProblem(error));
    } finally {
      if (order === generation.current) {
        pending.current = false;
        setBusy(false);
      }
    }
  }, [client, game, reject]);

  useLayoutEffect(() => {
    let active = true;
    queueMicrotask(() => { if (active) void load(); });
    return () => { active = false; generation.current = null; pending.current = false; };
  }, [load]);

  if (!page) {
    if (problem) return <CatalogMessage description={problem.message} action={() => void load()}
      title={label + "を取得できませんでした"} tone="error" />;
    return game ? <p>ゲームオリパ履歴を読み込み中</p> : <CatalogLoading label="オリパ履歴を読み込み中" />;
  }
  if (!page.items.length) return <CatalogMessage description={"現在表示できる" + label + "はありません。"}
    title={label + "はありません"} />;

  return <section aria-labelledby={heading} className="draw-history">
    <header><h2 id={heading}>{game ? "ゲームオリパ履歴" : "利用履歴"}</h2></header>
    <ol className="draw-history__list">
      {page.items.map(entry => "roundId" in entry
        ? <GameHistoryCard entry={entry} key={entry.roundId} />
        : <HistoryCard entry={entry} key={entry.id} />)}
    </ol>
    {problem && <p className="draw-history__continuation-error">{problem.message}</p>}
    {page.next && <button className="button button--ghost draw-history__more" disabled={busy}
      onClick={() => void load(page)} type="button">
      {busy ? "読み込み中…" : game ? "ゲーム履歴をさらに表示" : "さらに表示"}
    </button>}
  </section>;
}

function MemberHistory() {
  const [rejected, setRejected] = useState(false);
  const reject = useCallback(() => setRejected(true), []);
  if (rejected) return <LoginRequiredState />;
  return <div className="history-sections">
    <HistorySection game={false} reject={reject} />
    <HistorySection game reject={reject} />
  </div>;
}

export function DrawHistoryPage() {
  const { state: session, refreshSession } = useSession();
  const { configurationAvailable } = useDrawClient();
  useGachaRestore(() => void refreshSession());
  useLayoutEffect(() => {
    const resume = () => { if (document.visibilityState === "visible") void refreshSession(); };
    document.addEventListener("visibilitychange", resume);
    return () => document.removeEventListener("visibilitychange", resume);
  }, [refreshSession]);

  if (session.status === "loading") return <CatalogLoading label="オリパ履歴を読み込み中" />;
  if (session.status === "unauthenticated" || session.status === "session-expired") return <LoginRequiredState />;
  if (session.status === "configuration-unavailable" || !configurationAvailable) {
    return <CatalogMessage description="オリパ履歴を確認できませんでした、時間をおいて再度お試しください" title="オリパ履歴を表示できません" tone="error" />;
  }
  if (session.status === "error") {
    return <CatalogMessage description="現在、オリパ履歴を表示できません、時間をおいて再度お試しください" title="オリパ履歴を表示できません" tone="error" />;
  }
  const member = session.session.user?.id;
  if (!member) return <CatalogLoading label="オリパ履歴を読み込み中" />;
  return <MemberHistory key={member} />;
}
