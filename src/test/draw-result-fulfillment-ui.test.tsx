import { cleanup, configure, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { PUBLIC_EXCHANGE_ONLY_PRIZE_FIXTURE, PUBLIC_AUTH_FIXTURE, PUBLIC_DRAW_FIXTURE, PUBLIC_USER_PRIZE_FIXTURE } from "@oripa/storefront-testkit";
import { readFileSync } from "node:fs";
import { vi } from "vitest";
import { SessionProvider } from "@/components/auth/session-provider";
import { DrawClientProvider } from "@/components/draw/draw-client-provider";
import { DrawResultView } from "@/components/draw/draw-result";
import { DrawResultFulfillment, DRAW_FULFILLMENT_MAX_SELECTION, DRAW_FULFILLMENT_PAGE_SIZE, displayedPrizes, groupPrizes } from "@/components/draw/draw-result-fulfillment";
import { PrizeClientProvider } from "@/components/prizes/prize-client-provider";
import type { AuthClientAdapter, DrawClientAdapter, DrawResponse, PrizeFulfillmentAdapter, UserPrize } from "@/lib/platform";
import { policy, policyAccess } from "./fixtures/shipping-policy";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => "/draws/x/result" }));
vi.mock("@/components/points/point-client-provider", () => ({ usePointClient: () => ({ refreshWallet: vi.fn() }) }));

const metadata = { idempotency_replayed: false, status: 200 } as const;
// The 100-row accessible tree can exceed the default one-second async wait.
beforeEach(() => configure({ asyncUtilTimeout: 5000 }));
afterEach(() => configure({ asyncUtilTimeout: 1000 }));
const response = <T,>(data: T) => ({ data, metadata });
const base = PUBLIC_USER_PRIZE_FIXTURE as UserPrize;
const drawBase = { ...PUBLIC_DRAW_FIXTURE, presentation: null, high_rank_results: [] } as DrawResponse;
const template = drawBase.results?.[0] ?? drawBase.high_rank_results[0];

function drawWith(count: number, display = (index: number) => ({ id: `prize-master-${index}`, name: `景品${index}` })): DrawResponse {
  const results = Array.from({ length: count }, (_, index) => ({
    ...template!, id: `result-${index}`, result_type: "prize" as const, sequence_number: index + 1,
    prize: { ...drawBase.prize_counts[0]!.prize, grade_label: null, ...display(index) },
  }));
  return { ...drawBase, executed_count: count, requested_count: count === 1 ? 1 : count <= 10 ? 10 : 1000, created_at: "2026-10-31T02:00:00Z", results };
}

function prize(index: number, points: number, overrides: Partial<UserPrize> = {}): UserPrize {
  return {
    ...base,
    acquired_at: "2026-10-31T02:00:00Z",
    draw_result_id: `result-${index}`,
    exchange_points: points,
    id: `prize-${index}`,
    presentation: { ...base.presentation!, name: `景品${index}`, prize_id: `prize-master-${index}` },
    status: "stored",
    allowed_actions: {
      point_exchange: { allowed: true, unavailable_reason: null },
      selection: { allowed: true, unavailable_reason: null },
      shipping: { allowed: true, unavailable_reason: null },
    },
    ...overrides,
  };
}

function prizeClient(overrides: Partial<PrizeFulfillmentAdapter>): PrizeFulfillmentAdapter {
  return {
    shippingPolicyAccess: policyAccess(policy("1500")),
    getShippingPolicy: vi.fn(),
    createShippingAddress: vi.fn(),
    createShippingRequest: vi.fn(),
    deleteShippingAddress: vi.fn(),
    exchangePrizes: vi.fn(),
    getPrize: vi.fn(),
    getShippingAddress: vi.fn(),
    getShippingRequest: vi.fn(),
    listPrizes: vi.fn(),
    listShippingAddresses: vi.fn().mockResolvedValue(response({ items: [] })),
    listShippingRequests: vi.fn().mockResolvedValue(response({ items: [], next_cursor: null })),
    updateShippingAddress: vi.fn(),
    ...overrides,
  } as PrizeFulfillmentAdapter;
}

