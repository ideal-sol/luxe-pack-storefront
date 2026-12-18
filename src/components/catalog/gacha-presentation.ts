import type { GachaPresentationState, GachaSaleState } from "@/lib/platform";

export const gachaSaleStateLabels = {
  coming_soon: "販売開始前",
  ended: "販売終了",
  on_sale: "販売中",
  paused: "販売休止中",
  sold_out: "完売",
} as const satisfies Readonly<Record<GachaSaleState, string>>;

export const gachaPresentationReasonLabels = {
  audience_not_eligible: "このオリパの対象条件を満たしていません。",
  authentication_required: "抽選するにはログインが必要です。",
  daily_limit_reached: "本日の抽選上限に達しています。",
  member_rank_not_eligible: "このオリパの対象条件を満たしていません。",
  purchase_count_not_eligible: "このオリパの対象条件を満たしていません。",
  purchase_right_insufficient: "引ける回数が足りません。",
  purchase_amount_not_eligible: "このオリパの対象条件を満たしていません。",
  sale_ended: "このオリパの販売は終了しました。",
  sale_not_started: "このオリパはまだ販売開始前です。",
  sales_paused: "このオリパは現在販売を休止しています。",
  sold_out: "このオリパは完売しました。",
} as const satisfies Readonly<
  Record<NonNullable<GachaPresentationState["ineligible_reason"]>, string>
>;

export const gachaPresentationReasonButtonLabels = {
  audience_not_eligible: "対象外",
  authentication_required: "ログインが必要です",
  daily_limit_reached: "本日の上限に到達",
  member_rank_not_eligible: "対象外",
  purchase_count_not_eligible: "対象外",
  purchase_right_insufficient: "引ける回数が不足しています",
  purchase_amount_not_eligible: "対象外",
  sale_ended: "販売終了",
  sale_not_started: "販売開始前",
  sales_paused: "販売休止中",
  sold_out: "SOLD OUT",
} as const satisfies Readonly<
  Record<NonNullable<GachaPresentationState["ineligible_reason"]>, string>
>;

export function purchaseRightClosed(state: GachaPresentationState) {
  return state.sale_state === "ended" || state.sale_state === "sold_out" || state.purchase_right?.closed === true;
}

function canAnnounceDraws(state: GachaPresentationState, rights: bigint) {
  const { unlimited, remaining } = state.daily_limit;
  return state.eligible && state.cta.action === "draw" && state.cta.state === "enabled" &&
    state.allowed_draw_counts.length > 0 && (unlimited || remaining === null || rights <= remaining);
}

// The API supplies decimal strings, including amounts larger than Number.MAX_SAFE_INTEGER.
export function purchaseRightDisplay(state?: GachaPresentationState) {
  const right = state?.purchase_right;
  if (!state || state.user_state !== "authenticated" || purchaseRightClosed(state) ||
      !right || !("remaining_count" in right)) return null;

  const remaining = right.remaining_count;
  if (!/^[0-9]+$/.test(remaining)) return null;
  if (/[1-9]/.test(remaining)) {
    const rights = BigInt(remaining);
    const label = `あと ${rights.toLocaleString("ja-JP")}回`;
    return { kind: "remaining" as const, badge: label, message: canAnnounceDraws(state, rights) ? `${label} 引けます` : null };
  }

  const reason = state.ineligible_reason ?? state.cta.reason;
  if (state.sale_state !== "on_sale" || reason !== "purchase_right_insufficient" ||
      (state.cta.reason !== null && state.cta.reason !== reason) ||
      state.cta.action !== "draw" || state.cta.state !== "disabled") return null;
  if (right.amount_to_next === null && right.max_count != null) {
    return { kind: "cap" as const, badge: null, message: `上限の ${right.max_count.toLocaleString("ja-JP")}回 に達しました` };
  }
  if (typeof right.amount_to_next !== "string" || !/^[0-9]+$/.test(right.amount_to_next)) return null;
  const amount = BigInt(right.amount_to_next).toLocaleString("ja-JP");
  return { kind: "purchase" as const, badge: null, message: `あと ${amount}円のコイン購入で 1回 引けます` };
}

/**
 * 一覧のカードの「チャージ・今引ける・残り挑戦枠」の枠（2026-12-18）。
 * 抽選不可または日次残数が権利数より少ないときは、残数をそのまま保有権利として示す。
 * ログイン前は会員ごとの値が無いので、購入額0・今引ける0回・残り挑戦枠は上限のまま、として出す。
 * 販売終了・完売・チャージの受付を締めた後は出さない。
 */
export interface PurchaseRightPanel {
  /** null は上限に到達（次の1回が無い） */
  readonly charge: { readonly toNext: string; readonly progress: string; readonly unit: string; readonly ratio: number } | null;
  readonly countLabel: "今引ける" | "保有権利";
  readonly usable: string;
  /** null は上限なし（欄を出さない） */
  readonly slots: { readonly left: string; readonly max: string } | null;
}

const yen = (value: bigint) => value.toLocaleString("ja-JP");
const digits = (value: unknown): value is string => typeof value === "string" && /^[0-9]+$/.test(value);

export function purchaseRightPanel(state?: GachaPresentationState): PurchaseRightPanel | null {
  const right = state?.purchase_right;
  if (!state || !right || purchaseRightClosed(state)) return null;
  const unit = BigInt(right.unit_amount);
  const max = right.max_count == null ? null : BigInt(right.max_count);
  let counted = 0n, used = 0n, usable = 0n;
  let toNext: bigint | null = unit;
  if (state.user_state === "authenticated") {
    if (!("remaining_count" in right) || !digits(right.used_count) || !digits(right.remaining_count) ||
        !(right.amount_to_next === null || digits(right.amount_to_next))) return null;
    used = BigInt(right.used_count);
    usable = BigInt(right.remaining_count);
    toNext = right.amount_to_next === null ? null : BigInt(right.amount_to_next);
  } else if (state.user_state !== "unauthenticated") {
    return null;
  }
  let charge: PurchaseRightPanel["charge"] = null;
  if (toNext !== null) {
    // 返金で次の1回までの額が1回分を超えることがある。進み具合は0で止める。
    counted = unit > toNext ? unit - toNext : 0n;
    charge = { toNext: yen(toNext), progress: yen(counted), unit: yen(unit), ratio: unit > 0n ? Number((counted * 1000n) / unit) / 1000 : 0 };
  }
  const left = max === null ? null : (max > used ? max - used : 0n);
  return {
    charge,
    countLabel: usable > 0n && !canAnnounceDraws(state, usable) ? "保有権利" : "今引ける",
    usable: yen(usable),
    slots: max === null || left === null ? null : { left: yen(left), max: yen(max) },
  };
}
