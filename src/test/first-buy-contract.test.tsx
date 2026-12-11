import { act, cleanup, fireEvent, render, renderHook, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PUBLIC_POINT_PRODUCT_FIXTURES } from "@oripa/storefront-testkit/fixtures";
import type { PointProduct, PointProductCollection } from "@/lib/platform";
import { firstBuyRemainingMilliseconds, presentFirstBuyDeal, presentFirstBuyOffer } from "@/lib/presentation/first-buy-offer";
import { FirstBuyBar, FirstBuyCoinCard, FirstBuyHero, GuestHeroCard } from "@/components/points/first-buy-offer";
import { HomeFirstBuy } from "@/components/points/first-buy-home";
import { ConnectedFirstBuyHome } from "@/components/points/first-buy-connected";
import { PointPurchasePage } from "@/components/points/point-purchase-page";
import { useFirstBuyCountdown, useFirstBuyOffer } from "@/components/points/use-first-buy-offer";

const connected = vi.hoisted(() => ({
  client: { listPointProducts: vi.fn() },
  state: { status: "authenticated", session: { user: { id: "synthetic-user" } } },
  smsAccess: "verified",
}));
vi.mock("@/components/auth/session-provider", () => ({ useSession: () => ({ state: connected.state, smsAccess: connected.smsAccess }) }));
vi.mock("@/components/points/point-client-provider", () => ({ usePointClient: () => ({ client: connected.client, wallet: { status: "loading" } }) }));

