"use client";

import { PrizeGradeBadge, prizeDisplayName } from "@/components/catalog/prize-grade";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSession } from "@/components/auth/session-provider";
import { SmsVerificationRequiredDialog } from "@/components/account/sms-verification-required-dialog";
import { CatalogLoading } from "@/components/catalog/catalog-message";
import { useOptionalPrizeClient } from "@/components/prizes/prize-client-provider";
import { PrizeFulfillmentDialog } from "@/components/prizes/prize-fulfillment";
import { actionablePrizes, type FulfillmentAction, type FulfillmentCompletion, isExchangeOnly, retainedSelection } from "@/components/prizes/prize-actions";
import { shippingRequirement, shippingTotal } from "@/components/prizes/shipping-minimum";
import { presentPlatformProblem, presentSmsProblem, type DrawResponse, type UserPrize } from "@/lib/platform";
import { formatPrizeDate, prizeName, prizeStatusBadge, prizeStatusFilter } from "@/components/prizes/prize-row";
import { CatalogAsset } from "@/components/catalog/catalog-asset";
import { RankLineupImage } from "@/components/catalog/rank-lineup-image";

/**
 * 抽選結果の画面で、今回当たった景品をそのまま「コインに交換」「発送依頼」できる一覧（2026-10-31 要望。オリパワン寄せ）。
 * - 獲得アイテム（/mypage/prizes）の画面と部品には手を入れず、交換・発送の確認画面（PrizeFulfillmentDialog）を共用する。
 * - 景品は /me/prizes を新しい順に読み、今回の抽選結果（draw_result_id）に当たるものを**すべて**拾ってから並べる
 *   （並べ替えを今回の全件に効かせるため。1000連でも、表示していない景品に高いものが残らない）。
 * - 表示は DRAW_FULFILLMENT_PAGE_SIZE（100）件ずつ。「さらに表示」で続きを出す（読み込みは済んでいる）。
 * - 選択できるのは表示中の景品だけ。表示していない景品が勝手に交換・発送されることはない。
 *
 * デザイン最終版 2026-11-13（抽選結果の作り直し）：
 * - 並びは常にコインが高い順（並べ替えのボタンは置かない）。いちばん上を大きく、2番目を一回り大きい行、以降を通常の行で出す。
 * - 最初はすべて選択済み（1回に手続きできる100件まで）。選択中は薄い緑の背景と右上のチェック。
 * - 選択数・合計・「コインに交換」「発送依頼」の帯は、画面の下に貼り付ける。
 */
export const DRAW_FULFILLMENT_PAGE_SIZE = 100;
/** 交換・発送は1回に100件まで（Platform の INVALID_PRIZE_SELECTION）。選択もこの件数までにする */
export const DRAW_FULFILLMENT_MAX_SELECTION = 100;
/** 1回の読み込みで /me/prizes を呼ぶ上限（今回の抽選より十分古い景品まで来たら、そこで止める） */
const MAX_REQUESTS_PER_LOAD = 150;
/** 今回の抽選より、この時間以上古い景品だけのページが来たら、それ以上は探さない */
const OLDER_THAN_DRAW_MS = 10 * 60 * 1000;

type ListState =
  | { readonly status: "loading"; readonly loaded: number }
  | { readonly status: "error"; readonly message: string }
  | { readonly status: "ready"; readonly items: readonly UserPrize[] };

const number = new Intl.NumberFormat("ja-JP");


export function useDrawResultFulfillmentAvailable(result: DrawResponse): boolean {
  const client = useOptionalPrizeClient()?.client ?? null;
  const { state } = useSession();
  const ids = drawPrizeResultIds(result);
  return client !== null && ids !== null && ids.size > 0 && state.status === "authenticated";
}

export function drawPrizeResultIds(result: DrawResponse): ReadonlySet<string> | null {
  if (!result.results) return null;
  return new Set(result.results.filter((item) => item.result_type === "prize").map((item) => item.id));
}

interface ScanResult {
  readonly matched: readonly UserPrize[];
  readonly cursor: string | null;
  readonly exhausted: boolean;
}

