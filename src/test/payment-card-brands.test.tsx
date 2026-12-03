import { fireEvent, render, screen, within } from "@testing-library/react";
import { CardBrandLogos, PaymentMethodSelector } from "@/components/payment/payment-method-selector";
import type { PaymentMethodOption } from "@/lib/platform/payment-ui-gateway";

const availableOptions: readonly PaymentMethodOption[] = [
  { method: "credit_card", label: "クレジットカード", flow: "stripe_payment_element", available: true, unavailable_reason: null, saved_cards_enabled: false },
  { method: "netridecash", label: "電子マネー（NetRideCash）", flow: "redirect", available: true, unavailable_reason: null, saved_cards_enabled: false },
  { method: "paidy", label: "あと払い（ペイディ）", flow: "paidy_checkout", available: true, unavailable_reason: null, saved_cards_enabled: false },
  { method: "virtual_account", label: "銀行振込", flow: "redirect", available: true, unavailable_reason: null, saved_cards_enabled: false },
];

it.each(["selected", "unselected", "unavailable"])("shows the same three card logos when %s", (state) => {
  const onMethodChange = vi.fn();
  const options = state === "unavailable"
    ? availableOptions.map((option) => option.method === "credit_card" ? { ...option, available: false } : option)
    : availableOptions;

  render(<PaymentMethodSelector
    cardBusy={false}
    cards={[]}
    cardsLoaded
    onDeleteCard={vi.fn()}
    onMethodChange={onMethodChange}
    onNewCard={vi.fn()}
    onRetryCards={vi.fn()}
    onSavedCardChange={vi.fn()}
    options={options}
    selectedCardId={null}
    selectedMethod={state === "selected" ? "credit_card" : "paidy"}
  ><p>Visa・Mastercard</p></PaymentMethodSelector>);

  const card = screen.getByRole("radio", { name: "クレジットカード" });
  expect(card).toHaveProperty("checked", state === "selected");
  expect(card).toHaveProperty("disabled", state === "unavailable");
  const row = card.closest("label")!;
  const logos = within(row).getByRole("img", { name: "ご利用いただけるカード：Visa、Mastercard、American Express" });
  expect([...logos.querySelectorAll("img")].map((image) => [image.getAttribute("src"), image.alt])).toEqual([
    ["/brand/payments/card-visa.png", ""],
    ["/brand/payments/card-mastercard.png", ""],
    ["/brand/payments/card-amex.png", ""],
  ]);
  expect(screen.queryByText("Visa・Mastercard")).not.toBeInTheDocument();
  for (const option of options.slice(1)) {
    const other = screen.getByRole("radio", { name: option.label });
    expect(other).toBeEnabled();
    expect(other.closest("label")).not.toContainElement(logos);
  }
  if (state === "unselected") {
    fireEvent.click(card);
    expect(onMethodChange).toHaveBeenCalledExactlyOnceWith("credit_card");
  }
});

it("derives logo order and accessible name from the display list and omits an empty list", () => {
  const view = render(<CardBrandLogos brands={["visa", "mastercard", "amex", "jcb"]} />);
  const logos = screen.getByRole("img", { name: "ご利用いただけるカード：Visa、Mastercard、American Express、JCB" });
  expect(logos.querySelectorAll("img")).toHaveLength(4);
  expect([...logos.querySelectorAll("img")].at(-1)).toHaveAttribute("src", "/brand/payments/card-jcb.png");
  view.rerender(<CardBrandLogos brands={[]} />);
  expect(view.container).toBeEmptyDOMElement();
});
