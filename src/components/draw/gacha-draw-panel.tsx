"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ConfirmationDialog } from "@/components/common/confirmation-dialog";
import { usePointClient } from "@/components/points/point-client-provider";
import type { GachaDetail, GachaPresentationState, StorefrontDrawCount } from "@/lib/platform";
import { createIdempotencyKey, presentDrawProblem } from "@/lib/platform";
import { drawResultRoute } from "@/lib/routes/navigation";
import { useDrawClient } from "./draw-client-provider";
import { useOptionalPublicClient } from "@/components/catalog/public-client-provider";
import { PurchaseRightBox } from "@/components/catalog/gacha-card";
import { staticPageRoute } from "@/lib/routes/navigation";
import {
  gachaPresentationReasonButtonLabels,
  gachaPresentationReasonLabels,
  purchaseRightClosed,
  purchaseRightDisplay,
  purchaseRightPanel,
} from "@/components/catalog/gacha-presentation";

const number = new Intl.NumberFormat("ja-JP");
function remainingPercentage(detail: GachaDetail) {
  if (detail.total_count <= 0) return 0;
  return Math.min(100, Math.max(0, (detail.remaining_count / detail.total_count) * 100));
}

function statusMessage(presentation: GachaPresentationState) {
  const reason = presentation.ineligible_reason ?? presentation.cta.reason;
  if (reason) return gachaPresentationReasonLabels[reason] ?? "現在は抽選を利用できません。";
  return presentation.eligible ? "このオリパの抽選対象です。" : "現在は抽選を利用できません。";
}

function disabledActionLabel(presentation: GachaPresentationState) {
  const reason = presentation.cta.reason ?? presentation.ineligible_reason;
  return reason ? gachaPresentationReasonButtonLabels[reason] : "現在は抽選できません";
}

/** オリパ詳細の「注意事項・ご利用条件」の id。確認の画面のリンクから開く。 */
export const gachaNoticesId = "gacha-notices";

/**
 * 特定商取引法に基づく表記のページ。固定ページの一覧（フッターと同じ取得）から、題名で探す。
 * 見つからない・取得できないときは、リンクを出さない。
 */