function renderResult(result: DrawResponse, prizes: PrizeFulfillmentAdapter | null) {
  const auth = {
    getCurrentSession: vi.fn().mockResolvedValue(response(PUBLIC_AUTH_FIXTURE.authenticated_session)),
    getSmsVerificationStatus: vi.fn().mockResolvedValue(response({ challenge: null, phone: null, phone_masked: "x", verified: true, verified_at: "2026-10-01T00:00:00Z" })),
  } as unknown as AuthClientAdapter;
  const draws = { createDraw: vi.fn(), getDrawRequest: vi.fn().mockResolvedValue(response(result)), listDrawHistory: vi.fn() } as unknown as DrawClientAdapter;
  const view = <DrawClientProvider client={draws}><DrawResultView drawRequestId={result.id} /></DrawClientProvider>;
  render(<SessionProvider client={auth}>{prizes === null ? view : <PrizeClientProvider client={prizes}>{view}</PrizeClientProvider>}</SessionProvider>);
}

afterEach(() => cleanup());

async function fulfillmentRegion() {
  // Poll the readiness marker cheaply before walking 100 rows for accessible roles.
  await waitFor(() => expect(document.querySelector(".result-prizes")).not.toBeNull());
  return screen.getByRole("region", { name: "今回の獲得景品" });
}

