import type { GachaSummary } from "@/lib/platform";

/**
 * オリパの一覧の並べ替え。ホームとオリパ一覧は、新着順（newest）を既定の並びとして使う（2026-12-08）。
 * Public API に並べ替えの指定がないため、取得済みの一覧をこの画面の中だけで並べ替える。
 * 販売・抽選・表示可否の判断には使わず、並び順だけを変える。
 */
export const gachaSortOptions = [
  { key: "recommended", label: "おすすめ順" },
  { key: "price-desc", label: "単価が高い順" },
  { key: "remaining-asc", label: "残りが少ない順" },
  { key: "newest", label: "新着順" },
  { key: "total-desc", label: "口数が多い順" },
] as const;

export type GachaSortKey = (typeof gachaSortOptions)[number]["key"];

/** おすすめ順を含め、並べ替えの母数をそろえるため Public API の上限100件まで取得する。 */
export const gachaSortFetchLimit = 100;

export function sortGachas(gachas: readonly GachaSummary[], key: GachaSortKey): readonly GachaSummary[] {
  if (key === "recommended") return gachas;
  const indexed = gachas.map((gacha, index) => ({ gacha, index }));
  const difference = (left: GachaSummary, right: GachaSummary) => {
    switch (key) {
      case "price-desc":
        return right.price_points - left.price_points;
      case "remaining-asc":
        return left.remaining_count - right.remaining_count;
      case "newest":
        return right.publish_start_at.localeCompare(left.publish_start_at);
      case "total-desc":
        return right.total_count - left.total_count;
    }
  };
  // 同じ値のときは元の（おすすめ）順を保つ
  return indexed
    .sort((left, right) => difference(left.gacha, right.gacha) || left.index - right.index)
    .map(({ gacha }) => gacha);
}

/** Platform が返した販売の状態が「完売」または「販売終了」のとき true。表示の並びと出し分けにだけ使う。 */
export function isSaleEnded(gacha: GachaSummary): boolean {
  const state = gacha.presentation?.sale_state;
  return state === "sold_out" || state === "ended";
}

/**
 * 販売を終えたオリパを、一覧の最下部へ分ける（2026-12-11 先方のご要望）。
 * 販売中などのオリパは、受け取った順のまま。販売を終えたオリパは、公開終了日の新しい順。
 * 公開終了日が無いもの（終了日を決めずに完売したもの）は、その後ろに元の順で並べる。
 */
export function splitEndedGachas(gachas: readonly GachaSummary[]): {
  readonly active: readonly GachaSummary[];
  readonly ended: readonly GachaSummary[];
} {
  const active = gachas.filter((gacha) => !isSaleEnded(gacha));
  const ended = gachas
    .map((gacha, index) => ({ gacha, index }))
    .filter(({ gacha }) => isSaleEnded(gacha))
    .sort((left, right) => {
      const l = left.gacha.publish_end_at;
      const r = right.gacha.publish_end_at;
      if (l && r) return r.localeCompare(l) || left.index - right.index;
      if (l) return -1;
      if (r) return 1;
      return left.index - right.index;
    })
    .map(({ gacha }) => gacha);
  return { active, ended };
}
