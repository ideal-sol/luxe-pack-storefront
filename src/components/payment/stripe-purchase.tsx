"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { pointPurchaseDetailRoute } from "@/lib/routes/navigation";
import { ApiProblemError } from "@oripa/storefront-client";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { createPaymentIdempotencyKey } from "@/lib/platform";
import { prepareStripeLeave, STRIPE_OFFER_REFRESH } from "@/lib/platform/stripe-checkout-leave";
import { StripeCheckoutError, type StripeCheckoutStage } from "@/lib/platform/payment-problem";
import { PAYMENT_UI_PENDING, type PaymentUiGateway, type UiPayment } from "@/lib/platform/payment-ui-gateway";
import { beginPaymentAttempt, finishPaymentAttempt, identifyPaymentAttempt, markStripePaymentAttempt, readPaymentAttempt, setStripeAttemptOperation, type PaymentAttempt } from "./payment-attempt";
import { isStripePayment, paymentThanksRoute, validateStripeAction } from "./provider-payment-actions";
import { usePaymentClient } from "./payment-client-provider";
import { boundedProviderOperation } from "./provider-document";

const StripeCardElement = dynamic(() => import("./stripe-card-element").then(module => module.StripeCardElement), { ssr: false });
type Action = ReturnType<typeof validateStripeAction>;
type View = { kind: "input"; action: Action; amount: number } | { kind: "loading" | "preparation" | "pending" | "unknown" | "uncertain" | "cancelUnknown" | "cancelRejected" | "confirmUnknown"; stage?: StripeCheckoutStage; requestId?: string };
export type StripeEntry = {
  start: () => void;
  recover: (payment: UiPayment, attempt: PaymentAttempt) => void;
};
const rateLimited = "短時間に決済の開始が続いたため、カードでのお支払いを一時的にご利用いただけません。時間をおいてお試しいただくか、ほかのお支払い方法をご利用ください";
const refreshOffers = () => window.dispatchEvent(new Event(STRIPE_OFFER_REFRESH));
const terminal = (status: string) => ["succeeded", "failed", "canceled", "expired"].includes(status);

function checkoutAction(payment: UiPayment) {
  return payment.status === "requires_action" && payment.next_action ? validateStripeAction(payment) : null;
}

function paymentExpired(payment: UiPayment) {
  return payment.provider_sync === true && !!payment.expires_at && Date.parse(payment.expires_at) <= Date.now();
}

export function StripePurchase({ subject, productId, children, onScreen }: {
  subject: string | null; productId: string; children: (entry: StripeEntry) => ReactNode;
  onScreen?: (id: string | null) => void;
}) {
  const { uiGateway } = usePaymentClient();
  const [active, setActive] = useState<PaymentAttempt | null>();
  const [error, setError] = useState("");
  useEffect(() => {
    let alive = true;
    void Promise.resolve().then(() => {
      if (!alive || !subject) return;
      try {
        const attempt = readPaymentAttempt(subject);
        setActive(attempt?.stripe ? attempt : null);
      } catch { setError(PAYMENT_UI_PENDING); }
    });
    return () => { alive = false; };
  }, [subject, productId]);
  const recover = useCallback((payment: UiPayment, attempt: PaymentAttempt) => {
    if (!subject || !isStripePayment(payment) || attempt.productId !== productId || payment.id !== attempt.paymentId) return;
    try { setActive(markStripePaymentAttempt(subject, attempt.idempotencyKey, createPaymentIdempotencyKey())); }
    catch { setError(PAYMENT_UI_PENDING); }
  }, [subject, productId]);
  const done = useCallback((message = "") => { setActive(null); setError(message); refreshOffers(); }, []);
  function start() {
    if (!subject || !uiGateway) return;
    try {
      const attempt: PaymentAttempt = { productId, paymentId: null, idempotencyKey: createPaymentIdempotencyKey(),
        stripe: { method: "credit_card", cancelKey: createPaymentIdempotencyKey() } };
      beginPaymentAttempt(subject, attempt);
      setError("");
      setActive(attempt);
    } catch { setError(PAYMENT_UI_PENDING); }
  }
  if (subject && active === undefined) return <p role="status">{error || "決済状態を確認しています。"}</p>;
  if (active && subject) {
    if (!uiGateway) return <p role="status">{PAYMENT_UI_PENDING}</p>;
    return <StripeAttempt key={active.idempotencyKey} initial={active} otherProduct={active.productId !== productId}
      subject={subject} gateway={uiGateway} done={done} onScreen={onScreen} />;
  }
  return <>{error && <p role="alert">{error}</p>}{children({ start, recover })}</>;
}