describe("抽選結果で、今回の獲得景品をそのまま交換・発送する", () => {
  it.each([100, 101, 250, 839])("同一景品%i件を100件以下の重複しない行に分割する", (count) => {
    const items = Array.from({ length: count }, (_, i) => prize(i, 10, { presentation: { ...base.presentation!, prize_id: "same" } }));
    const groups = groupPrizes(items);
    expect(groups.map((group) => group.items.length)).toEqual(Array.from({ length: Math.ceil(count / 100) }, (_, i) => Math.min(100, count - i * 100)));
    expect(new Set(groups.map((group) => group.key)).size).toBe(groups.length);
    expect(groups.flatMap((group) => group.items)).toEqual(items);
  });

  it("100件交換後は残りを再選択でき、最後の50件まで100件上限を維持する", async () => {
    let remaining = Array.from({ length: 250 }, (_, i) => prize(i, 20, { presentation: { ...base.presentation!, name: "まとめ景品", prize_id: "same" } }));
    const client = prizeClient({
      listPrizes: vi.fn().mockImplementation(async () => response({ items: remaining, next_cursor: null })),
      exchangePrizes: vi.fn().mockImplementation(async (ids: string[]) => {
        expect(ids.length).toBeLessThanOrEqual(100);
        remaining = remaining.filter((item) => !ids.includes(item.id));
        return response({ id: "exchange", status: "completed", exchanged_count: ids.length, exchange_point_total: ids.length * 20, wallet_free_points_after: 5000, idempotent_replay: false });
      }),
    });
    renderResult(drawWith(250, () => ({ id: "same", name: "まとめ景品" })), client);
    await fulfillmentRegion();
    for (const count of [100, 100, 50]) {
      fireEvent.click(screen.getByRole("button", { name: "すべて選択" }));
      const bar = screen.getByRole("complementary", { name: "選択した景品の操作" });
      expect(bar).toHaveTextContent(`選択された${count}点の商品`);
      if (count === 100) expect(within(bar).getByRole("button", { name: "発送依頼" })).toBeEnabled();
      fireEvent.click(within(bar).getByRole("button", { name: "コインに交換" }));
      fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "コインに交換する" }));
      fireEvent.click(await within(screen.getByRole("dialog")).findByRole("button", { name: "閉じる" }));
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      await waitFor(() => {
        const tray = screen.queryByRole("complementary", { name: "選択した景品の操作" });
        if (count === 50) expect(tray).not.toBeInTheDocument();
        else expect(tray).toHaveTextContent("選択された0点の商品");
      });
    }
    expect(client.exchangePrizes).toHaveBeenCalledTimes(3);
    expect(remaining).toHaveLength(0);
  }, 15000); // Three complete 100-item confirmation/reconciliation cycles.
  it("この画面で手続きできるときは、1回ごとの結果の帯や「抽選結果」の箱を出さない（デザイン 2026-11-13）", async () => {
    renderResult(drawWith(10), prizeClient({ listPrizes: vi.fn().mockResolvedValue(response({ items: [prize(0, 10)], next_cursor: null })) }));
    await fulfillmentRegion();
    expect(screen.getAllByRole("heading", { level: 1, name: "抽選結果" })).toHaveLength(1);
    expect(screen.queryByRole("heading", { name: "抽選結果一覧" })).not.toBeInTheDocument();
    expect(document.querySelectorAll(".draw-snapshot-card")).toHaveLength(0);
    expect(document.body).not.toHaveTextContent(/DRAW|RESULT|実行回数|消費コイン|実行日時/);
  });

  it("権限や保管期限が違う景品を同じ行にまとめない", () => {
    const a = prize(0, 10);
    const b = { ...a, id: "different-deadline", storage_expires_at: "2026-11-06T00:00:00Z" };
    const c = { ...a, id: "shipping-only-action", allowed_actions: { ...a.allowed_actions!, point_exchange: { allowed: false, unavailable_reason: "shipping_only" as const } } };
    expect(groupPrizes([a, b, c])).toHaveLength(3);
  });

  it("1000回の結果で同じ景品が100件を超えたら100件ずつの行に分け、選んで交換できる", async () => {
    const items = Array.from({ length: 250 }, (_, i) => prize(i, 10, { presentation: { ...base.presentation!, name: "まとめ景品", prize_id: "same" } }));
    expect(groupPrizes(items).map((group) => group.items.length)).toEqual([100, 100, 50]);
    renderResult(drawWith(1000, () => ({ id: "same", name: "まとめ景品" })), prizeClient({ listPrizes: vi.fn().mockResolvedValue(response({ items, next_cursor: null })) }));
    const list = await fulfillmentRegion();
    const boxes = within(list).getAllByRole("checkbox", { name: "まとめ景品を選択" });
    expect(boxes).toHaveLength(3);
    fireEvent.click(screen.getByRole("button", { name: "選択を解除" }));
    boxes.forEach((box) => expect(box).toBeEnabled());
    expect(document.querySelectorAll(".draw-snapshot-card")).toHaveLength(0);
    fireEvent.click(screen.getByRole("button", { name: "すべて選択" }));
    const bar = screen.getByRole("complementary", { name: "選択した景品の操作" });
    expect(bar).toHaveTextContent("選択された100点の商品");
    expect(bar).toHaveTextContent("1,000 コイン");
    expect(within(bar).getByRole("button", { name: "コインに交換" })).toBeEnabled();
    expect(boxes[1]).toBeDisabled();
  });

  it("ページが重複しても実景品IDを二重計上しない", async () => {
    const a = prize(0, 10), b = prize(1, 20);
    const client = prizeClient({ listPrizes: vi.fn().mockResolvedValueOnce(response({ items: [a], next_cursor: "next" })).mockResolvedValueOnce(response({ items: [a, b], next_cursor: null })) });
    renderResult(drawWith(2), client);
    const list = await fulfillmentRegion();
    expect(within(list).getAllByRole("checkbox")).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: "すべて選択" }));
    expect(screen.getByRole("complementary", { name: "選択した景品の操作" })).toHaveTextContent("30 コイン");
  });

  it("認証エラー時は交換操作を表示せず再読込を案内する", async () => {
    renderResult(drawWith(1), prizeClient({ listPrizes: vi.fn().mockRejectedValue(new Error("unauthorized")) }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "コインに交換" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "もう一度読み込む" })).toBeInTheDocument();
  });

  it("コインが高い順に並べ、いちばん上を大きく、2番目を一回り大きく出す", async () => {
    const ranked = (index: number, points: number, id: string, name: string) => prize(index, points, { presentation: { ...base.presentation!, name: `景品${index}`, prize_id: `m-${index}`, rank: { id, name } } });
    const items = [ranked(0, 1000, "rank-c", "その他"), ranked(1, 8400, "rank-b", "3等"), ranked(2, 120000, "rank-a", "2等"), ranked(3, 5000, "rank-b", "3等")];
    expect(displayedPrizes(items).map((item) => item.id)).toEqual(["prize-2", "prize-1", "prize-3", "prize-0"]);

    renderResult(drawWith(4), prizeClient({ listPrizes: vi.fn().mockResolvedValue(response({ items, next_cursor: null })) }));
    const list = await fulfillmentRegion();
    const cards = Array.from(list.querySelectorAll(".result-prize"));
    expect(cards.map((card) => card.querySelector("h3")!.textContent)).toEqual(["景品2", "景品1", "景品3", "景品0"]);
    expect(cards.map((card) => card.className.match(/result-prize--(big|mid|normal)/)![1])).toEqual(["big", "mid", "normal", "normal"]);
    expect(cards[1]).toHaveTextContent("3等");
    expect(cards[1]).toHaveTextContent("8,400 コイン");
    expect(cards[1]).toHaveTextContent(/発送依頼期限 \d{4}\/\d{2}\/\d{2}/);
  });

  it("draw_result_idで大中小の景品名とグレードを紐付け、同じ等賞の2枚も区別する", async () => {
    const displays = [
      { id: "version-a", name: "ピカチュウ（PSA10）", grade_label: "PSA10" },
      { id: "version-b", name: "リザードン(PSA9)", grade_label: "PSA9" },
      { id: "version-c", name: "ヒトカゲ（PSA10）", grade_label: null },
    ];
    const samePresentation = { ...base.presentation!, name: "旧景品名", prize_id: "same-master" };
    const items = [prize(2, 10), prize(0, 500, { presentation: samePresentation }), prize(1, 500, { presentation: samePresentation })];
    renderResult(drawWith(3, (i) => displays[i]!), prizeClient({ listPrizes: vi.fn().mockResolvedValue(response({ items, next_cursor: null })) }));
    const list = await fulfillmentRegion();
    const cards = Array.from(list.querySelectorAll<HTMLElement>(".result-prize"));
    expect(cards).toHaveLength(3);
    ["ピカチュウ", "リザードン", "ヒトカゲ（PSA10）"].forEach((name, i) => {
      const card = cards[i]!;
      expect(card).toHaveClass(`result-prize--${["big", "mid", "normal"][i]}`);
      expect(within(card).getByRole("heading", { name })).toBeInTheDocument();
      expect(card.querySelector(".result-prize__photo .prize-grade-badge")?.textContent ?? null).toBe(displays[i]!.grade_label);
    });
    expect(screen.getByRole("complementary", { name: "選択した景品の操作" })).toHaveTextContent("1,010 コイン");
  });

  it("1回だけ引いたときは、大きいカードだけを出す", async () => {
    renderResult(drawWith(1), prizeClient({ listPrizes: vi.fn().mockResolvedValue(response({ items: [prize(0, 2000)], next_cursor: null })) }));
    const list = await fulfillmentRegion();
    expect(list.querySelectorAll(".result-prize--big")).toHaveLength(1);
    expect(list.querySelector(".result-prizes__rows")).toBeNull();
  });

  it("今回の抽選の景品だけを並べ、最初はすべて選択済み。発送依頼は合計が基準に満たないあいだ押せない", async () => {
    const other = prize(99, 9999, { draw_result_id: "other-draw", id: "other" });
    const client = prizeClient({ listPrizes: vi.fn().mockResolvedValue(response({ items: [prize(0, 2), other, prize(1, 50)], next_cursor: null })) });
    renderResult(drawWith(2), client);
    const list = await fulfillmentRegion();
    const names = within(list).getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent);
    expect(names).toEqual(["景品1", "景品0"]);
    expect(within(list).getByRole("checkbox", { name: "景品1を選択" })).toBeChecked();
    expect(within(list).getByRole("checkbox", { name: "景品0を選択" })).toBeChecked();
    expect(within(list).queryByText("景品99")).not.toBeInTheDocument();
    expect(within(list).queryByRole("button", { name: /コインが高い順|コインが低い順/ })).not.toBeInTheDocument();
    const bar = screen.getByRole("complementary", { name: "選択した景品の操作" });
    expect(bar).toHaveTextContent("選択された2点の商品");
    expect(bar).toHaveTextContent("52 コイン");
    expect(within(bar).getByRole("button", { name: "コインに交換" })).toBeEnabled();
    expect(await within(bar).findByText("発送依頼には合計1,500コイン以上の商品選択が必要です")).toHaveClass("result-pick__note--short");
    expect(within(bar).getByRole("button", { name: "発送依頼" })).toBeDisabled();
    fireEvent.click(within(list).getByRole("checkbox", { name: "景品1を選択" }));
    expect(bar).toHaveTextContent("選択された1点の商品");
    expect(bar).toHaveTextContent("2 コイン");
    fireEvent.click(within(bar).getByRole("button", { name: "選択を解除" }));
    expect(bar).toHaveTextContent("選択された0点の商品");
    expect(within(bar).getByRole("button", { name: "コインに交換" })).toBeDisabled();
    fireEvent.click(within(bar).getByRole("button", { name: "すべて選択" }));
    expect(bar).toHaveTextContent("52 コイン");
  });

  it("合計が基準以上なら、発送依頼を押せる", async () => {
    renderResult(drawWith(2), prizeClient({ listPrizes: vi.fn().mockResolvedValue(response({ items: [prize(0, 1000), prize(1, 500)], next_cursor: null })) }));
    await fulfillmentRegion();
    const bar = screen.getByRole("complementary", { name: "選択した景品の操作" });
    await within(bar).findByText("発送依頼には合計1,500コイン以上の商品選択が必要です");
    expect(within(bar).getByRole("button", { name: "発送依頼" })).toBeEnabled();
    fireEvent.click(screen.getByRole("checkbox", { name: "景品1を選択" }));
    expect(within(bar).getByRole("button", { name: "発送依頼" })).toBeDisabled();
  });

  it("交換した景品は一覧から消える", async () => {
    const converted = (item: UserPrize): UserPrize => ({ ...item, status: "converted", allowed_actions: { point_exchange: { allowed: false, unavailable_reason: "status_not_actionable" }, selection: { allowed: false, unavailable_reason: "status_not_actionable" }, shipping: { allowed: false, unavailable_reason: "status_not_actionable" } } });
    const a = prize(0, 100);
    const b = prize(1, 200);
    const client = prizeClient({
      exchangePrizes: vi.fn().mockResolvedValue(response({ id: "x", status: "completed", exchanged_count: 1, exchange_point_total: 200, wallet_free_points_after: 200, idempotent_replay: false })),
      listPrizes: vi.fn()
        .mockResolvedValueOnce(response({ items: [a, b], next_cursor: null }))
        .mockResolvedValueOnce(response({ items: [a, converted(b)], next_cursor: null })),
    });
    renderResult(drawWith(2), client);
    const list = await fulfillmentRegion();
    expect(screen.queryByRole("region", { name: "このあと" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "選択を解除" }));
    fireEvent.click(within(list).getByRole("checkbox", { name: "景品1を選択" }));
    fireEvent.click(screen.getByRole("button", { name: "コインに交換" }));
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "コインに交換する" }));
    await waitFor(() => expect(client.exchangePrizes).toHaveBeenCalledWith(["prize-1"], { idempotency_key: expect.any(String) }));
    await waitFor(() => expect(within(list).queryByText("景品1")).not.toBeInTheDocument());
    expect(within(list).getByText("景品0")).toBeInTheDocument();
  });

  it("同じ景品は1行にまとめ、まとめて選ぶ", async () => {
    const same = (index: number) => prize(index, 10, { presentation: { ...base.presentation!, name: "10コイン", prize_id: "same-master" } });
    const client = prizeClient({ listPrizes: vi.fn().mockResolvedValue(response({ items: [same(0), same(1), same(2), prize(3, 300)], next_cursor: null })) });
    renderResult(drawWith(4, (i) => i < 3 ? { id: "same-master", name: "10コイン" } : { id: "prize-master-3", name: "景品3" }), client);
    const list = await fulfillmentRegion();
    expect(within(list).getAllByRole("checkbox")).toHaveLength(2);
    expect(within(list).getByRole("heading", { name: "10コイン× 3" })).toBeInTheDocument();
    const bar = screen.getByRole("complementary", { name: "選択した景品の操作" });
    expect(bar).toHaveTextContent("選択された4点の商品");
    expect(bar).toHaveTextContent("330 コイン");
    fireEvent.click(within(list).getByRole("checkbox", { name: "景品3を選択" }));
    expect(bar).toHaveTextContent("選択された3点の商品");
    expect(bar).toHaveTextContent("30 コイン");
    fireEvent.click(within(list).getByRole("checkbox", { name: "10コインを選択" }));
    expect(bar).toHaveTextContent("選択された0点の商品");
  });

  it("大量の結果は全件を読んでから並べ替え、100件ずつ表示する（表示していない景品は選べない）", async () => {
    const total = DRAW_FULFILLMENT_PAGE_SIZE + 5;
    const all = Array.from({ length: total }, (_, index) => prize(index, index === total - 1 ? 99999 : 10));
    const client = prizeClient({
      listPrizes: vi.fn()
        .mockResolvedValueOnce(response({ items: all.slice(0, 60), next_cursor: "c1" }))
        .mockResolvedValueOnce(response({ items: all.slice(60), next_cursor: null })),
    });
    renderResult(drawWith(total), client);
    const list = await fulfillmentRegion();
    expect(client.listPrizes).toHaveBeenCalledTimes(2);
    expect(client.listPrizes).toHaveBeenLastCalledWith("c1");
    expect(within(list).getAllByRole("checkbox")).toHaveLength(DRAW_FULFILLMENT_PAGE_SIZE);
    // 2回目の読み込みにあった一番高い景品が、先頭に来る
    expect(within(list).getAllByRole("heading", { level: 3 })[0]).toHaveTextContent(`景品${total - 1}`);
    const bar = screen.getByRole("complementary", { name: "選択した景品の操作" });
    expect(bar).toHaveTextContent("選択できるのは表示中の景品だけです。");
    fireEvent.click(screen.getByRole("button", { name: "さらに表示（残り5件）" }));
    expect(within(list).getAllByRole("checkbox")).toHaveLength(total);
    expect(screen.queryByRole("button", { name: /さらに表示/ })).not.toBeInTheDocument();
  });

  it("交換・発送は1回100件までなので、選択も100件までにする", async () => {
    const total = DRAW_FULFILLMENT_MAX_SELECTION + 10;
    const all = Array.from({ length: total }, (_, index) => prize(index, 10));
    const client = prizeClient({ listPrizes: vi.fn().mockResolvedValue(response({ items: all, next_cursor: null })) });
    renderResult(drawWith(total), client);
    const list = await fulfillmentRegion();
    fireEvent.click(screen.getByRole("button", { name: /さらに表示/ }));
    fireEvent.click(screen.getByRole("button", { name: "すべて選択" }));
    const checked = within(list).getAllByRole("checkbox").filter((box) => (box as HTMLInputElement).checked);
    expect(checked).toHaveLength(DRAW_FULFILLMENT_MAX_SELECTION);
    const bar = screen.getByRole("complementary", { name: "選択した景品の操作" });
    expect(bar).toHaveTextContent("一度に手続きできるのは100件までです");
    expect(within(list).getAllByRole("checkbox").find((box) => !(box as HTMLInputElement).checked)).toBeDisabled();
  });

  it("獲得景品の画面（/mypage/prizes）と部品は変えない", () => {
    expect(readFileSync("src/app/mypage/prizes/page.tsx", "utf8")).not.toContain("draw-result-fulfillment");
    expect(readFileSync("src/components/prizes/prize-inventory.tsx", "utf8")).not.toContain("draw-result-fulfillment");
  });

  it("PrizeClientProvider が無いときは、今までの獲得景品の一覧を出す", async () => {
    renderResult(drawWith(1), null);
    expect(await screen.findByRole("heading", { name: "獲得景品" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "今回の獲得景品" })).not.toBeInTheDocument();
  });
});

