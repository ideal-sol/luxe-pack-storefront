import Link from "next/link";
import type { ReactNode } from "react";
import type { GachaSummary, LoginGachaSummary } from "@/lib/platform";
import { CatalogAsset } from "./catalog-asset";
import { gachaSaleStateLabels, purchaseRightPanel, type PurchaseRightPanel } from "./gacha-presentation";
import { isSaleEnded } from "./gacha-sort";

const points = new Intl.NumberFormat("ja-JP");

/**
 * オリパのカード（デザイン最終版 2026-11-13）。
 * 出すのは「サムネイル・タグ・単価と残りの1行・残りメーター」の4点だけ。
 * タイトルの文字と「詳細を見る」のボタンは出さず、カード全体を押すと詳細へ進む。
 * 表示だけの部品で、販売・抽選の判断はしない。
 */
export interface OripaCardTag {
  readonly label: string;
  readonly tone: "sale" | "category" | "free" | "muted";
}

export function OripaCard({
  dimmed = false,
  extra = null,
  highlight = false,
  href,
  imageAlt,
  imageSrc,
  meterRatio,
  price,
  priority = false,
  rest,
  restBoxed = false,
  tags,
  title,
}: {
  /** 販売を終えたオリパ。サムネイルを白黒にして暗くする */
  readonly dimmed?: boolean;
  /** メーターの下に足す欄（チャージオリパの枠）。単価・残り・メーターの位置は変えない */
  readonly extra?: ReactNode;
  /** 黄色の枠で目立たせる（ホームの先頭、一覧でいちばん単価が高い1枚） */
  readonly highlight?: boolean;
  readonly href: string;
  readonly imageAlt: string;
  readonly imageSrc?: string | null;
  /** 残りメーターの割合（0〜1）。null はメーターを出さない */
  readonly meterRatio: number | null;
  readonly price: ReactNode;
  readonly priority?: boolean;
  readonly rest: ReactNode;
  /** 残りの欄を「1日1回」のような小さな札の形にする */
  readonly restBoxed?: boolean;
  readonly tags: readonly OripaCardTag[];
  readonly title: string;
}) {
  return (
    <article className="oripa-card" data-dimmed={dimmed ? "true" : undefined} data-highlight={highlight ? "true" : undefined}>
      <Link aria-label={`${title}の詳細を見る`} className="oripa-card__link" href={href}>
        <div className="oripa-card__thumb">
          <CatalogAsset alt={imageAlt} fallbackLabel="画像を準備中" priority={priority} src={imageSrc ?? null} />
        </div>
        {tags.length > 0 && (
          <div className="oripa-card__tags">
            {tags.map((tag) => <span className={`oripa-tag oripa-tag--${tag.tone}`} key={`${tag.tone}-${tag.label}`}>{tag.label}</span>)}
          </div>
        )}
        <div className="oripa-card__row">
          <div className="oripa-card__price">{price}</div>
          <div className={restBoxed ? "oripa-card__rest oripa-card__rest--boxed" : "oripa-card__rest"}>{rest}</div>
        </div>
        {meterRatio === null
          ? <div aria-hidden="true" className="oripa-card__pad" />
          : (
            <div aria-hidden="true" className="oripa-card__meter">
              <span style={{ width: `${Math.min(100, Math.max(0, meterRatio * 100))}%` }} />
            </div>
          )}
        {extra}
      </Link>
    </article>
  );
}

/**
 * 通常のオリパ。単価・残り口数・総口数を出すかどうかは Platform の表示設定に従う。
 * 販売を終えたオリパ（完売・販売終了）は、単価・残り・メーターを出さない（2026-12-11 先方のご要望）。
 */