/** /me/prizes を cursor から読み進め、今回の抽選の景品を target 件まで集める。 */
async function scanPrizes(
  listPrizes: (cursor?: string) => Promise<{ readonly data: { readonly items: readonly UserPrize[]; readonly next_cursor: string | null } }>,
  resultIds: ReadonlySet<string>,
  drawCreatedAt: string,
  start: { readonly cursor: string | null; readonly alreadyMatched: number },
  target: number,
  onProgress?: (matched: number) => void,
): Promise<ScanResult> {
  const matched: UserPrize[] = [];
  const seen = new Set<string>();
  const oldestRelevant = new Date(drawCreatedAt).getTime() - OLDER_THAN_DRAW_MS;
  let cursor = start.cursor;
  let first = start.cursor === null && start.alreadyMatched === 0;
  for (let request = 0; request < MAX_REQUESTS_PER_LOAD; request += 1) {
    if (!first && cursor === null) return { matched, cursor: null, exhausted: true };
    first = false;
    const { data } = await listPrizes(cursor ?? undefined);
    for (const item of data.items) {
      if (resultIds.has(item.draw_result_id) && !seen.has(item.id)) {
        matched.push(item);
        seen.add(item.id);
      }
    }
    cursor = data.next_cursor;
    const total = start.alreadyMatched + matched.length;
    onProgress?.(total);
    const pageOlder = data.items.length > 0 && data.items.every((item) => new Date(item.acquired_at).getTime() < oldestRelevant);
    if (total >= resultIds.size || cursor === null || pageOlder) return { matched, cursor, exhausted: true };
    if (matched.length >= target) return { matched, cursor, exhausted: false };
  }
  throw new Error("今回の景品の取得が上限に達しました。獲得景品からご確認ください。");
}

interface PrizeGroup {
  readonly key: string;
  readonly items: readonly UserPrize[];
  readonly first: UserPrize;
  readonly points: number;
  readonly selectable: boolean;
}

/** 同じ景品（景品・状態・交換コイン・等級が同じもの）を1行にまとめる（デザイン 2026-10-31「10コイン × 6」）。 */
export function groupPrizes(items: readonly UserPrize[], prizesByResultId?: ReadonlyMap<string, ResultPrize>): readonly PrizeGroup[] {
  const groups = new Map<string, UserPrize[]>();
  for (const item of items) {
    const selectable = item.allowed_actions?.selection.allowed === true;
    const key = JSON.stringify([item.presentation?.prize_id ?? item.id, prizesByResultId?.get(item.draw_result_id)?.id, item.presentation?.rank?.id ?? "", item.exchange_points, item.status, selectable, item.shipping_only === true, isExchangeOnly(item), item.allowed_actions, item.acquired_at, item.storage_expires_at]);
    const list = groups.get(key);
    if (list) list.push(item); else groups.set(key, [item]);
  }
  // 1つの行は、1回で手続きできる件数（100件）までにする。
  // 同じ景品が100件を超えると（1000連で 839 件など）その行を選べず、コイン交換も発送もできなくなるため（2026-11-01 不具合）。
  return [...groups.entries()].flatMap(([key, list]) => {
    const chunks: PrizeGroup[] = [];
    for (let start = 0; start < list.length; start += DRAW_FULFILLMENT_MAX_SELECTION) {
      const chunk = list.slice(start, start + DRAW_FULFILLMENT_MAX_SELECTION);
      chunks.push({
        first: chunk[0]!,
        items: chunk,
        key: start === 0 ? key : `${key}#${start}`,
        points: chunk.reduce((sum, item) => sum + item.exchange_points, 0),
        selectable: chunk[0]!.allowed_actions?.selection.allowed === true,
      });
    }
    return chunks;
  });
}

/**
 * 表示する景品（交換済みを除く）。並びは、コインが高い順。
 * 「等賞の高い順」にするには等賞の順番が要るが、抽選結果と獲得景品のどちらにも入っていない
 * （今のオリパの等賞の並びを読んで当てはめることは、過去の結果を今の設定で読み替えることになるので行わない）。
 * Platform が等賞の順番を返すようになったら、ここで第1の並びに使う。
 */
