"use client";

import { PrizeGradeBadge, prizeDisplayName } from "@/components/catalog/prize-grade";

import { ExchangeOnlyNotice } from "./exchange-only-notice";

import Link from "next/link";
import { EffectSeriesCard } from "@/components/catalog/effect-series-card";
import { MemberAccess, SessionBoundContent } from "@/components/auth/member-access";
import { useEffect, useState } from "react";
import type {
  GachaDetail,
  GachaPresentationState,
  PlatformProblemPresentation,
} from "@/lib/platform";
import { isPlatformNotFound, presentPlatformProblem } from "@/lib/platform";
import { RankLineupImage } from "./rank-lineup-image";
import { CatalogAsset } from "./catalog-asset";
import { CatalogLoading, CatalogMessage } from "./catalog-message";
import { useGachaRestore } from "./use-gacha-restore";
import { gachaSaleStateLabels, purchaseRightClosed } from "./gacha-presentation";
import { usePublicClient } from "./public-client-provider";
import { GachaDrawPanel } from "@/components/draw/gacha-draw-panel";
import { gachaNoticesId } from "@/components/draw/gacha-draw-panel";
import { gachaPrizeRateRoute } from "@/lib/routes/navigation";

type DetailState =
  | { readonly status: "loading" }
  | { readonly status: "configuration-unavailable" }
  | { readonly status: "not-found" }
  | { readonly status: "error"; readonly problem: PlatformProblemPresentation }
  | {
      readonly status: "ready";
      readonly requestKey: number;
      readonly detail: GachaDetail;
      readonly presentation: GachaPresentationState;
    };

const number = new Intl.NumberFormat("ja-JP");
function formatDateTime(value: string | null) {
  if (!value) return null;
  return new Intl.DateTimeFormat("ja-JP", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Tokyo",
  }).format(new Date(value));
}

/**
 * 景品ラインナップ（デザイン最終版 2026-11-13）。
 * 見出しは置かず、等賞の帯の画像を中央に出す。カードは白地で、1点だけの賞は1枚を大きく、複数ある賞は2列（PC は4列）。
 */
