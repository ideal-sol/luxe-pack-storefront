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
  /** 演出の一覧の見出し（編ごとに違う） */
  readonly effectsHeading: string;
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
  effectsHeading: "何が始まった？",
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

// 遺跡編・バトル編・オリカ編（デザイン 2026-12-16「12b〜12d 演出早見表」）。
// 入口の説明（cardDescription）はデザインに無いため、リードの強調の文を使う。入口の画像は最上位（虹色）の演出の画像。
const iseki: EffectSeries = {
  cardDescription: "そのあと何が起きるかでアツさが変わります",
  cardImage: "effects/iseki_mamorigami.webp",
  effects: [
    { color: "#9AA6BF", description: "何も起きないまま、パックが静かに光る", image: "effects/iseki_tsujo.webp", name: "そのまま進む", stars: 1 },
    { color: "#3DA5FF", description: "ふくまるが画面いっぱいに飛び出してくる", image: "effects/iseki_cutin.webp", name: "カットイン演出", stars: 2 },
    { color: "#FF4D4D", description: "画面が暗くなって文字が出る。文字が強いほど上へ", image: "effects/iseki_kokuchi.webp", label: "チャンス", name: "告知演出", stars: 3 },
    { color: "#FFC21A", description: "古代の扉が現れる。扉の色が赤から金に変わればさらに上", image: "effects/iseki_tobira.webp", label: "激アツ", name: "扉演出", stars: 4 },
    { color: "rainbow", description: "遺跡の守り神が姿を見せたら、最上位を狙う合図", image: "effects/iseki_mamorigami.webp", label: "超激アツ", name: "守り神演出", stars: 5 },
  ],
  effectsHeading: "そのあと何が起きた？",
  key: "iseki",
  lead: { emphasis: "そのあと何が起きるかでアツさが変わります。", text: "石碑が光り、鐘が鳴り、魔法陣からパックが浮かびます。" },
  note: [
    "同じ演出でも、そのあとに出る色で結果が変わります。最後まで見届けてください。",
    "※企画によって流れる動画は異なります。",
  ],
  secrets: [
    { description: "始まってすぐ仲間がびっしり現れたら、その時点で期待していい", name: ["群予告演出！？"] },
    { description: "画面が一瞬止まって、何かがおかしいと思ったら、そこから最上位へ", name: ["フリーズ演出！？"] },
    { description: "出てきた文字が最後まで強くなったら、もう決まっている", name: ["鉄板演出！？"] },
  ],
  tabLabel: "遺跡編",
  title: "遺跡探検",
};

const battle: EffectSeries = {
  cardDescription: "殴られても立ち上がれるかでアツさが変わります",
  cardImage: "effects/battle_shogeki.webp",
  effects: [
    { color: "#9AA6BF", description: "殴られて膝をつき、そのまま動かなくなる", image: "effects/battle_hiza.webp", name: "膝をついて終わる", stars: 1 },
    { color: "#3DA5FF", description: "食いしばって自力で立ち上がったら、まだ終わっていない", image: "effects/battle_tatsu.webp", name: "立ち上がる演出", stars: 2 },
    { color: "#FF4D4D", description: "相手も本気になって技を撃ち合う", image: "effects/battle_taiketsu.webp", label: "チャンス", name: "殴り合い演出", stars: 3 },
    { color: "#FFC21A", description: "オリカが画面いっぱいに現れたら、ここから巻き返す", image: "effects/battle_sukedachi.webp", label: "激アツ", name: "助太刀演出", stars: 4 },
    { color: "rainbow", description: "画面いっぱいに赤い波が広がったら、最上位を狙う合図", image: "effects/battle_shogeki.webp", label: "超激アツ", name: "赤い衝撃演出", stars: 5 },
  ],
  effectsHeading: "どこまで戦えた？",
  key: "battle",
  lead: { emphasis: "殴られても立ち上がれるかでアツさが変わります。", text: "荒野で強敵と向かい合います。" },
  note: [
    "最後に出るカードに誰が描かれているかでも、どこまで行けたかが分かります。",
    "※企画によって流れる動画は異なります。",
  ],
  secrets: [
    { description: "ほんの一瞬だけ何かが横切ったら、もう決まっている", name: ["ダナゾ演出！？"] },
    { description: "見たことのない絵が出てきたら、それはいちばん上の合図", name: ["プレミア演出！？"] },
    { description: "最後のカードに仲間がそろっていたら、最上位にたどり着いた証", name: ["全員集合！？"] },
  ],
  tabLabel: "バトル編",
  title: "バトル開始！！",
};

const orika: EffectSeries = {
  cardDescription: "どれだけお客が集まったかでアツさが変わります",
  cardImage: "effects/orika_niji.webp",
  effects: [
    { color: "#9AA6BF", description: "声をかけても、だれひとり立ち止まらない", image: "effects/orika_daremo.webp", name: "だれも来ない", stars: 1 },
    { color: "#3DA5FF", description: "ひとりだけ入ってくれたら、まだ上がある", image: "effects/orika_hitori.webp", name: "ひとり来店", stars: 2 },
    { color: "#FF4D4D", description: "レジに列ができはじめたらチャンス", image: "effects/orika_gyoretsu.webp", label: "チャンス", name: "行列ができる", stars: 3 },
    { color: "#FFC21A", description: "レジが追いつかず、カードが宙を舞いはじめる", image: "effects/orika_cardmau.webp", label: "激アツ", name: "カードが舞う", stars: 4 },
    { color: "rainbow", description: "店じゅうが虹色の光に包まれたら、そこがいちばん上", image: "effects/orika_niji.webp", label: "超激アツ", name: "虹の光があふれる", stars: 5 },
  ],
  effectsHeading: "どれだけ集まった？",
  key: "orika",
  lead: { emphasis: "どれだけお客が集まったかでアツさが変わります。", text: "オリカが店の前で呼び込みをします。" },
  note: [
    "一度上の色が出てから落ちることもあります。最後に残った色がそのまま結果です。",
    "※企画によって流れる動画は異なります。",
  ],
  secrets: [
    { description: "いつもと違う合図が出たら、ゴールはもう決まっている", name: ["先バレ演出！？"] },
    { description: "もうダメだと思った瞬間に流れが変わる", name: ["プチュン演出"] },
    { description: "最後に特別な一枚が出てきたら、そこがいちばん上", name: ["アイドルデビュー！？"] },
  ],
  tabLabel: "オリカ編",
  title: "オリカに呼び込ませろ！！",
};

/** タブの並びはこの順（デザインのタブの順） */
const series: readonly EffectSeries[] = [pokezou, iseki, battle, orika];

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