export function displayedPrizes(items: readonly UserPrize[]): UserPrize[] {
  // この画面でコインに交換した景品（交換処理中を含む）は、一覧から消す（2026-10-31 要望）。獲得景品の画面には今までどおり残る。
  return items.filter((item) => item.status !== "converted" && item.status !== "exchange_processing")
    .sort((a, b) => b.exchange_points - a.exchange_points);
}

/** 表示中の行のうち、選べるものを上から順に、1回に手続きできる件数まで選ぶ。 */
function selectableIds(groups: readonly PrizeGroup[]): ReadonlySet<string> {
  const next = new Set<string>();
  for (const group of groups) {
    if (!group.selectable || next.size + group.items.length > DRAW_FULFILLMENT_MAX_SELECTION) continue;
    for (const item of group.items) next.add(item.id);
  }
  return next;
}

type ResultPrize = NonNullable<DrawResponse["results"]>[number]["prize"];

type PrizeCardSize = "big" | "mid" | "normal";

/** 抽選結果の景品1行。大きさは3段階（いちばん上・2番目・それ以降）。 */
function ResultPrizeCard({ checked, disabled, group, lineupImage, onToggle, resultPrize, size }: {
  readonly checked: boolean;
  readonly disabled: boolean;
  readonly group: PrizeGroup;
  readonly lineupImage: Parameters<typeof RankLineupImage>[0]["image"];
  readonly onToggle: (checked: boolean) => void;
  readonly resultPrize: ResultPrize | undefined;
  readonly size: PrizeCardSize;
}) {
  const prize = group.first;
  const presentation = prize.presentation;
  const image = presentation?.image?.media_type === "image" ? presentation.image : null;
  const grade = resultPrize?.grade_label;
  const name = resultPrize ? prizeDisplayName(resultPrize.name, grade) : prizeName(prize);
  const count = group.items.length;
  const stored = prizeStatusFilter(prize) === "stored";
  const rank = presentation?.rank ?? null;
  return (
    <label className={`result-prize result-prize--${size}${checked ? " result-prize--selected" : ""}${disabled && !checked ? " result-prize--off" : ""}`}>
      <input
        aria-label={grade ? `${name} ${grade}を選択` : `${name}を選択`}
        checked={checked}
        className="result-prize__input"
        disabled={disabled}
        onChange={(event) => onToggle(event.currentTarget.checked)}
        type="checkbox"
      />
      <span aria-hidden="true" className="result-prize__check">✓</span>
      {size === "big" && rank && (
        <span className="result-prize__band"><RankLineupImage image={lineupImage} name={rank.name} /></span>
      )}
      <span className="result-prize__photo">
        <PrizeGradeBadge grade={grade} />
        <CatalogAsset alt={image?.alt_text ?? name} fallbackLabel="画像を準備中" {...(image?.path ? { src: image.path } : {})} />
      </span>
      <span className="result-prize__body">
        {size !== "big" && rank && <span className="result-prize__rank">{rank.name}</span>}
        <h3 className="result-prize__name">{name}{count > 1 && <span className="result-prize__count">{" "}× {new Intl.NumberFormat("ja-JP").format(count)}</span>}</h3>
        <span className="result-prize__coin"><i aria-hidden="true" />{new Intl.NumberFormat("ja-JP").format(group.points)} コイン</span>
        {stored
          ? <span className="result-prize__limit">発送依頼期限 <time dateTime={prize.storage_expires_at}>{formatPrizeDate(prize.storage_expires_at)}</time></span>
          : <span className="result-prize__state">{prizeStatusBadge(prize).label}</span>}
        {prize.shipping_only === true && <span className="result-prize__state">配送のみ・コイン交換不可</span>}
      </span>
    </label>
  );
}

interface DrawResultFulfillmentProps {
  readonly onExchanged: () => void;
  readonly onRemainingChange?: (remaining: number) => void;
  readonly result: DrawResponse;
}

