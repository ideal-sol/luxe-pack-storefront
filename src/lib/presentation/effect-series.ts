import { brandAssetUrl } from "@/lib/brand-assets";

/**
 * 演出早見表（デザイン第2便 2026-12-01「12 演出早見表」「03 オリパ詳細」の入口）。
 *
 * 固定ページとして持つ（2026-12-14 決定）。文章と画像は先方の用意したもの。
 * シリーズのキーは、Platform のオリパの設定「演出シリーズ」の値と同じにする（Codex 依頼で追加予定）。
 * 中身（effects）がまだ無いシリーズは、タブにも入口にも出さない。
 */

export type EffectSeriesKey = "pokezou" | "iseki" | "battle" | "orika";

export interface EffectItem {
  /** 帯の色。最上位は虹色（rainbow） */
  readonly color: string | "rainbow";
  readonly description: string;
  readonly image: string;
  readonly label?: string;
  readonly name: string;
  /** 星の数（1〜5） */
  readonly stars: number;
}

export interface EffectSecret {
  readonly description: string;
  readonly name: readonly string[];
}

export interface EffectSeries {
  readonly cardDescription: string;
  readonly cardImage: string | null;
  readonly effects: readonly EffectItem[];
  readonly key: EffectSeriesKey;
  readonly lead: { readonly emphasis: string; readonly text: string };
  readonly note: readonly string[];
  readonly secrets: readonly EffectSecret[];
  readonly tabLabel: string;
  readonly title: string;
}

const pokezou: EffectSeries = {
  cardDescription: "どの種目が始まるかでアツさが変わります",
  cardImage: "effects/pokezou_bench2.webp",
  effects: [
    { color: "#9AA6BF", description: "屋台のラーメンに手が伸びる。食べてしまったら、そこで終わり", image: "effects/pokezou_ramen.webp", name: "ラーメン演出", stars: 1 },
    { color: "#3DA5FF", description: "ぐっと我慢して走り出す。走り切れたらひとつ上へ", image: "effects/pokezou_running.webp", name: "ランニング演出", stars: 2 },
    { color: "#FF4D4D", description: "「縄跳び大会」の幕が出たらチャンス", image: "effects/pokezou_nawatobi.webp", label: "チャンス", name: "縄跳び大会演出", stars: 3 },
    { color: "#FFC21A", description: "ベンチ台に寝たら上位。バーベルを上げ切れるか", image: "effects/pokezou_bench1.webp", label: "激アツ", name: "ベンチプレス演出", stars: 4 },
    { color: "rainbow", description: "プレートが増えて顔がまっ赤。最上位を狙う合図", image: "effects/pokezou_bench2.webp", label: "超激アツ", name: "ベンチプレス演出（重い）", stars: 5 },
  ],
  key: "pokezou",
  lead: { emphasis: "どの種目が始まったかでアツさが変わります。", text: "オリパを引くと流れる動画です。" },
  note: [
    "挑戦に失敗しても終わりではありません。そのあとに出た色がそのまま結果です。",
    "※企画によって流れる動画は異なります。",
  ],
  secrets: [
    { description: "いつもと違う合図が出たら、ゴールはもう決まっている", name: ["先バレ演出！？"] },
    { description: "もうダメだと思った瞬間に流れが変わる", name: ["プチュン演出"] },
    { description: "助けが入ったら、いちばん上への挑戦", name: ["助っ人が", "飛び込んでくる"] },
  ],
  tabLabel: "ポケゾウ編",
  title: "ポケゾウを痩せさせろ！！",
};

/** 中身を受け取り次第、ここに足す（遺跡編・バトル編・オリカ編）。タブの並びはこの順。 */
const series: readonly EffectSeries[] = [pokezou];

/**
 * 演出のコマ画像の URL。画像がまだブランド素材に登録されていない（manifest に無い）ときは null を返し、画像なしで表示する。
 * コマ画像の登録（public/brand/effects、manifest、本番ビルドの確認）は Codex 依頼に含めている。登録後は自動で表示される。
 */
export function effectImageUrl(path: string | null): string | null {
  if (!path) return null;
  try { return brandAssetUrl(path); } catch { return null; }
}

/** 中身があり、画面に出せるシリーズの一覧 */
export function availableEffectSeries(): readonly EffectSeries[] {
  return series.filter((entry) => entry.effects.length > 0);
}

/** キーに対応するシリーズ。未知のキー・中身が無いシリーズは null */
export function findEffectSeries(key: string | null | undefined): EffectSeries | null {
  if (!key) return null;
  return availableEffectSeries().find((entry) => entry.key === key) ?? null;
}