function StripeAttempt({ initial, otherProduct, subject, gateway, done, onScreen }: {
  initial: PaymentAttempt; otherProduct: boolean; subject: string; gateway: PaymentUiGateway; done: (error?: string) => void;
  onScreen: ((id: string | null) => void) | undefined;
}) {
  const [view, setView] = useState<View>({ kind: initial.stripe?.operation === "confirm" ? "confirmUnknown" : "loading" });
  const [busy, setBusy] = useState(false);
  const [cancellationUnconfirmed, setCancellationUnconfirmed] = useState(false);
  const attempt = useRef(initial);
  useEffect(() => {
    if ((!otherProduct && view.kind === "input") || view.kind === "confirmUnknown") {
      onScreen?.(attempt.current.paymentId);
      return () => onScreen?.(null);
    }
  }, [onScreen, otherProduct, view.kind]);
  const sequence = useRef(0);
  const mounted = useRef(false);
  const confirmation = useRef<"idle" | "pending" | "restored">("idle");
  const dispatched = useRef(false);
  const leave = useRef<(() => void) | null>(null);
  const manual = useRef(false);
  const cancelRequested = useRef(initial.stripe?.operation === "cancel");
  const checkingConfirmation = useRef(false);
  const nextCheck = useRef(0);
  const [cooling, setCooling] = useState(false);
  useEffect(() => {
    if (!cooling) return;
    const timer = window.setTimeout(() => setCooling(false), Math.max(0, nextCheck.current - Date.now()));
    return () => window.clearTimeout(timer);
  }, [cooling]);
  const lifecycle = useRef(0);
  const invalidateReads = useCallback(() => { ++sequence.current; }, []);
  const navigate = (id: string) => window.location.replace(paymentThanksRoute(id));
  const sendLeave = useCallback(() => {
    if (!leave.current || dispatched.current || attempt.current.stripe?.operation === "confirm" || confirmation.current !== "idle" || manual.current) return;
    try {
      const saved = readPaymentAttempt(subject);
      if (saved?.paymentId === attempt.current.paymentId && saved?.stripe?.operation === "confirm") return;
    } catch { return; }
    dispatched.current = true;
    leave.current();
  }, [subject]);
  const observe = useCallback(async (requested: "recover" | "check" | "cancel", known?: UiPayment) => {
    const intent = cancelRequested.current && requested === "recover" ? "check"
      : !cancelRequested.current && requested === "check" ? "recover" : requested;
    const unresolved = attempt.current.stripe?.operation === "confirm" && confirmation.current === "idle";
    if (unresolved) {
      if (checkingConfirmation.current || Date.now() < nextCheck.current) return;
      checkingConfirmation.current = true;
      nextCheck.current = Date.now() + 5000;
      setCooling(true);
      setView({ kind: "confirmUnknown", stage: "confirmation" });
    }
    let stage: StripeCheckoutStage = "platform_response";
    const serial = ++sequence.current;
    const current = () => mounted.current && serial === sequence.current;
    const a = attempt.current;
    const id = a.paymentId;
    const owned = (p: UiPayment) => p.method === "credit_card" && p.point_product_id === a.productId &&
      p.amount?.currency === "JPY" && (!attempt.current.paymentId || p.id === attempt.current.paymentId);
    let verifiedStripe = false;
    const settled = (payment: UiPayment, synchronized = false) => {
      if (!owned(payment)) throw new Error();
      if (terminal(payment.status)) {
        leave.current = null;
        const wasConfirming = confirmation.current !== "idle" || a.stripe?.operation === "confirm";
        confirmation.current = "idle";
        const saved = readPaymentAttempt(subject);
        const matches = saved?.paymentId === payment.id && saved.productId === a.productId && saved.idempotencyKey === a.idempotencyKey;
        if (!otherProduct && payment.status === "succeeded" && (intent !== "recover" || synchronized || wasConfirming)) {
          if (wasConfirming && matches) { finishPaymentAttempt(subject, a.idempotencyKey); refreshOffers(); }
          navigate(payment.id);
        }
        else { if (matches) finishPaymentAttempt(subject, a.idempotencyKey); done(); }
        return true;
      }
      if (otherProduct) { leave.current = null; setView({ kind: unresolved ? "confirmUnknown" : "unknown" }); return true; }
      if (payment.status === "processing" && (isStripePayment(payment) || a.stripe?.operation === "confirm")) {
        leave.current = null; confirmation.current = "idle"; navigate(payment.id); return true;
      }
      if (unresolved || confirmation.current !== "idle") return false;
      if (!isStripePayment(payment)) { leave.current = null; setView({ kind: "uncertain", stage: "platform_response" }); return true; }
      verifiedStripe = true;
      if (payment.cancellation_pending) {
        cancelRequested.current = true;
        leave.current = null;
        if (attempt.current.stripe?.operation !== "cancel") attempt.current = setStripeAttemptOperation(subject, attempt.current, "cancel");
        setView({ kind: "pending" });
        return true;
      }
      return false;
    };
    if (!unresolved && intent === "recover" && confirmation.current === "idle") setView({ kind: "loading" });
    try {
      let payment: UiPayment;
      if (known) payment = known;
      else if (!id) {
        if (otherProduct) { setView({ kind: "uncertain" }); return; }
        const { data } = await gateway.startPayment({ point_product_id: a.productId, payment_method: a.stripe!.method }, { idempotency_key: a.idempotencyKey });
        if (!current()) return;
        if (!owned(data)) throw new Error();
        identifyPaymentAttempt(subject, a.idempotencyKey, data.id);
        attempt.current = { ...a, paymentId: data.id };
        payment = data;
      } else payment = (await gateway.getPayment(id)).data;
      if (!current()) return;
      if (settled(payment)) return;
      if (confirmation.current !== "idle") return;
      if (unresolved) {
        stage = "platform_sync";
        payment = (await gateway.syncStripePayment(payment.id, { timeout_ms: 5000 })).data;
        if (!current() || settled(payment, true)) return;
        // A HTTP 200 can contain cached Platform state after a skipped or failed provider lookup.
        setView({ kind: "confirmUnknown", stage });
        return;
      }
      if (manual.current && requested === "recover") { setView({ kind: "unknown" }); return; }
      if (cancelRequested.current) {
        setView({ kind: "cancelUnknown" });
        return;
      }
      if (payment.status === "created" && payment.next_action == null && intent === "recover") {
        payment = (await gateway.resumeStripeCheckout(payment.id, { idempotency_key: a.idempotencyKey })).data;
        if (!current()) return;
        if (settled(payment)) return;
      }
      let action = checkoutAction(payment);
      if (payment.status === "requires_action" && (paymentExpired(payment) || (action && action.expiresAt <= Date.now()))) {
        stage = "platform_sync";
        payment = (await gateway.syncStripePayment(payment.id, { timeout_ms: 5000 })).data;
        if (!current() || settled(payment, true)) return;
        action = checkoutAction(payment);
      }
      if (!action || action.expiresAt <= Date.now() || paymentExpired(payment)) {
        leave.current = null;
        setView({ kind: intent === "recover" ? "preparation" : "unknown", stage: paymentExpired(payment) || action ? "session_expired" : "platform_response" }); return;
      }
      const prepared = await prepareStripeLeave(payment.id, a.stripe!.cancelKey);
      if (!current()) return;
      leave.current = prepared;
      dispatched.current = false;
      setCancellationUnconfirmed(false);
      setView({ kind: "input", action, amount: payment.amount.amount });
    } catch (problem) {
      if (!current()) return;
      if (confirmation.current === "restored") return;
      if (!attempt.current.paymentId && problem instanceof ApiProblemError &&
          ["PAYMENT_START_RATE_LIMITED", "PAYMENT_AMOUNT_TOO_SMALL"].includes(problem.code)) {
        finishPaymentAttempt(subject, a.idempotencyKey);
        done(problem.code === "PAYMENT_START_RATE_LIMITED" ? rateLimited : "決済を準備できませんでした");
      } else {
        if (confirmation.current !== "idle") return;
        leave.current = null;
        const requestId = problem instanceof ApiProblemError && /^[0-9a-f-]{36}$/i.test(problem.request_id) ? problem.request_id : undefined;
        setView({ kind: unresolved ? "confirmUnknown" : !attempt.current.paymentId ? "uncertain" :
          intent === "recover" && verifiedStripe ? "preparation" : "unknown",
          stage: problem instanceof StripeCheckoutError ? problem.stage : stage, ...(requestId ? { requestId } : {}) });
      }
    } finally { if (unresolved) checkingConfirmation.current = false; }
  }, [done, gateway, otherProduct, subject]);

  useEffect(() => {
    const generation = ++lifecycle.current;
    const isGeneration = () => lifecycle.current === generation;
    mounted.current = true;
    void Promise.resolve().then(() => { if (mounted.current && lifecycle.current === generation) void observe("recover"); });
    const hide = () => { sendLeave(); };
    const show = (event: PageTransitionEvent) => {
      if (event.persisted) {
        if (confirmation.current === "pending") confirmation.current = "restored";
        if (manual.current) return; // The in-flight cancellation already checks its outcome.
        if (confirmation.current === "idle") setBusy(false);
        void observe("recover");
      }
    };
    window.addEventListener("pagehide", hide);
    window.addEventListener("pageshow", show);
    return () => {
      mounted.current = false;
      invalidateReads();
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("pageshow", show);
      queueMicrotask(() => { if (!mounted.current && isGeneration()) sendLeave(); });
    };
  }, [invalidateReads, observe, sendLeave]);

  useEffect(() => {
    if (!["unknown", "pending"].includes(view.kind)) return;
    const timer = window.setTimeout(() => void observe("check"), 5000);
    return () => window.clearTimeout(timer);
  }, [observe, view]);

  async function cancel() {
    const a = attempt.current;
    if (!a.paymentId || manual.current || confirmation.current !== "idle" || a.stripe?.operation === "confirm") return;
    try { attempt.current = setStripeAttemptOperation(subject, a, "cancel"); }
    catch { leave.current = null; setView({ kind: "uncertain" }); return; }
    manual.current = true;
    cancelRequested.current = true;
    dispatched.current = true;
    leave.current = null;
    const serial = ++sequence.current;
    const current = () => mounted.current && serial === sequence.current;
    setBusy(true);
    setView({ kind: "loading" });
    const controller = new AbortController();
    try {
      const { data } = await boundedProviderOperation(gateway.cancelStripeCheckout(a.paymentId, "user", {
        idempotency_key: a.stripe!.cancelKey, timeout_ms: 5000, signal: controller.signal,
      }), controller.signal, 5000);
      if (current()) {
        if (terminal(data.status)) void observe("cancel", data);
        else { setCancellationUnconfirmed(true); setView({ kind: "unknown" }); void observe("check"); }
      }
    } catch (error) {
      if (current() && error instanceof ApiProblemError && error.status === 409 && error.code === "PAYMENT_NOT_CANCELLABLE") {
        setCancellationUnconfirmed(false); setView({ kind: "cancelRejected" }); return;
      }
      if (current()) { setCancellationUnconfirmed(true); setView({ kind: "unknown" }); void observe("check"); }
    }
    finally { controller.abort(); manual.current = false; if (mounted.current) setBusy(false); refreshOffers(); }
  }
  function isConfirming() { return confirmation.current !== "idle"; }
  async function complete() {
    const id = attempt.current.paymentId;
    if (!id || !mounted.current || !isConfirming()) return;
    const controller = new AbortController();
    try {
      const { data } = await boundedProviderOperation(gateway.syncStripePayment(id, { timeout_ms: 5000, signal: controller.signal }), controller.signal, 5000);
      if (mounted.current && confirmation.current === "restored" && terminal(data.status)) {
        await observe("check", data);
      }
    } catch { console.warn("Stripe checkout: platform_sync"); }
    finally {
      controller.abort();
      if (mounted.current && isConfirming()) {
        invalidateReads();
        leave.current = null;
        confirmation.current = "idle";
        navigate(id);
      }
    }
  }

  const preparationError = useCallback((stage: "sdk_initialization" | "element_load" | "session_expired") => {
    if (mounted.current && confirmation.current === "idle") setView({ kind: "preparation", stage });
  }, []);
  if (otherProduct) return <section aria-label="決済状態">
    <p role="status">別の商品の決済状態を確認しています。</p>
    <Link className="button button--ghost" href={pointPurchaseDetailRoute(initial.productId)}>元の商品の決済に戻る</Link>
    {initial.paymentId && <button disabled={cooling} className="button button--dark" type="button" onClick={() => void observe("check")}>状態を確認する</button>}
  </section>;

  const messages = {
    loading: "決済状態を確認しています。", preparation: "決済を準備できませんでした",
    confirmUnknown: "決済結果を確認できませんでした。", pending: "取消の結果を確認中です。", unknown: "状態を確認できませんでした。",
    cancelUnknown: "取消の結果を確認中です。", cancelRejected: "この決済は取り消せません", uncertain: PAYMENT_UI_PENDING,
  };
  return <section className="point-purchase-detail" aria-label="クレジットカード決済">
    {cancellationUnconfirmed && <p>取消の結果を確認できませんでした。反映まで数分かかることがあります。</p>}
    {view.kind === "input" ? <StripeCardElement key={view.action.clientSecret} action={view.action} amount={view.amount}
      onConfirming={value => {
        if (!mounted.current || (value ? isConfirming() || !!attempt.current.stripe?.operation || manual.current : !isConfirming())) return false;
        try {
          attempt.current = setStripeAttemptOperation(subject, attempt.current, value ? "confirm" : null);
        } catch {
          leave.current = null;
          confirmation.current = "idle";
          setBusy(false);
          setView({ kind: value ? "preparation" : "confirmUnknown", stage: "confirmation" });
          return false;
        }
        if (value) invalidateReads();
        const restored = confirmation.current === "restored";
        confirmation.current = value ? "pending" : "idle";
        setBusy(value);
        if (!value && restored) void observe("recover");
        return true;
      }} onComplete={complete} onPreparationError={preparationError} onUncertain={() => {
        if (!mounted.current || !isConfirming()) return;
        confirmation.current = "idle";
        leave.current = null;
        setBusy(false);
        setView({ kind: "confirmUnknown", stage: "confirmation" });
        void observe("recover");
      }} />
      : <div className={view.kind === "preparation" ? "payment-inline-error" : "payment-submission-locked"}
        role="status" data-payment-stage={view.stage} data-request-id={view.requestId}>
          <p>{messages[view.kind]}</p>
          {view.kind === "preparation" && <p>決済状況をご確認いただくか、お支払いを取り消してください。</p>}
        </div>}
    {["pending", "unknown", "uncertain", "preparation", "confirmUnknown", "cancelUnknown", "cancelRejected"].includes(view.kind) &&
      <button className="button button--dark payment-purchase-button" type="button" disabled={busy || cooling} onClick={() => void observe("check")}>状態を確認する</button>}
    {["input", "preparation", "pending", "cancelUnknown"].includes(view.kind) && <button className="button button--ghost" type="button" disabled={busy} onClick={() => void cancel()}>
      {view.kind === "pending" || view.kind === "cancelUnknown" ? "もう一度取り消す" : "支払いをやめる"}
    </button>}
    {view.kind === "input" && <button className="button button--ghost" type="button" disabled={busy} onClick={() => {
      try {
        if (readPaymentAttempt(subject)?.paymentId === attempt.current.paymentId) {
          attempt.current = setStripeAttemptOperation(subject, attempt.current, "cancel");
        }
      } catch { setView({ kind: "uncertain" }); return; }
      cancelRequested.current = true; sendLeave(); setView({ kind: "unknown" }); void observe("check");
    }}>別の支払い方法を選ぶ</button>}
  </section>;
}