vi.mock("next/link", () => ({ default: ({ href, children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a href={href} {...props}>{children}</a> }));
afterEach(() => {
  cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); connected.client.listPointProducts.mockReset();
  connected.state = { status: "authenticated", session: { user: { id: "synthetic-user" } } };
  connected.smsAccess = "verified";
});

function product(id: string, price: number, total: number): PointProduct {
  return {
    ...PUBLIC_POINT_PRODUCT_FIXTURES.authenticated_eligible.data[1],
    id, price: { amount: price, currency: "JPY" },
    grant: { paid_points: price, bonus_points: total - price, total_points: total },
  };
}

function collection(): PointProductCollection {
  return {
    data: [product("cheapest", 50, 100), product("biggest-off", 100, 1000), product("equal-price", 50, 200)],
    first_user_offer: { state: "active", expires_at: "2026-10-06T00:00:00Z", as_of: "2026-10-05T23:59:58Z" },
  };
}

describe("first-user canonical product presentation", () => {
  it("withholds countdown before SMS and refetches the Backend offer after verification", async () => {
    connected.smsAccess = "unverified";
    connected.client.listPointProducts.mockResolvedValue({ data: {
      ...collection(), first_user_offer: { state: "unavailable", expires_at: null, as_of: "2026-10-12T00:00:00Z" },
    } });
    const hook = renderHook(() => useFirstBuyOffer());
    await act(async () => {});
    expect(hook.result.current).toBeNull();
    const before = connected.client.listPointProducts.mock.calls.length;
    connected.client.listPointProducts.mockResolvedValue({ data: collection() });
    connected.smsAccess = "verified";
    hook.rerender();
    await act(async () => {});
    expect(connected.client.listPointProducts).toHaveBeenCalledTimes(before + 1);
    expect(hook.result.current?.state).toBe("active");
  });
  it("initially selects the limited first-user tab, products and countdown strip for active Backend state", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "performance"] });
    connected.client.listPointProducts.mockResolvedValue({ data: collection() });
    await act(async () => { render(<PointPurchasePage />); });
    expect(await screen.findByRole("tab", { name: "初回課金の方はこちら（24時間限定）" })).toHaveAttribute("aria-selected", "true");
    const panel = screen.getByRole("tabpanel");
    expect(within(panel).getAllByRole("article")).toHaveLength(3);
    expect(panel.querySelector(".fb-strip")).toBeInTheDocument();
    expect(within(panel).getByRole("timer")).toHaveAccessibleName("この値段で買えるのは残り 00時間00分02秒まで");
  });

  it.each(["active", "expired"] as const)("retains a manual all-users selection after countdown refetch returns %s", async state => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "performance"] });
    const data = collection();
    connected.client.listPointProducts.mockResolvedValueOnce({ data }).mockResolvedValueOnce({
      data: { ...data, first_user_offer: { ...data.first_user_offer, state, as_of: "2026-10-06T00:00:00Z" } },
    });
    render(<PointPurchasePage />);
    await act(async () => {});
    expect(screen.getByRole("tab", { name: "初回課金の方はこちら（24時間限定）" })).toHaveAttribute("aria-selected", "true");
    fireEvent.click(screen.getByRole("tab", { name: "すべてのお客様" }));
    await act(async () => vi.advanceTimersByTime(2000));
    expect(connected.client.listPointProducts).toHaveBeenCalledTimes(2);
    expect(screen.getByRole("tab", { name: "すべてのお客様" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: state === "active" ? "初回課金の方はこちら（24時間限定）" : "初回課金の方はこちら" })).toHaveAttribute("aria-selected", "false");
    expect(document.querySelector(".fb-strip")).not.toBeInTheDocument();
  });

  it.each(["expired", "unavailable", "unauthenticated"] as const)("initially selects all users with the ordinary label for %s", async state => {
    if (state === "unauthenticated") connected.state.status = "unauthenticated";
    const data = collection();
    data.first_user_offer.state = state;
    connected.client.listPointProducts.mockResolvedValue({ data });
    render(<PointPurchasePage />);
    await act(async () => {});
    expect(connected.client.listPointProducts).toHaveBeenCalledOnce();
    expect(screen.getByRole("tab", { name: "すべてのお客様" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "初回課金の方はこちら" })).toHaveAttribute("aria-selected", "false");
    expect(document.querySelector(".fb-strip")).not.toBeInTheDocument();
  });

  it("initializes again for a different Session identity", async () => {
    connected.client.listPointProducts.mockResolvedValue({ data: collection() });
    const view = render(<PointPurchasePage />);
    await screen.findByRole("tab", { name: "初回課金の方はこちら（24時間限定）" });
    fireEvent.click(screen.getByRole("tab", { name: "すべてのお客様" }));
    connected.state = { status: "authenticated", session: { user: { id: "another-synthetic-user" } } };
    view.rerender(<PointPurchasePage />);
    expect(await screen.findByRole("tab", { name: "初回課金の方はこちら（24時間限定）" })).toHaveAttribute("aria-selected", "true");
    expect(connected.client.listPointProducts).toHaveBeenCalledTimes(2);
  });

  it.each([false, true])("automatically opens the normal TOP popup on every visit with partial consumption=%s", async consumed => {
    const data = collection();
    if (consumed) data.data[0] = { ...data.data[0]!, eligible: false, cta: { state: "disabled", action: "purchase", reason: "first_purchase_required" } };
    connected.client.listPointProducts.mockResolvedValue({ data });
    const view = render(<ConnectedFirstBuyHome />);
    const popup = await screen.findByRole("dialog");
    const route = consumed ? "/points/purchase/equal-price" : "/points/purchase/cheapest";
    expect(within(popup).getByRole("link")).toHaveAttribute("href", route);
    expect(screen.getAllByRole("link").filter(link => link.getAttribute("href") === route)).toHaveLength(2);
    fireEvent.click(within(popup).getByRole("button", { name: "閉じる" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    view.unmount();
    render(<ConnectedFirstBuyHome />);
    expect(within(await screen.findByRole("dialog")).getByRole("link")).toHaveAttribute("href", route);
  });

  it("derives regular price, saving and integer-floor rate", () => {
    expect(presentFirstBuyDeal(product("fraction", 100, 333))).toMatchObject({
      referencePrice: 333, saving: 233, ratePercent: 69,
    });
  });

  it("keeps the cheapest eligible lead separate from maximum OFF and preserves equal-price order", () => {
    const offer = presentFirstBuyOffer(collection())!;
    expect(offer.leadDeal.product.id).toBe("cheapest");
    expect(offer.leadDeal.ratePercent).toBe(50);
    expect(offer.maxRatePercent).toBe(90);
    render(<><FirstBuyHero offer={offer} /><FirstBuyBar offer={offer} /></>);
    expect(screen.getByRole("link", { name: "50円で100コインを受け取る" })).toHaveAttribute("href", "/points/purchase/cheapest");
    expect(screen.getByText("最大90%OFF")).toBeInTheDocument();
    expect(document.body.textContent).not.toContain(["期限を過ぎると", "通常価格に戻ります"].join(""));
  });

  it("never selects consumed or unavailable products for the lead", () => {
    const data = collection();
    data.data[0] = { ...data.data[0]!, eligible: false, ineligible_reason: "first_purchase_required", cta: { state: "disabled", action: "purchase", reason: "first_purchase_required" } };
    expect(presentFirstBuyOffer(data)?.leadDeal.product.id).toBe("equal-price");
  });

  it("retains displayed maximum OFF independently of a consumed product's eligibility", () => {
    const data = collection();
    data.data[1] = { ...data.data[1]!, eligible: false, cta: { state: "disabled", action: "purchase", reason: "first_purchase_required" } };
    const offer = presentFirstBuyOffer(data)!;
    expect(offer.leadDeal.product.id).toBe("cheapest");
    expect(offer.deals.map(deal => deal.product.id)).toEqual(["cheapest", "equal-price"]);
    expect(offer.maxRatePercent).toBe(90);
  });

  it("hides promotion when every first-user product is consumed or unavailable", () => {
    const data = collection();
    data.data = data.data.map(product => ({ ...product, eligible: false }));
    expect(presentFirstBuyOffer(data)).toBeNull();
    data.data = collection().data.map(product => ({ ...product, sale_state: "ended" }));
    expect(presentFirstBuyOffer(data)).toBeNull();
  });

  it("uses the same canonical lead in Hero and Popup and states the shared purchase limit on all offer surfaces", () => {
    const offer = presentFirstBuyOffer(collection())!;
    render(<><HomeFirstBuy offer={offer} showPopup /><GuestHeroCard lead={offer.leadDeal} /><FirstBuyCoinCard deal={offer.leadDeal} /></>);
    const popup = screen.getByRole("dialog");
    expect(within(popup).getByRole("link", { name: "50円で100コインを受け取る" })).toHaveAttribute("href", "/points/purchase/cheapest");
    expect(popup).toHaveTextContent("初回メール認証完了から24時間");
    expect(popup).toHaveTextContent("お一人さま1回・どれか1つかぎり／表示はすべて税込／期限後は購入できません");
    expect(screen.getByText("初回メール認証完了から24時間／お一人さま1回・どれか1つかぎり／表示はすべて税込")).toBeInTheDocument();
    expect(screen.getByText("お一人さま1回・どれか1つかぎり／税込")).toBeInTheDocument();
    expect(document.body.textContent).not.toContain("各商品お一人さま1回かぎり");
    expect(popup).toHaveTextContent("50%OFF");
    expect(popup).not.toHaveTextContent("90%OFF");
    expect(popup).toHaveTextContent("通常 100円 → 50円");
    expect(document.body.textContent).not.toContain("会員登録から24時間");
  });

  it.each(["expired", "unavailable"] as const)("hides the offer and clock for Backend %s", state => {
    const data = collection();
    data.first_user_offer.state = state;
    expect(presentFirstBuyOffer(data)).toBeNull();
    expect(firstBuyRemainingMilliseconds(data)).toBe(0);
  });

  it("uses the Backend anonymous state for registration without a timer", () => {
    const offer = presentFirstBuyOffer(PUBLIC_POINT_PRODUCT_FIXTURES.anonymous)!;
    render(<FirstBuyHero offer={offer} />);
    expect(screen.queryByRole("timer")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "無料で会員登録する" })).toHaveAttribute("href", "/register");
  });

  it("counts monotonic elapsed time from expires_at minus as_of and refetches at zero without deciding expiry", () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "performance"] });
    const refresh = vi.fn();
    const data = collection();
    const { result, rerender } = renderHook(({ value }) => useFirstBuyCountdown(value, refresh), { initialProps: { value: data } });
    expect(result.current?.clock.seconds).toBe("02");
    vi.spyOn(Date, "now").mockReturnValue(0);
    act(() => vi.advanceTimersByTime(1000));
    expect(result.current?.clock.seconds).toBe("01");
    act(() => vi.advanceTimersByTime(1000));
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(result.current?.clock.seconds).toBe("00");
    expect(result.current?.state).toBe("active");
    act(() => vi.advanceTimersByTime(5000));
    expect(refresh).toHaveBeenCalledTimes(1);
    rerender({ value: { ...data, first_user_offer: { ...data.first_user_offer, state: "expired", as_of: "2026-10-06T00:00:05Z" } } });
    expect(result.current).toBeNull();
  });

  it("refetches through the Point Client and applies the returned expired state", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "performance"] });
    const data = collection();
    connected.client.listPointProducts.mockResolvedValueOnce({ data })
      .mockResolvedValueOnce({ data: { ...data, first_user_offer: { ...data.first_user_offer, state: "expired" } } });
    const { result } = renderHook(() => useFirstBuyOffer());
    await act(async () => {});
    expect(result.current?.state).toBe("active");
    await act(async () => vi.advanceTimersByTime(2000));
    expect(connected.client.listPointProducts).toHaveBeenCalledTimes(2);
    expect(result.current).toBeNull();
  });
});
