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

// The API supplies decimal strings, including amounts larger than Number.MAX_SAFE_INTEGER.
export function purchaseRightDisplay(state?: GachaPresentationState) {
  const right = state?.purchase_right;
  if (!state || state.user_state !== "authenticated" || purchaseRightClosed(state) ||
      !right || !("remaining_count" in right)) return null;

  const remaining = right.remaining_count;
  if (!/^[0-9]+$/.test(remaining)) return null;
  if (/[1-9]/.test(remaining)) {
    const label = `あと ${BigInt(remaining).toLocaleString("ja-JP")}回`;
    return { kind: "remaining" as const, badge: label, message: `${label} 引けます` };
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