it("preserves both exchange-only selections after successful mixed shipping", async () => {
  const a = prize(0, 2000);
  const b = prize(1, 100, { exchange_only: PUBLIC_EXCHANGE_ONLY_PRIZE_FIXTURE.exchange_only, allowed_actions: { ...a.allowed_actions!, shipping: { allowed: false, unavailable_reason: "status_not_actionable" } } });
  const d = { ...b, id: "prize-2", draw_result_id: "result-2", presentation: { ...b.presentation!, name: "景品2", prize_id: "master2" } };
  const sent = { ...a, status: "shipping_requested" as const, allowed_actions: { point_exchange: { allowed: false, unavailable_reason: "status_not_actionable" as const }, shipping: { allowed: false, unavailable_reason: "status_not_actionable" as const }, selection: { allowed: false, unavailable_reason: "status_not_actionable" as const } } };
  const api = prizeClient({
    listPrizes: vi.fn().mockResolvedValueOnce(response({ items: [a, b, d], next_cursor: null })).mockResolvedValue(response({ items: [sent, b, d], next_cursor: null })),
    listShippingAddresses: vi.fn().mockResolvedValue(response({ items: [{ id: "address", recipient_name_masked: "テスト***" }] })),
    createShippingRequest: vi.fn().mockResolvedValue(response({ id: "shipping" })),
    getShippingRequest: vi.fn().mockResolvedValue(response({ id: "shipping" })),
  });
  const auth = { getCurrentSession: vi.fn().mockResolvedValue(response(PUBLIC_AUTH_FIXTURE.authenticated_session)), getSmsVerificationStatus: vi.fn().mockResolvedValue(response({ verified: true })) } as unknown as AuthClientAdapter;
  render(<SessionProvider client={auth}><PrizeClientProvider client={api}><DrawResultFulfillment onExchanged={vi.fn()} result={drawWith(3)} /></PrizeClientProvider></SessionProvider>);
  await fulfillmentRegion();
  fireEvent.click(screen.getByRole("button", { name: "すべて選択" }));
  fireEvent.click(screen.getByRole("button", { name: "発送依頼" }));
  const dialog = await screen.findByRole("dialog");
  await waitFor(() => expect(within(dialog).getByRole("button", { name: "発送を依頼する" })).toBeEnabled());
  fireEvent.click(within(dialog).getByRole("button", { name: "発送を依頼する" }));
  fireEvent.click(await screen.findByRole("button", { name: "閉じる" }));
  expect(screen.getByRole("checkbox", { name: "景品0を選択" })).not.toBeChecked();
  expect(screen.getByRole("checkbox", { name: "景品1を選択" })).toBeChecked();
  expect(screen.getByRole("checkbox", { name: "景品2を選択" })).toBeChecked();
  expect(screen.getByRole("button", { name: "発送依頼" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "コインに交換" })).toBeEnabled();
});