export function DrawResultFulfillment(props: DrawResultFulfillmentProps) {
  const { state } = useSession();
  if (state.status !== "authenticated" || !state.session.user?.id) return null;
  return <DrawResultFulfillmentContent key={`${state.session.user.id}:${props.result.id}`} {...props} />;
}

function DrawResultFulfillmentContent({
  onExchanged,
  onRemainingChange,
  result,
}: DrawResultFulfillmentProps) {
  const { getSmsVerificationStatus, state: session } = useSession();
  const client = useOptionalPrizeClient()?.client ?? null;
  const resultIds = useMemo(() => drawPrizeResultIds(result), [result]);
  const prizesByResultId = useMemo(() => new Map(
    result.results?.map((item) => [item.id, item.prize] as const),
  ), [result.results]);
  const [state, setState] = useState<ListState>({ loaded: 0, status: "loading" });
  const [visibleCount, setVisibleCount] = useState(DRAW_FULFILLMENT_PAGE_SIZE);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [requestKey, setRequestKey] = useState(0);
  const [action, setAction] = useState<FulfillmentAction | null>(null);
  const [shippingChecking, setShippingChecking] = useState(false);
  const [gateProblem, setGateProblem] = useState<string | null>(null);
  const [smsDialogOpen, setSmsDialogOpen] = useState(false);
  const [requiredPoints, setRequiredPoints] = useState<bigint | null>(null);
  const actionRef = useRef<FulfillmentAction | null>(null);
  const userId = session.status === "authenticated" ? session.session.user?.id ?? null : null;

  /** 等賞の id → 等賞の帯の画像（今回の抽選結果に入っているもの）。 */
  const lineupImages = useMemo(() => {
    const images = new Map<string, NonNullable<DrawResponse["results"]>[number]["rank_lineup_image"]>();
    for (const item of result.results ?? []) {
      if (item.rank && item.rank_lineup_image && !images.has(item.rank.id)) images.set(item.rank.id, item.rank_lineup_image);
    }
    return images;
  }, [result.results]);

  const loadAll = useCallback(async (onProgress?: (matched: number) => void) => {
    if (!client || !resultIds) return [];
    const scan = await scanPrizes((cursor) => client.listPrizes(cursor), resultIds, result.created_at, { cursor: null, alreadyMatched: 0 }, resultIds.size, onProgress);
    return scan.matched;
  }, [client, result.created_at, resultIds]);

  useEffect(() => {
    if (!client || !userId || !resultIds || resultIds.size === 0) return;
    let active = true;
    void loadAll((loaded) => { if (active) setState({ loaded, status: "loading" }); })
      .then((items) => {
        if (!active) return;
        setState({ items, status: "ready" });
        // 最初は、表示中の景品をすべて選択済みにする（1回に手続きできる100件まで）。
        setSelected(selectableIds(groupPrizes(displayedPrizes(items), prizesByResultId).slice(0, DRAW_FULFILLMENT_PAGE_SIZE)));
      })
      .catch((error: unknown) => { if (active) setState({ message: presentPlatformProblem(error).message, status: "error" }); });
    return () => { active = false; };
  }, [client, loadAll, prizesByResultId, requestKey, resultIds, userId]);

  useEffect(() => {
    if (!client) return;
    let active = true;
    const controller = new AbortController();
    void client.shippingPolicyAccess.load(controller.signal)
      .then((policy) => { if (active) setRequiredPoints(shippingRequirement(policy)); })
      .catch(() => { if (active) setRequiredPoints(null); });
    return () => { active = false; controller.abort(); };
  }, [client]);

  /** 交換・発送のあと、今回の景品を読み直す（状態を最新にする）。 */
  const reconcile = useCallback(async (completion: FulfillmentCompletion) => {
    const items = await loadAll();
    setState({ items, status: "ready" });
    const retained = retainedSelection(items, completion.retainedIds);
    setSelected(retained);
    if (retained.size > 0) {
      const groups = groupPrizes(displayedPrizes(items), prizesByResultId);
      const lastRetained = groups.reduce((last, group, index) => group.items.some((item) => retained.has(item.id)) ? index + 1 : last, 0);
      setVisibleCount((count) => Math.max(count, lastRetained));
    }
    if (actionRef.current === "point_exchange") onExchanged();
  }, [loadAll, onExchanged, prizesByResultId]);

  const items = useMemo(() => state.status === "ready" ? displayedPrizes(state.items) : [], [state]);
  const groups = useMemo(() => groupPrizes(items, prizesByResultId), [items, prizesByResultId]);
  const visibleGroups = useMemo(() => groups.slice(0, visibleCount), [groups, visibleCount]);
  const visibleItems = useMemo(() => visibleGroups.flatMap((group) => group.items), [visibleGroups]);
  const selectedItems = useMemo(() => visibleItems.filter((item) => selected.has(item.id)), [selected, visibleItems]);
  const selectableItems = useMemo(() => visibleItems.filter((item) => item.allowed_actions?.selection.allowed === true), [visibleItems]);
  const remaining = useMemo(() => items.filter((item) => item.allowed_actions?.selection.allowed === true).length, [items]);
  useEffect(() => {
    if (state.status === "ready") onRemainingChange?.(remaining);
  }, [onRemainingChange, remaining, state.status]);
  const selectedPoints = actionablePrizes(selectedItems, "point_exchange").reduce((sum, item) => sum + item.exchange_points, 0);
  const canExchange = actionablePrizes(selectedItems, "point_exchange").length > 0;
  const canShip = actionablePrizes(selectedItems, "shipping").length > 0;
  // 発送依頼は、選んだ景品の合計が基準に満たないあいだは押せない見た目にする（最終の判定は Platform が行う）。
  const shippingPoints = shippingTotal(selectedItems);
  const belowShippingMinimum = requiredPoints !== null && shippingPoints !== null && shippingPoints < requiredPoints;

  const start = useCallback(async (next: FulfillmentAction) => {
    actionRef.current = next;
    if (next === "point_exchange") { setAction(next); return; }
    if (shippingChecking) return;
    setShippingChecking(true);
    setGateProblem(null);
    try {
      const sms = await getSmsVerificationStatus();
      if (sms.verified) setAction("shipping");
      else setSmsDialogOpen(true);
    } catch (error) {
      setGateProblem(presentSmsProblem(error).message);
    } finally {
      setShippingChecking(false);
    }
  }, [getSmsVerificationStatus, shippingChecking]);

  const toggleGroup = (group: PrizeGroup, checked: boolean) => setSelected((previous) => {
    const next = new Set(previous);
    if (!checked) { for (const item of group.items) next.delete(item.id); return next; }
    const adding = group.items.filter((item) => !next.has(item.id)).length;
    if (next.size + adding > DRAW_FULFILLMENT_MAX_SELECTION) return previous;
    for (const item of group.items) next.add(item.id);
    return next;
  });
  const selectAll = () => setSelected(selectableIds(visibleGroups));

  if (!client || !resultIds || resultIds.size === 0 || session.status !== "authenticated") return null;
  if (state.status === "loading") {
    return resultIds.size > DRAW_FULFILLMENT_PAGE_SIZE
      ? <p aria-live="polite" className="draw-fulfillment__progress" role="status">今回の獲得景品を読み込み中…（{number.format(Math.min(state.loaded, resultIds.size))} / {number.format(resultIds.size)}件）</p>
      : <CatalogLoading label="今回の獲得景品を読み込み中" />;
  }
  if (state.status === "error") {
    return (
      <section aria-labelledby="draw-fulfillment-heading" className="draw-fulfillment">
        <h2 className="visually-hidden" id="draw-fulfillment-heading">今回の獲得景品</h2>
        <p className="draw-fulfillment__problem" role="alert">{state.message}</p>
        <button className="button button--ghost" onClick={() => { setState({ loaded: 0, status: "loading" }); setRequestKey((key) => key + 1); }} type="button">もう一度読み込む</button>
      </section>
    );
  }

  const cardSize = (index: number): PrizeCardSize => index === 0 ? "big" : index === 1 ? "mid" : "normal";
  const renderCard = (group: PrizeGroup, index: number) => {
    const checked = group.items.every((item) => selected.has(item.id));
    const fits = selectedItems.length + group.items.filter((item) => !selected.has(item.id)).length <= DRAW_FULFILLMENT_MAX_SELECTION;
    const rankId = group.first.presentation?.rank?.id;
    return (
      <ResultPrizeCard
        checked={checked}
        disabled={!group.selectable || (!checked && !fits)}
        group={group}
        key={group.key}
        lineupImage={rankId !== undefined ? lineupImages.get(rankId) ?? null : null}
        onToggle={(next) => toggleGroup(group, next)}
        resultPrize={prizesByResultId.get(group.first.draw_result_id)}
        size={cardSize(index)}
      />
    );
  };

  return (
    <section aria-labelledby="draw-fulfillment-heading" className={`result-prizes${remaining > 0 ? "" : " result-prizes--done"}`}>
      <h2 className="visually-hidden" id="draw-fulfillment-heading">今回の獲得景品</h2>
      {groups.length === 0 ? (
        <p className="draw-fulfillment__empty">{state.items.length > 0 ? "今回の獲得景品は、すべてコインに交換しました。" : "今回の獲得景品を表示できませんでした。マイページの「獲得景品」をご確認ください。"}</p>
      ) : (
        <>
          <div className="result-prizes__top">{visibleGroups.slice(0, 1).map((group) => renderCard(group, 0))}</div>
          {visibleGroups.length > 1 && <div className="result-prizes__rows">{visibleGroups.slice(1).map((group, index) => renderCard(group, index + 1))}</div>}
        </>
      )}
      {groups.length > visibleGroups.length && (
        <button className="prize-rows__more" onClick={() => setVisibleCount((count) => count + DRAW_FULFILLMENT_PAGE_SIZE)} type="button">
          さらに表示（残り{number.format(groups.length - visibleGroups.length)}件）
        </button>
      )}

      {remaining > 0 && (
        <aside aria-label="選択した景品の操作" className="result-pick">
          <div className="result-pick__inner">
            <div className="result-pick__row">
              <p className="result-pick__count">
                選択された{number.format(selectedItems.length)}点の商品
                <b><i aria-hidden="true" />{number.format(selectedPoints)} コイン</b>
              </p>
              <div className="result-pick__links">
                <button disabled={selectableItems.length === 0} onClick={selectAll} type="button">すべて選択</button>
                <button disabled={selectedItems.length === 0} onClick={() => setSelected(new Set())} type="button">選択を解除</button>
              </div>
            </div>
            <div className="result-pick__buttons">
              <button className="result-pick__coin" disabled={!canExchange} onClick={() => void start("point_exchange")} type="button">コインに交換</button>
              <button className="result-pick__ship" disabled={!canShip || belowShippingMinimum || shippingChecking} onClick={() => void start("shipping")} type="button">{shippingChecking ? "SMS認証を確認中…" : "発送依頼"}</button>
            </div>
            {requiredPoints !== null && <small className={belowShippingMinimum && canShip ? "result-pick__note result-pick__note--short" : "result-pick__note"}>発送依頼には合計{number.format(Number(requiredPoints))}コイン以上の商品選択が必要です</small>}
            {selectedItems.length >= DRAW_FULFILLMENT_MAX_SELECTION && <small className="result-pick__note">一度に手続きできるのは{DRAW_FULFILLMENT_MAX_SELECTION}件までです。手続きのあと、残りを選んでください。</small>}
            {groups.length > visibleGroups.length && <small className="result-pick__note">選択できるのは表示中の景品だけです。</small>}
            {gateProblem && <small className="result-pick__note" role="alert">{gateProblem}</small>}
          </div>
        </aside>
      )}

      <PrizeFulfillmentDialog
        action={action}
        client={client}
        onClose={() => setAction(null)}
        onReconcile={reconcile}
        onSmsVerificationRequired={() => { setAction(null); setSmsDialogOpen(true); }}
        selectedItems={selectedItems}
      />
      <SmsVerificationRequiredDialog context="shipping" onCancel={() => setSmsDialogOpen(false)} open={smsDialogOpen} />
    </section>
  );
}