function useCommerceDisclosureHref(): string | null {
  const client = useOptionalPublicClient();
  const [href, setHref] = useState<string | null>(null);
  useEffect(() => {
    if (!client) return;
    let active = true;
    // 固定ページの一覧を持たない接続（テスト用など）でも、抽選の画面は止めない。
    void Promise.resolve().then(() => client.listFooterPages())
      .then(({ data }) => {
        const page = data.items.find((item) => item.title.includes("特定商取引"));
        if (active && page) setHref(staticPageRoute(page.slug));
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, [client]);
  return href;
}

function openGachaNotices() {
  const notices = document.getElementById(gachaNoticesId);
  if (!notices) return;
  if (notices instanceof HTMLDetailsElement) notices.open = true;
  notices.scrollIntoView?.({ behavior: "smooth", block: "center" });
}

interface PendingOperation {
  readonly count: StorefrontDrawCount;
  readonly idempotencyKey: string;
}

export function GachaDrawPanel({
  detail,
  hasNotices = false,
  onRefresh,
  refreshing = false,
  presentation,
  variant = "page",
}: {
  readonly detail: GachaDetail;
  readonly hasNotices?: boolean;
  readonly onRefresh?: () => void;
  readonly refreshing?: boolean;
  readonly presentation: GachaPresentationState;
  /** "inline" は抽選結果の「同じオリパをもう一度引く」用。画面下に固定せず、回数ごとのボタンにコイン数を併記する。 */
  readonly variant?: "page" | "inline";
}) {
  const router = useRouter();
  const { client, configurationAvailable } = useDrawClient();
  const { refreshWallet } = usePointClient();
  const [selectedCount, setSelectedCount] = useState<StorefrontDrawCount | null>(
    presentation.allowed_draw_counts[0] ?? null,
  );
  const [confirmationState, setConfirmationState] = useState<GachaPresentationState | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [failure, setFailure] = useState<ReturnType<typeof presentDrawProblem> | null>(null);
  const [recoveryId, setRecoveryId] = useState<string | null>(null);
  const pendingOperation = useRef<PendingOperation | null>(null);
  const submittingRef = useRef(false);
  const commerceHref = useCommerceDisclosureHref();
  const enabled = presentation.cta.state === "enabled";
  const saleEnded = purchaseRightClosed(presentation) || detail.presentation?.purchase_right?.closed === true;
  const right = saleEnded ? null : purchaseRightDisplay(presentation);
  const chargePanel = saleEnded ? null : purchaseRightPanel(presentation);
  const drawEnabled = !saleEnded && enabled && presentation.cta.action === "draw";
  const confirming = confirmationState === presentation && drawEnabled && selectedCount !== null &&
    presentation.allowed_draw_counts.includes(selectedCount) && !refreshing;
  const offer = right?.kind === "purchase";
  const capped = right?.kind === "cap";
  const login = !saleEnded && enabled && presentation.cta.action === "login";
  let problem = failure?.message;
  if (failure?.purchaseRightConflict && !offer) {
    problem = right?.kind === "remaining" && drawEnabled && presentation.allowed_draw_counts.length > 0
      ? "引ける回数が足りません。抽選回数を選び直してください。"
      : undefined;
  }

  /** 回数のボタンから、直接、確認の画面へ進む。 */
  function confirmCount(count: StorefrontDrawCount) {
    // 同じ回数をもう一度押したときは、前回の操作のキーを保つ（通信の失敗後のやり直しで、二重に抽選しないため）。
    if (pendingOperation.current?.count !== count) pendingOperation.current = null;
    setFailure(null);
    setSelectedCount(count);
    setConfirmationState(presentation);
  }

  async function executeDraw() {
    if (!client || !selectedCount || !confirming || submittingRef.current || recoveryId) return;
    const operation = pendingOperation.current?.count === selectedCount
      ? pendingOperation.current
      : { count: selectedCount, idempotencyKey: createIdempotencyKey() };
    pendingOperation.current = operation;
    submittingRef.current = true;
    setSubmitting(true);
    setFailure(null);
    try {
      const { data } = await client.createDraw(detail.id, operation.count, {
        idempotency_key: operation.idempotencyKey,
      });
      setRecoveryId(data.id);
      setConfirmationState(null);
      void refreshWallet();
      router.push(drawResultRoute(data.id));
    } catch (error) {
      const failure = presentDrawProblem(error);
      setFailure(failure);
      setConfirmationState(null);
      if (!failure.retryable) pendingOperation.current = null;
      if (failure.purchaseRightConflict) onRefresh?.();
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  const confirmation = !selectedCount
    ? "抽選回数を選択してください。"
    : (
      <>
        {detail.title} を<br />
        <b>{number.format(detail.price_points * selectedCount)}コイン</b> 消費して <b>{number.format(selectedCount)}回</b> 引きます。<br />
        よろしいですか？
      </>
    );

  const dailyLimit = presentation.daily_limit;
  if (refreshing) return <p role="status">抽選条件を確認中…</p>;
  const reason = presentation.ineligible_reason ?? presentation.cta.reason;
  const endedLabel = presentation.sale_state === "sold_out" ? "完売" : "販売終了";
  const endedButton = presentation.sale_state === "sold_out" ? "SOLD OUT" : endedLabel;
  const disabledLabel = saleEnded ? endedButton : capped ? "上限に到達" : disabledActionLabel(presentation);
  const showStatus = !drawEnabled && !offer && !login && !capped &&
    (!saleEnded || reason === "sale_ended" || reason === "sold_out");
  const tray = variant === "inline" ? (
    // 抽選結果の「同じオリパをもう一度引く」。回数ごとのボタンにコイン数を併記し、押すと確認へ進む。
    <div aria-label="抽選オプション" className="result-again__panel" data-cta-state={presentation.cta.state} role="group">
      {right?.message && <p className="result-again__status">{right.message}</p>}
      {offer ? (
        <Link className="result-again__link" href="/points">コインを購入する</Link>
      ) : drawEnabled ? (
        <div aria-label="抽選回数" className="result-again__buttons" role="group">
          {presentation.allowed_draw_counts.map((count) => (
            <button aria-label={`${number.format(count)}回引く`} disabled={!configurationAvailable || submitting || recoveryId !== null} key={count} onClick={() => confirmCount(count)} type="button">
              {number.format(count)}回引く
              <b>{number.format(detail.price_points * count)}コイン</b>
            </button>
          ))}
        </div>
      ) : login ? (
        <Link className="result-again__link" href="/login">ログインして引く</Link>
      ) : (
        !capped && <p className="result-again__status">{saleEnded ? endedLabel : statusMessage(presentation)}</p>
      )}
      {submitting && <p className="result-again__status" role="status">抽選結果を確認中…</p>}
      {!configurationAvailable && <p className="result-again__status">エラーが発生しました、運営までお問い合わせください</p>}
      {problem && <p className="result-again__error" role="alert">{problem}</p>}
      {recoveryId && <Link className="result-again__link" href={drawResultRoute(recoveryId)}>取得済みの結果を表示する</Link>}
    </div>
  ) : (
    // デザイン最終版 2026-11-13：画面の下に貼り付くエリア。単価・残り・メーター・上限をまとめ、その下に回数のボタンを並べる。
    <aside aria-label="抽選オプション" className="oripa-draw" data-cta-state={presentation.cta.state}>
      <div className="oripa-draw__inner">
        {/* 販売を終えたオリパ（完売・販売終了）は、単価・残り・メーター・上限を出さない（2026-12-11 先方のご要望） */}
        {saleEnded && (
          <div className="oripa-draw__row">
            <p className="oripa-draw__price" />
            <p className="oripa-draw__rest oripa-draw__ended">{endedLabel}</p>
          </div>
        )}
        {!saleEnded && <>
        <div className="oripa-draw__row">
          <p className="oripa-draw__price">{number.format(detail.price_points)}<small>コイン / 1回</small></p>
          <p className="oripa-draw__rest">残り {number.format(detail.remaining_count)}<small>/</small>{number.format(detail.total_count)}</p>
        </div>
        <div aria-label={`残り${detail.remaining_count}口、全${detail.total_count}口`} className="oripa-draw__meter" role="progressbar" aria-valuemax={detail.total_count} aria-valuemin={0} aria-valuenow={detail.remaining_count}>
          <span style={{ width: `${remainingPercentage(detail)}%` }} />
        </div>
        </>}
        {!saleEnded && !dailyLimit.unlimited && (
          <p className="oripa-draw__limit">
            お一人様 1日{number.format(dailyLimit.limit)}口まで
            {dailyLimit.remaining !== null && <>（本日の残り {number.format(dailyLimit.remaining)}口）</>}
          </p>
        )}
        {chargePanel && <PurchaseRightBox panel={chargePanel} />}
        {right?.message && <p className="oripa-draw__limit oripa-draw__right">{right.message}</p>}
        {offer ? (
          <div className="oripa-draw__buttons"><Link href="/points">コインを購入する</Link></div>
        ) : drawEnabled ? (
          <div aria-label="抽選回数" className="oripa-draw__buttons" role="group">
            {presentation.allowed_draw_counts.map((count) => (
              <button disabled={!configurationAvailable || submitting || recoveryId !== null} key={count} onClick={() => confirmCount(count)} type="button">
                {number.format(count)}回引く
              </button>
            ))}
          </div>
        ) : (
          <div className="oripa-draw__buttons">
            {login
              ? <Link href="/login">ログインして引く</Link>
              : <button disabled type="button">{disabledLabel}</button>}
          </div>
        )}
        {showStatus && <p className="oripa-draw__status">{statusMessage(presentation)}</p>}
        {submitting && <p className="oripa-draw__status" role="status">抽選結果を確認中…</p>}
        {!configurationAvailable && <p className="oripa-draw__status">エラーが発生しました、運営までお問い合わせください</p>}
        {problem && <p className="oripa-draw__error" role="alert">{problem}</p>}
        {recoveryId && <Link className="oripa-draw__recovery" href={drawResultRoute(recoveryId)}>取得済みの結果を表示する</Link>}
      </div>
    </aside>
  );

  return (
    <>
      {tray}
      <ConfirmationDialog
        confirmDisabled={submitting}
        confirmLabel={submitting ? "処理中…" : "オリパを引く"}
        description={confirmation}
        {...(!hasNotices && !commerceHref ? {} : {
          footer: (
            <>
              {commerceHref && <Link href={commerceHref} rel="noopener" target="_blank">特定商取引法に基づく表記</Link>}
              {commerceHref && hasNotices && " ／ "}
              {/* 注意事項は、オリパ詳細の画面にあるときだけ開ける */}
              {hasNotices && <button onClick={() => { if (!submitting) { setConfirmationState(null); openGachaNotices(); } }} type="button">注意事項・ご利用条件</button>}
            </>
          ),
        })}
        hideTitle
        onCancel={() => { if (!submitting) setConfirmationState(null); }}
        onConfirm={() => { void executeDraw(); }}
        open={confirming}
        title="抽選内容を確認"
      />
    </>
  );
}
