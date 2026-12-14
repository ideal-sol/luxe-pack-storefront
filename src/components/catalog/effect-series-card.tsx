import Link from "next/link";
import { effectImageUrl, findEffectSeries } from "@/lib/presentation/effect-series";
import { gachaEffectGuideRoute } from "@/lib/routes/navigation";

/**
 * オリパ詳細の「この企画で流れる演出」（デザイン第2便「03 オリパ詳細」。提供割合のすぐ下）。
 * 枠全体が演出早見表へのリンク（そのシリーズを選んだ状態で開く）。
 * 演出シリーズが未設定・未知のキー・中身の無いシリーズのときは、枠ごと出さない。
 *
 * シリーズのキーは Platform のオリパの設定「演出シリーズ」から受け取る（Codex 依頼で追加予定）。
 * Client に項目が入るまでは、オリパ詳細からは呼ばない。
 */
export function EffectSeriesCard({ seriesKey, slug }: { readonly seriesKey: string | null | undefined; readonly slug: string }) {
  const series = findEffectSeries(seriesKey);
  if (!series) return null;
  const image = effectImageUrl(series.cardImage);
  return (
    <Link className="ens-card" href={gachaEffectGuideRoute(slug, series.key)}>
      {/* eslint-disable-next-line @next/next/no-img-element -- 固定のブランド素材は静的配信のみで最適化不要 */}
      {image && <img alt="" height={64} src={image} width={64} />}
      <span className="tx">
        <span className="k">この企画で流れる演出</span>
        <span className="v">{series.title}</span>
        <span className="s">{series.cardDescription}</span>
      </span>
      <span aria-hidden="true" className="go">アツさ<br />早見表</span>
    </Link>
  );
}