export function GachaCard({
  gacha,
  highlight = false,
  priority = false,
}: {
  readonly gacha: GachaSummary;
  readonly highlight?: boolean;
  readonly priority?: boolean;
}) {
  const asset = gacha.presentation_asset?.media_type === "image" ? gacha.presentation_asset : null;
  const presentation = gacha.presentation;
  const display = presentation?.display;
  const ended = isSaleEnded(gacha);
  const showPricePoints = !ended && (display?.show_price_points ?? true);
  const showTotalCount = display?.show_total_count ?? true;
  const saleState = presentation?.sale_state;
  const panel = ended ? null : purchaseRightPanel(presentation);
  const tags: OripaCardTag[] = [
    ...(saleState ? [{ label: gachaSaleStateLabels[saleState], tone: saleState === "on_sale" ? "sale" as const : "muted" as const }] : []),
    { label: gacha.category.name, tone: "category" },
  ];
  return (
    <OripaCard
      dimmed={ended}
      extra={panel && <PurchaseRightBox panel={panel} />}
      highlight={highlight}
      href={`/gachas/${gacha.slug}`}
      imageAlt={asset?.alt_text ?? gacha.title}
      imageSrc={asset?.path ?? null}
      meterRatio={!ended && showTotalCount && gacha.total_count > 0 ? gacha.remaining_count / gacha.total_count : null}
      price={showPricePoints ? <>{points.format(gacha.price_points)}<small>コイン / 1回</small></> : null}
      priority={priority}
      rest={ended && saleState ? <span className="oripa-card__ended">{gachaSaleStateLabels[saleState]}</span> : (
        <span aria-label={showTotalCount ? `残り${gacha.remaining_count}口、全${gacha.total_count}口` : `残り${gacha.remaining_count}口`}>
          残り {points.format(gacha.remaining_count)}
          {showTotalCount && <><small>/</small>{points.format(gacha.total_count)}</>}
        </span>
      )}
      tags={tags}
      title={gacha.title}
    />
  );
}

/** ログインボーナス・新規登録限定のオリパ。口数が無いので、残りの代わりに回数の条件を出す。 */
export function LoginGachaCard({ gacha, priority = false }: { readonly gacha: LoginGachaSummary; readonly priority?: boolean }) {
  const signupOnce = gacha.gacha_type === "signup_once";
  const free = signupOnce || gacha.price_points <= 0;
  const image = gacha.thumbnail?.media_type === "image" ? gacha.thumbnail : null;
  return (
    <OripaCard
      href={`/login-gachas/${encodeURIComponent(gacha.id)}`}
      imageAlt={image?.alt_text ?? gacha.title}
      imageSrc={image?.path ?? null}
      meterRatio={null}
      price={free ? "無料" : <>{points.format(gacha.price_points)}<small>コイン / 1回</small></>}
      priority={priority}
      rest={signupOnce ? "1人1回" : "1日1回"}
      restBoxed
      tags={[{ label: signupOnce ? "新規登録限定" : "ログインボーナス", tone: "free" }]}
      title={gacha.title}
    />
  );
}

/** チャージオリパの枠：チャージ（次の1回まで）・今引ける・残り挑戦枠。詳細ページの抽選の欄でも使う */
export function PurchaseRightBox({ panel }: { readonly panel: PurchaseRightPanel }) {
  return (
    <div className="oripa-charge" data-columns={panel.slots ? "3" : "2"}>
      <div className="oripa-charge__cell oripa-charge__cell--charge">
        <span className="oripa-charge__label">チャージ</span>
        {panel.charge ? (
          <>
            <b className="oripa-charge__value">あと ¥{panel.charge.toNext}</b>
            <span className="oripa-charge__sub">¥{panel.charge.progress} / ¥{panel.charge.unit}</span>
            <span aria-hidden="true" className="oripa-charge__bar"><span style={{ width: `${Math.min(100, Math.max(0, panel.charge.ratio * 100))}%` }} /></span>
          </>
        ) : (
          <>
            <b className="oripa-charge__value">上限に到達</b>
            {panel.slots && <span className="oripa-charge__sub">お一人様 {panel.slots.max}回まで</span>}
            <span aria-hidden="true" className="oripa-charge__bar" data-full="true"><span style={{ width: "100%" }} /></span>
          </>
        )}
      </div>
      <div className="oripa-charge__cell">
        <span className="oripa-charge__label">{panel.countLabel}</span>
        <b className="oripa-charge__value" data-active={panel.usable !== "0" ? "true" : undefined}>{panel.usable}回</b>
      </div>
      {panel.slots && (
        <div className="oripa-charge__cell">
          <span className="oripa-charge__label">残り挑戦枠</span>
          <b className="oripa-charge__value">{panel.slots.left} / {panel.slots.max}</b>
        </div>
      )}
    </div>
  );
}
