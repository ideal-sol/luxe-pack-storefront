import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { StripeCardElement } from "@/components/payment/stripe-card-element";

// Exercise the installed Stripe loader, CheckoutElementsProvider and PaymentElement.
// Only the remote Stripe.js object and iframe are substituted.
it("requires the displayed SDK total, matching JPY, element readiness, completion and canConfirm", async () => {
  const total = { minorUnitsAmount: 500, amount: "￥500" };
  const session = { total: { total }, currency: "jpy", minorUnitsAmountDivisor: 1, canConfirm: false };
  // The server sets return_url on every Session. Endive rejects a second URL before sending payment.
  const confirm = vi.fn(async (options: { returnUrl?: string }) => {
    if ("returnUrl" in options) throw new Error("Session already has a return URL");
    return { type: "success", session };
  });
  const element = { mount: vi.fn(), destroy: vi.fn(), on: vi.fn(), off: vi.fn(), update: vi.fn() };
  const createPaymentElement = vi.fn(() => element);
  const sdk = { on: vi.fn(), loadActions: async () => ({ type: "success", actions: { confirm, getSession: () => session } }), createPaymentElement };
  const init = vi.fn(() => sdk);
  const stripe = { elements: vi.fn(), createToken: vi.fn(), createPaymentMethod: vi.fn(), confirmCardPayment: vi.fn(), initCheckoutElementsSdk: init };
  vi.stubGlobal("Stripe", Object.assign(() => stripe, { version: "endive" }));
  const action = { publishableKey: ["pk", "test", "synthetic"].join("_"), clientSecret: ["cs", "test", "synthetic", "secret", "A".repeat(60) + "!Z"].join("_"),
    returnUrl: "https://shop.example.test/points/purchase/thanks?pid=sample", expiresAt: Date.now() + 2100000 };
  const complete = vi.fn(), preparing = vi.fn();
  try {
    render(<StripeCardElement action={action} amount={500} onConfirming={() => true} onComplete={complete} onUncertain={vi.fn()} onPreparationError={preparing} />);
    expect(screen.getByRole("status")).toHaveTextContent("準備");
    const button = await screen.findByRole("button", { name: "500円を支払う" });
    expect(init).toHaveBeenCalledWith({ clientSecret: action.clientSecret });
    expect(createPaymentElement).toHaveBeenCalledWith({ wallets: { applePay: "never", googlePay: "never", link: "never" } });
    expect(element.mount).toHaveBeenCalled();
    const event = (name: string, value?: unknown) => act(() => element.on.mock.calls.find(call => call[0] === name)![1](value));
    const change = (updates: Partial<typeof session>) => act(() => sdk.on.mock.calls.find(call => call[0] === "change")![1]({ ...session, ...updates }));
    expect(button).toBeDisabled();
    change({ canConfirm: true }); expect(button).toBeDisabled();
    event("ready"); expect(button).toBeDisabled();
    change({ canConfirm: false }); event("change", { complete: true }); expect(button).toBeDisabled();
    for (const mismatch of [{ currency: "usd" }, { minorUnitsAmountDivisor: 100 }, { total: { total: { minorUnitsAmount: 501, amount: "￥501" } } }]) {
      change({ canConfirm: true, ...mismatch });
      expect(screen.getByRole("alert")).toHaveAttribute("data-payment-stage", "amount_currency");
      expect(button).toBeDisabled(); fireEvent.click(button);
    }
    expect(confirm).not.toHaveBeenCalled();
    change({ canConfirm: true }); expect(button).toBeEnabled();
    event("loaderror", {}); expect(preparing).toHaveBeenCalledWith("element_load");
    expect(button).toBeDisabled();
    event("ready"); event("change", { complete: false }); expect(button).toBeDisabled();
    fireEvent.click(button); expect(confirm).not.toHaveBeenCalled();
    event("change", { complete: true });
    fireEvent.click(button); fireEvent.click(button);
    await waitFor(() => expect(complete).toHaveBeenCalledTimes(1));
    expect(confirm).toHaveBeenCalledExactlyOnceWith({ redirect: "if_required" });
    expect(init).toHaveBeenCalledTimes(1);
    expect(element.destroy).not.toHaveBeenCalled();
  } finally { cleanup(); vi.unstubAllGlobals(); }
});
