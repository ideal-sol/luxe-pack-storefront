"use client";

import { CheckoutElementsProvider, PaymentElement, useCheckoutElements } from "@stripe/react-stripe-js/checkout";
import { loadStripe } from "@stripe/stripe-js/pure";
import { useEffect, useMemo, useRef, useState } from "react";
import type { validateStripeAction } from "./provider-payment-actions";

type Props = {
  action: ReturnType<typeof validateStripeAction>;
  amount: number;
  onConfirming: (value: boolean) => boolean;
  onComplete: () => Promise<void>;
  onUncertain: () => void;
  onPreparationError: (stage: "sdk_initialization" | "element_load" | "session_expired") => void;
};

function Form({ action, amount, onConfirming, onComplete, onUncertain, onPreparationError }: Props) {
  const result = useCheckoutElements();
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [complete, setComplete] = useState(false);
  const [declined, setDeclined] = useState(false);
  useEffect(() => {
    if (result.type === "error") onPreparationError("sdk_initialization");
  }, [result.type, onPreparationError]);

  if (result.type !== "success") return <p role="status">カード入力を準備しています。</p>;
  const { checkout } = result;
  const total = checkout.total.total;
  const yen = total.minorUnitsAmount;
  const matches = checkout.currency.toLowerCase() === "jpy" && checkout.minorUnitsAmountDivisor === 1 &&
    Number.isSafeInteger(yen) && yen > 0 && yen === amount;
  const eligible = matches && ready && complete && checkout.canConfirm;
  async function confirm() {
    if (!eligible || running.current || checkout.total.total.minorUnitsAmount !== yen ||
        checkout.currency.toLowerCase() !== "jpy" || checkout.minorUnitsAmountDivisor !== 1 || !checkout.canConfirm) return;
    if (Date.now() >= action.expiresAt) { onPreparationError("session_expired"); return; }
    if (!onConfirming(true)) return;
    running.current = true;
    setBusy(true);
    setDeclined(false);
    try {
      // Checkout uses the return_url already set on the owned Session, including after 3DS.
      const response = await checkout.confirm({ redirect: "if_required" });
      if (response.type === "success") { await onComplete(); return; }
      if (response.error.code !== "paymentFailed") { onUncertain(); return; }
      setDeclined(true);
      running.current = false;
      onConfirming(false);
      setBusy(false);
    } catch { onUncertain(); }
  }
  return <>
    <PaymentElement options={{ wallets: { applePay: "never", googlePay: "never", link: "never" } }}
      onReady={() => setReady(true)} onChange={event => setComplete(event.complete)}
      onLoadError={() => { setReady(false); onPreparationError("element_load"); }} />
    {!ready && <p role="status">カード入力を準備しています。</p>}
    {!matches && <p role="alert" className="payment-inline-error" data-payment-stage="amount_currency">
      決済金額または通貨が一致しないため、お支払いいただけません。
    </p>}
    {declined && <p role="alert" className="payment-inline-error" data-payment-stage="confirmation">カードを確認してください</p>}
    <button type="button" className="button button--dark payment-purchase-button" disabled={!eligible || busy} onClick={() => void confirm()}>
      {busy ? "処理中…" : matches ? `${yen.toLocaleString("ja-JP")}円を支払う` : `${total.amount}を支払う`}
    </button>
  </>;
}

export function StripeCardElement(props: Props) {
  const key = props.action.publishableKey;
  const stripe = useMemo(() => loadStripe(key, { locale: "ja" }), [key]);
  const options = useMemo(() => ({ clientSecret: props.action.clientSecret }), [props.action.clientSecret]);
  return <CheckoutElementsProvider stripe={stripe} options={options}><Form {...props} /></CheckoutElementsProvider>;
}
