import Link from "next/link";
import { availableEffectSeries, effectImageUrl, findEffectSeries, type EffectSeries } from "@/lib/presentation/effect-series";
import { gachaDetailRoute, gachaEffectGuideRoute } from "@/lib/routes/navigation";

/**
 * 演出早見表（デザイン第2便「12 演出早見表」）。固定の中身を出すだけで、Platform には問い合わせない。
 * 色を変えるのは .ens-stage の中だけ（編ごとの色は .ens-stage にキー〔iseki・battle・orika〕を付ける。ポケゾウ編は付けない）。
 * 戻るリンクと見出しは、ほかの画面と同じ部品。
 */
export function EffectGuide({ seriesKey, slug }: { readonly seriesKey?: string | undefined; readonly slug: string }) {
  const all = availableEffectSeries();
  const current = findEffectSeries(seriesKey) ?? all[0] ?? null;
  return (
    <article className="effect-guide">
      <Link className="prize-rate__back" href={gachaDetailRoute(slug)}><span aria-hidden="true">←</span>オリパ詳細へ戻る</Link>
      {current ? (
        <div className={current.key === "pokezou" ? "ens-stage" : `ens-stage ${current.key}`}>
          {all.length > 1 && (
            <nav aria-label="演出のシリーズ" className="ens-pick">
              {all.map((entry) => (
                <Link aria-current={entry.key === current.key ? "page" : undefined} className={entry.key === current.key ? "on" : undefined} href={gachaEffectGuideRoute(slug, entry.key)} key={entry.key} replace scroll={false}>{entry.tabLabel}</Link>
              ))}
            </nav>
          )}
          <SeriesBody series={current} />
        </div>
      ) : (
        <p className="gacha-detail__neutral">演出早見表は準備中です。</p>
      )}
    </article>
  );
}

function SeriesBody({ series }: { readonly series: EffectSeries }) {
  return (
    <>
      <div className="ens-ttl">
        <span className="cap">{series.tabLabel}</span>
        <h3>{series.title}</h3>
        <p className="ld">{series.lead.text}<b>{series.lead.emphasis}</b></p>
      </div>

      <h4 className="ens-h"><b>{series.effectsHeading}</b><i aria-hidden="true" /></h4>
      <ol className="ens">
        {series.effects.map((effect, index) => {
          const image = effectImageUrl(effect.image);
          return (
          <li className={effect.color === "rainbow" ? "it rb" : "it"} key={effect.name} style={effect.color === "rainbow" ? undefined : { "--c": effect.color } as React.CSSProperties}>
            <div className="in">
              <span aria-hidden="true" className="num">{index + 1}</span>
              {/* eslint-disable-next-line @next/next/no-img-element -- 固定のブランド素材は静的配信のみで最適化不要 */}
              {image && <img alt={effect.name} height={72} loading="lazy" src={image} width={72} />}
              <div className="tx">
                <p className="nm">{effect.name}{effect.label && <span className="bd">{effect.label}</span>}</p>
                <p className="ds">{effect.description}</p>
              </div>
              <Stars count={effect.stars} />
            </div>
          </li>
          );
        })}
      </ol>

      {series.secrets.length > 0 && (
        <>
          <h4 className="ens-h"><b>出たらアツい！</b><i aria-hidden="true" /></h4>
          <ul className="ens-secret">
            {series.secrets.map((secret) => (
              <li className="sc" key={secret.name.join("")}>
                <div aria-hidden="true" className="q">？</div>
                <p className="nm">{secret.name.map((line, index) => <span key={line}>{index > 0 && <br />}{line}</span>)}</p>
                <p className="ds">{secret.description}</p>
                <Stars count={5} />
              </li>
            ))}
          </ul>
        </>
      )}

      {series.note.length > 0 && (
        <p className="ens-note">{series.note.map((line, index) => <span key={line}>{index > 0 && <br />}{line}</span>)}</p>
      )}
    </>
  );
}

function Stars({ count }: { readonly count: number }) {
  const lit = Math.max(0, Math.min(5, count));
  return (
    <span aria-label={`アツさ 星${lit}つ（5つ中）`} className="st" role="img">
      <em>{"★".repeat(lit)}</em>{"★".repeat(5 - lit)}
    </span>
  );
}