function PrizeSections({ detail }: { readonly detail: GachaDetail }) {
  const ranks = [...detail.ranks].sort((left, right) =>
    left.display_order - right.display_order || left.rank_id.localeCompare(right.rank_id));

  return (
    <section aria-labelledby="gacha-prizes" className="oripa-lineup">
      <h2 className="visually-hidden" id="gacha-prizes">景品ラインナップ</h2>
      {ranks.length === 0 ? (
        <p className="gacha-detail__neutral">公開中の景品情報はありません。</p>
      ) : ranks.map((rank) => {
        const prizes = (detail.prizes ?? []).filter((prize) => prize.rank_id === rank.rank_id);
        return (
          <section aria-labelledby={`rank-${rank.rank_id}`} className="oripa-lineup__tier" key={rank.rank_id}>
            <h3 aria-label={rank.rank_name} className="oripa-lineup__cap" id={`rank-${rank.rank_id}`}>
              <RankLineupImage image={rank.lineup_image} name={rank.rank_name} />
            </h3>
            <div className="oripa-lineup__cards" data-single={prizes.length === 1 ? "true" : undefined}>
              {prizes.map((prize) => {
                const asset = prize.presentation_asset?.media_type === "image" ? prize.presentation_asset : null;
                const grade = prize.grade_label;
                const name = prizeDisplayName(prize.name, grade);
                return (
                  <div aria-label={name} className="oripa-lineup__card" key={prize.id} role="group">
                    <div className="oripa-lineup__photo">
                      <PrizeGradeBadge grade={grade} />
                      <CatalogAsset alt={asset?.alt_text ?? name} fallbackLabel="画像を準備中" {...(asset?.path ? { src: asset.path } : {})} />
                    </div>
                    <p className="oripa-lineup__name">{name}</p>
                    {prize.shipping_only === true && <p className="oripa-lineup__badge">配送のみ・コイン交換不可</p>}
                    {rank.show_total_stock === true && prize.total_inventory != null && (
                      <p className="oripa-lineup__stock">{number.format(prize.total_inventory)}点</p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </section>
  );
}

/**
 * オリパ詳細（デザイン最終版 2026-11-13）。
 * サムネイルの下のタイトル・単価・残り口数・メーターは出さず、画面の下に貼り付くエリア（GachaDrawPanel）にまとめる。
 * 注意事項・ご利用条件は、最初は閉じた状態。PC はサムネイルと説明を左右に並べる。
 */
function DetailContent({ detail, presentation, refresh, refreshing }: {
  readonly detail: GachaDetail;
  readonly presentation: GachaPresentationState;
  readonly refresh: () => void;
  readonly refreshing: boolean;
}) {
  const asset = detail.presentation_asset?.media_type === "image" ? detail.presentation_asset : null;
  const publishEnd = formatDateTime(detail.publish_end_at);
  // ログイン前かどうかは、Platform が返す表示状態（user_state）で見る。Storefront 側のセッションからは判定しない。
  const guest = presentation.user_state === "unauthenticated";
  const exchangeOnlyNames = (detail.prizes ?? []).filter((prize) => prize.exchange_only === true).map((prize) => prize.name);
  const settings = detail.presentation?.purchase_right;
  const notice = settings && !settings.closed && !purchaseRightClosed(presentation) && !refreshing ? settings : null;
  const hasNotices = Boolean(notice || detail.notices || exchangeOnlyNames.length);
  const panel = <GachaDrawPanel detail={detail} hasNotices={hasNotices} onRefresh={refresh} presentation={presentation} refreshing={refreshing} />;
  return (
    <article className="oripa-detail">
      <nav aria-label="パンくず" className="oripa-detail__crumb">
        <Link href="/">ホーム</Link><span aria-hidden="true">/</span><Link href="/gachas">オリパ</Link><span aria-hidden="true">/</span><b aria-current="page">{detail.title}</b>
      </nav>
      <div className="oripa-detail__layout">
        <div className="oripa-detail__visual" data-dimmed={presentation.sale_state === "sold_out" || presentation.sale_state === "ended" ? "true" : undefined}>
          <CatalogAsset alt={asset?.alt_text ?? detail.title} fallbackLabel="画像を準備中" priority {...(asset?.path ? { src: asset.path } : {})} />
        </div>
        <div className="oripa-detail__info">
          <h1 className="visually-hidden">{detail.title}</h1>
          <div className="oripa-detail__tags">
            <span className={`oripa-tag oripa-tag--${presentation.sale_state === "on_sale" ? "sale" : "muted"}`}>{gachaSaleStateLabels[presentation.sale_state]}</span>
            <span className="oripa-tag oripa-tag--category">{detail.category.name}</span>
            <span className="oripa-tag oripa-tag--free">販売開始 {formatDateTime(detail.publish_start_at)}</span>
            {publishEnd && <span className="oripa-tag oripa-tag--free">販売終了予定 {publishEnd}</span>}
          </div>
          <Link className="oripa-detail__rate" href={gachaPrizeRateRoute(detail.slug)}>
            提供割合（確率）を見る <span aria-hidden="true">›</span>
          </Link>
          <EffectSeriesCard seriesKey={detail.effect_series} slug={detail.slug} />
          {hasNotices && (
            <details className="oripa-accordion" id={gachaNoticesId}>
              <summary>
                <span className="oripa-accordion__title">注意事項・ご利用条件</span>
                <span aria-hidden="true" className="oripa-accordion__chevron">▼</span>
                <span className="oripa-accordion__note">※ご購入前に必ずご確認ください</span>
              </summary>
              <div className="oripa-accordion__body">
                {notice && (
                  <p>公開からのコイン購入 {number.format(notice.unit_amount)}円ごとに 1回 引けます{notice.max_count != null && `（お一人様 ${number.format(notice.max_count)}回まで）`}。引くには 1回 {number.format(detail.price_points)}コインが必要です。</p>
                )}
                {detail.notices && <p>{detail.notices}</p>}
                <ExchangeOnlyNotice names={exchangeOnlyNames} />
              </div>
            </details>
          )}
          {detail.description && (
            <section aria-labelledby="gacha-description" className="oripa-detail__about">
              <h2 id="gacha-description">このオリパについて</h2>
              <p>{detail.description}</p>
            </section>
          )}
          {/* ログイン前は、単価・残りと「ログインして引く」を出す（押せる内容は Platform の返す値のまま）。ログイン後は SMS 認証などの確認を通す。 */}
          {guest ? panel : <MemberAccess>{panel}</MemberAccess>}
        </div>
      </div>
      <PrizeSections detail={detail} />
    </article>
  );
}

export function GachaDetailView({ slug }: { readonly slug: string }) {
  return <SessionBoundContent><GachaDetailReader key={slug} slug={slug} /></SessionBoundContent>;
}

function GachaDetailReader({ slug }: { readonly slug: string }) {
  const { client, configurationAvailable } = usePublicClient();
  const [requestKey, setRequestKey] = useState(0);
  const [state, setState] = useState<DetailState>(
    configurationAvailable ? { status: "loading" } : { status: "configuration-unavailable" },
  );

  useEffect(() => {
    if (!client) return;
    let active = true;
    void Promise.resolve()
      .then(async () => {
        if (!active) return;
        const { data } = await client.getGachaBySlug(slug);
        if (!active) return;
        const presentation = await client.getGachaPresentation(data.data.id);
        if (active) setState({ requestKey, detail: data.data, presentation: presentation.data.data, status: "ready" });
      })
      .catch((error: unknown) => {
        if (!active) return;
        setState(isPlatformNotFound(error)
          ? { status: "not-found" }
          : { status: "error", problem: presentPlatformProblem(error) });
      });
    return () => { active = false; };
  }, [client, requestKey, slug]);

  function refresh() {
    setRequestKey((current) => current + 1);
  }
  useGachaRestore(refresh);

  function retry() {
    setState({ status: "loading" });
    setRequestKey((current) => current + 1);
  }

  if (state.status === "loading") return <CatalogLoading label="オリパ詳細を読み込み中" />;
  if (state.status === "configuration-unavailable") {
    return <CatalogMessage description="現在、オリパ詳細を表示できません" title="オリパ詳細を表示できません" tone="error" />;
  }
  if (state.status === "not-found") {
    return <CatalogMessage description="指定されたオリパは公開されていないか、見つかりません。" title="オリパが見つかりません" />;
  }
  if (state.status === "error") {
    return <CatalogMessage action={retry} description={state.problem.message} title="オリパ詳細を取得できませんでした" tone="error" />;
  }
  return <DetailContent detail={state.detail} presentation={state.presentation} refresh={refresh} refreshing={state.requestKey !== requestKey} />;
}
