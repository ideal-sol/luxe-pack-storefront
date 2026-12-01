// Only opaque correlation. Never persist provider inputs or results.
export const PAYMENT_STATUS_CHECK_EVENT = "luxe-pack:payment-status-check";
export interface PaymentAttempt {
  productId: string;
  idempotencyKey: string;
  paymentId: string | null;
  stripe?: { method: "credit_card"; cancelKey: string; operation?: "confirm" | "cancel" };
}
const prefix = "luxe-pack:payment-attempt:v1:";
const opaque = (value: unknown): value is string => typeof value === "string" && value.length > 0 && value.length <= 128 && !/[\s/\\\0]/.test(value);
function storageKey(subject: string) {
  if (!opaque(subject)) throw new Error("Payment correlation unavailable");
  return `${prefix}${subject}`;
}
export function readPaymentAttempt(subject: string): PaymentAttempt | null {
  const value = window.sessionStorage.getItem(storageKey(subject));
  if (!value) return null;
  const attempt: unknown = JSON.parse(value);
  if (!attempt || typeof attempt !== "object" || Array.isArray(attempt)) throw new Error("Payment correlation unavailable");
  const a = attempt as Record<string, unknown>;
  const stripe = a.stripe;
  const keys = Object.keys(a).sort().join(",");
  if (keys !== "idempotencyKey,paymentId,productId" && keys !== "idempotencyKey,paymentId,productId,stripe" ||
      stripe !== undefined && (!stripe || typeof stripe !== "object" || Array.isArray(stripe) ||
        Object.keys(stripe).some(key => !["cancelKey", "method", "operation"].includes(key)) ||
        ("operation" in stripe && (a.paymentId === null || stripe.operation !== "confirm" && stripe.operation !== "cancel")) || !("method" in stripe) || stripe.method !== "credit_card" ||
        !("cancelKey" in stripe) || !opaque(stripe.cancelKey)) || !opaque(a.productId) || !opaque(a.idempotencyKey) ||
      a.paymentId !== null && !opaque(a.paymentId)) throw new Error("Payment correlation unavailable");
  return a as unknown as PaymentAttempt;
}
export function beginPaymentAttempt(subject: string, attempt: PaymentAttempt) {
  if (readPaymentAttempt(subject)) throw new Error("Payment already in progress");
  window.sessionStorage.setItem(storageKey(subject), JSON.stringify(attempt));
  if (readPaymentAttempt(subject)?.idempotencyKey !== attempt.idempotencyKey) throw new Error("Payment correlation unavailable");
}
export function identifyPaymentAttempt(subject: string, key: string, paymentId: string) {
  const attempt = readPaymentAttempt(subject);
  if (attempt?.idempotencyKey !== key || !opaque(paymentId)) throw new Error("Payment correlation unavailable");
  window.sessionStorage.setItem(storageKey(subject), JSON.stringify({ ...attempt, paymentId }));
}
export function markStripePaymentAttempt(subject: string, key: string, cancelKey: string) {
  const attempt = readPaymentAttempt(subject);
  if (!attempt || attempt.idempotencyKey !== key || !opaque(cancelKey)) throw new Error("Payment correlation unavailable");
  if (!attempt.stripe) window.sessionStorage.setItem(storageKey(subject), JSON.stringify({ ...attempt, stripe: { method: "credit_card", cancelKey } }));
  return readPaymentAttempt(subject)!;
}
// Persist before the provider call. A late callback can only change its own correlated attempt.
export function setStripeAttemptOperation(subject: string, expected: PaymentAttempt, operation: "confirm" | "cancel" | null) {
  const saved = readPaymentAttempt(subject);
  if (!expected.stripe || !expected.paymentId || !saved?.stripe || saved.paymentId !== expected.paymentId ||
      saved.productId !== expected.productId || saved.idempotencyKey !== expected.idempotencyKey ||
      saved.stripe.cancelKey !== expected.stripe.cancelKey || saved.stripe.operation !== expected.stripe.operation) {
    throw new Error("Payment correlation unavailable");
  }
  const stripe = { ...saved.stripe };
  if (operation) stripe.operation = operation;
  else delete stripe.operation;
  const next = { ...saved, stripe };
  const value = JSON.stringify(next);
  const key = storageKey(subject);
  window.sessionStorage.setItem(key, value);
  if (window.sessionStorage.getItem(key) !== value) throw new Error("Payment correlation unavailable");
  return next;
}

export function finishPaymentAttempt(subject: string, key: string) {
  if (readPaymentAttempt(subject)?.idempotencyKey === key) window.sessionStorage.removeItem(storageKey(subject));
}

// Display-only, latest failed inline Payment ID per member. Never a purchase lock
// or settlement authority; every result screen still requires an owned GET.
function failedDisplayKey(subject: string) { return `${storageKey(subject)}:failed-display`; }
export function rememberFailedInlinePayment(subject: string, paymentId: string) {
  if (!opaque(paymentId)) throw new Error("Payment correlation unavailable");
  window.sessionStorage.setItem(failedDisplayKey(subject), paymentId);
}
export function isFailedInlinePayment(subject: string, paymentId: string) {
  return opaque(paymentId) && window.sessionStorage.getItem(failedDisplayKey(subject)) === paymentId;
}
