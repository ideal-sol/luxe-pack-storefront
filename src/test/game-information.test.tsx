// @vitest-environment-options {"url":"https://ori-poke.com/"}
import type { ReactNode } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PUBLIC_GAME_CATALOG_FIXTURES as fixture, PUBLIC_AUTH_FIXTURE } from "@oripa/storefront-testkit";
import { SessionProvider } from "@/components/auth/session-provider";
import { GameCards, GameShowcase } from "@/components/catalog/game-cards";
import { GameHost } from "@/components/catalog/game-host";
import { GameHowTo } from "@/components/catalog/game-how-to";
import { GameNotice } from "@/components/catalog/game-notice";
import { GameLineupPage, GameReturnsPage } from "@/components/catalog/game-pages";
import { GamePlay } from "@/components/catalog/game-play";
import { PublicClientProvider } from "@/components/catalog/public-client-provider";
import { createBrowserDrawClient, createBrowserPublicClient, type AuthClientAdapter } from "@/lib/platform";
import { resolveGameAsset, resolveAssetUrl } from "@/lib/asset-url";

const push = vi.fn();
vi.mock("next/navigation", async (load) => ({ ...await load<object>(), useRouter: () => ({ push }) }));

const id = fixture.page.items[0]!.id;
const prefix = "/api" + "/v2";
const root = prefix + "/game-gachas/" + id;
const revision = fixture.detail.publicationRevisionId;
const bet = fixture.detail.bets[0]!;
const problem = (status: number, code: string) => Response.json({
  status, code, title: "Failed", type: "about:blank", retryable: false, request_id: "request-123",
}, { status, headers: { "Content-Type": "application/problem+json" } });
const detail = { ...fixture.detail, bets: [bet, { ...bet, betCoin: 2000, available: false }, { ...bet, betCoin: 3000, showLineup: false }] };
const prize = { ...fixture.lineup.prizes[0]!, name: "初版（PSA10）", gradeLabel: "PSA10" };
const list = { ...fixture.lineup, prizes: [prize] };
const calls: { url: string; init: RequestInit }[] = [];
const details = () => calls.filter(c => c.url === root);
const lists = () => calls.filter(c => c.url.startsWith(root + "/lineups?"));
const resume = () => fireEvent(document, new Event("visibilitychange"));
const select = (value: number) => fireEvent.click(screen.getByRole("button", { name: value.toLocaleString("ja-JP") }));
type Read = (url: string) => Response | Promise<Response>;
/** 景品の一覧は read、ゲームの詳細は live、切り替えのボタン用の一覧は page を返す。 */
function open(node: ReactNode, read: Read, live: Read = () => Response.json(detail), page: object = { items: [], nextCursor: null }) {
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    if (url.startsWith(prefix + "/game-gachas?")) return Response.json(page);
    if (url.includes("/lineups?")) return read(url);
    return live(url);
  });
  const client = { getCurrentSession: async () => ({ data: PUBLIC_AUTH_FIXTURE.anonymous_session }) } as unknown as AuthClientAdapter;
  return render(<SessionProvider client={client}><PublicClientProvider>{node}</PublicClientProvider></SessionProvider>);
}

beforeEach(() => {
  calls.length = 0;
  push.mockClear();
  vi.stubEnv("NEXT_PUBLIC_PLATFORM_API_BASE_URL", prefix);
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

it("uses the official anonymous catalog and separate authenticated history transport", async () => {
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    if (url.includes("lineups")) return problem(409, "GAME_REVISION_CHANGED");
    if (url.includes("game-draws")) return Response.json(fixture.history);
    return problem(422, "GAME_CURSOR_EXPIRED");
  });
  const client = createBrowserPublicClient();
  await expect(client.listGameGachas({ category: "cards", limit: 100, cursor: "a+/=" }))
    .rejects.toMatchObject({ status: 422, code: "GAME_CURSOR_EXPIRED" });
  await expect(client.getGameLineup(id, 1000, revision)).rejects.toMatchObject({ status: 409, code: "GAME_REVISION_CHANGED" });
  await createBrowserDrawClient().listGameDraws({ cursor: "a+/=", limit: 10 });
  expect(calls.map(c => c.url)).toEqual([
    prefix + "/game-gachas?limit=100&cursor=a%2B%2F%3D&category=cards",
    root + "/lineups?betCoin=1000&publicationRevisionId=" + revision,
    prefix + "/me/game-draws?limit=10&cursor=a%2B%2F%3D",
  ]);
  expect(calls.map(c => c.init.credentials)).toEqual(["omit", "omit", "include"]);
  expect(calls.every(c => c.init.cache === "no-store")).toBe(true);
});

it.each([502, 503, 504, "network"])("sends each game display GET once on %s", async failure => {
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    if (typeof failure === "string") throw new TypeError("offline");
    return problem(failure, "UNAVAILABLE");
  });
  const catalog = createBrowserPublicClient();
  const draw = createBrowserDrawClient();
  await expect(catalog.listGameGachas({ limit: 5 })).rejects.toThrow();
  await expect(catalog.getGameLineup(id, 1000, revision)).rejects.toThrow();
  await expect(draw.listGameDraws({ limit: 10 })).rejects.toThrow();
  expect(calls.map(c => c.url)).toEqual([
    prefix + "/game-gachas?limit=5",
    root + "/lineups?betCoin=1000&publicationRevisionId=" + revision,
    prefix + "/me/game-draws?limit=10",
  ]);
  expect(calls.map(c => c.init.credentials)).toEqual(["omit", "omit", "include"]);
  expect(calls.every(c => c.init.cache === "no-store" && c.init.redirect === "error" && c.init.signal)).toBe(true);
});

it("preserves normal history retries on a transient gateway failure", async () => {
  const fetch = vi.fn().mockImplementation(async () => problem(503, "UNAVAILABLE"));
  await expect(createBrowserDrawClient(undefined, { fetch }).listDrawHistory({ limit: 10 })).rejects.toThrow();
  expect(fetch).toHaveBeenCalledTimes(3);
});

it.each([1, 11, 20])("lists %i bets on the returns page with the JST period and the supplied precision", async size => {
  const bets = Array.from({ length: size }, (_, i) => ({ ...bet, betCoin: 1000 + i, actualReturn: {
    ...bet.actualReturn, startAt: "2025-12-27T15:00:00Z", endExclusive: "2026-01-03T15:00:00Z",
    displayPercent: i === 0 ? "119.0" : i === 1 ? "0.0" : null,
  } }));
  open(<GameReturnsPage id={id} />, () => Response.json(list), () => Response.json({ ...detail, bets }));
  expect(await screen.findByText("119.0")).toHaveTextContent("119.0%");
  expect(screen.getByText("2025/12/28 〜 2026/01/03")).toBeInTheDocument();
  expect(screen.getAllByRole("row")).toHaveLength(size + 1);
  if (size > 1) {
    expect(screen.getByText("0.0")).toHaveTextContent("0.0%");
    expect(screen.queryAllByText("データなし")).toHaveLength(size - 2);
  }
  expect(lists()).toHaveLength(0);
  expect(calls.every(c => c.init.credentials === "omit")).toBe(true);
});

it("groups every prize by rank, keeps API order, respects hidden and empty, and never shows chances", async () => {
  const prizes = Array.from({ length: 200 }, (_, i) => ({ ...prize, name: "賞品" + i, gradeLabel: i ? null : "PSA10",
    rank: (i % 6) + 1, probability: "secret-chance" }));
  const view = open(<GameLineupPage id={id} />, () => Response.json(lists().length === 1
    ? { ...list, prizes } : lists().length === 2 ? fixture.hidden : { ...list, prizes: [] }));
  await screen.findByText("賞品199");
  expect([...view.container.querySelectorAll(".it .tx")].map(el => el.firstChild?.textContent))
    .toEqual([1, 2, 3, 4, 5, 6].flatMap(rank => prizes.filter(p => p.rank === rank).map(p => p.name)));
  expect(within(screen.getByRole("region", { name: "1等" })).getByText("34 種")).toBeInTheDocument();
  expect(screen.getAllByText("鑑定品（PSA 10）")).toHaveLength(1);
  expect(view.container.innerHTML).not.toContain("secret-chance");
  select(2000);
  await screen.findByText("この段の一覧は公開していません。");
  expect(screen.getByText("この段は、いま販売を一時停止しています。")).toBeInTheDocument();
  expect(screen.queryByText("賞品199")).toBeNull();
  select(3000);
  expect(lists()).toHaveLength(2);
  select(1000);
  await screen.findByText("表示できる景品はありません。");
});

it.each(["success", "failure", "conflict"])("ignores late A after A-B-A (%s)", async outcome => {
  let release!: (response: Response) => void;
  open(<GameLineupPage id={id} />, () => lists().length === 1 ? new Promise(ok => { release = ok; })
    : Response.json(lists().length === 2 ? fixture.hidden : list));
  await waitFor(() => expect(lists()).toHaveLength(1));
  select(2000);
  await screen.findByText("この段の一覧は公開していません。");
  select(1000);
  await screen.findByText("初版");
  await act(async () => release(outcome === "success" ? Response.json(fixture.hidden) :
    outcome === "failure" ? problem(422, "INVALID_GAME_INPUT") : problem(409, "GAME_REVISION_CHANGED")));
  expect(screen.getByText("初版")).toBeInTheDocument();
  expect(details()).toHaveLength(1);
  expect(lists()).toHaveLength(3);
});

it.each([404, 409])("resyncs once on %i, drops the removed bet and targets the latest revision", async status => {
  const next = fixture.history.items[0]!.roundId;
  open(<GameLineupPage id={id} />, () => lists().length === 1 ? problem(status, status === 409 ? "GAME_REVISION_CHANGED" : "NOT_FOUND")
    : Response.json({ ...list, publicationRevisionId: next, betCoin: 2000 }),
  () => Response.json(details().length === 1 ? detail :
    { ...detail, publicationRevisionId: next, stateVersion: 2, bets: [detail.bets[1]] }));
  await screen.findByText("初版");
  expect(lists()[1]!.url).toBe(root + "/lineups?betCoin=2000&publicationRevisionId=" + next);
  expect(screen.getByRole("button", { name: "2,000" })).toHaveAttribute("aria-pressed", "true");
  expect(screen.queryByRole("button", { name: "1,000" })).toBeNull();
});

it.each([409, 422])("stops repeated lineup errors for %i", async status => {
  open(<GameLineupPage id={id} />, () => problem(status, status === 409 ? "GAME_REVISION_CHANGED" : "INVALID_GAME_INPUT"));
  await waitFor(() => expect(lists()).toHaveLength(status === 409 ? 2 : 1));
  await screen.findByText("排出カードリストを取得できませんでした");
  expect(details()).toHaveLength(status === 409 ? 2 : 1);
});

it.each([{ betCoin: 2000 }, { publicationRevisionId: id }])("rejects returned scope mismatch %#", async mismatch => {
  open(<GameLineupPage id={id} />, () => Response.json({ ...list, ...mismatch }));
  await screen.findByText("排出カードリストを取得できませんでした");
  expect(screen.queryByText("初版")).toBeNull();
});

it("refreshes actual returns on tab return and removes them after sales end", async () => {
  open(<GameReturnsPage id={id} />, () => Response.json(list), () => Response.json(details().length === 3
    ? fixture.ended : { ...detail, bets: [{ ...bet, actualReturn: { ...bet.actualReturn,
      displayPercent: details().length === 1 ? "0.0" : "110.2" } }] }));
  await screen.findByText("0.0");
  resume();
  expect(await screen.findByText("110.2")).toHaveTextContent("110.2%");
  resume();
  await screen.findByText("販売を終了しました");
  expect(screen.queryByRole("table")).toBeNull();
});

it.each(["ended", "missing"])("discards a delayed lineup after %s on tab return", async status => {
  let release!: (response: Response) => void;
  open(<GameLineupPage id={id} />, () => new Promise(ok => { release = ok; }),
    () => details().length === 1 ? Response.json(detail)
      : status === "ended" ? Response.json(fixture.ended) : problem(404, "NOT_FOUND"));
  await waitFor(() => expect(lists()).toHaveLength(1));
  resume();
  await screen.findByText(status === "ended" ? "販売を終了しました" : "オリパが見つかりません");
  await act(async () => release(Response.json(list)));
  expect(screen.queryByText("初版")).toBeNull();
  expect(lists()).toHaveLength(1);
});

it("forgets a removed selection even if a later revision restores the coin", async () => {
  open(<GameLineupPage id={id} />, () => Response.json(fixture.hidden),
    () => Response.json(details().length === 2 ? { ...detail, bets: [bet] } : detail));
  await screen.findByText("この段の一覧は公開していません。");
  select(2000);
  await waitFor(() => expect(lists()).toHaveLength(2));
  resume();
  await waitFor(() => expect(lists()).toHaveLength(3));
  resume();
  await waitFor(() => expect(lists()).toHaveLength(4));
  expect(screen.getByRole("button", { name: "1,000" })).toHaveAttribute("aria-pressed", "true");
});

it("shows the ended and missing states on the information pages", async () => {
  open(<GameReturnsPage id={id} />, () => Response.json(list), () => Response.json(fixture.ended));
  await screen.findByText("販売を終了しました");
  cleanup();
  open(<GameReturnsPage id={id} />, () => Response.json(list), () => problem(404, "NOT_FOUND"));
  await screen.findByText("オリパが見つかりません");
});

it("switches the game on the information pages and tells the games apart by title", async () => {
  const other = fixture.history.items[0]!.roundId;
  const card = fixture.page.items[0]!;
  const page = { items: [{ ...card, title: "オリポケ鉱山" }, { ...card, id: other, title: "オリポケラッシュ" }], nextCursor: null };
  const live = () => Response.json({ ...detail, title: "オリポケラッシュ" });
  open(<GameLineupPage id={id} />, () => Response.json(list), undefined, page);
  expect(await screen.findByRole("link", { name: "オリポケラッシュ" })).toHaveAttribute("href", `/game-gachas/${other}/lineup`);
  expect(screen.getByRole("link", { name: "オリポケ鉱山" })).toHaveAttribute("aria-current", "page");
  cleanup();
  open(<GameHowTo id={other} />, () => Response.json(list), live, page);
  await screen.findByText("ガムボールマシン");
  await waitFor(() => expect(within(screen.getByRole("navigation", { name: "ゲーム" })).getAllByRole("link").map(a => a.textContent))
    .toEqual(["オリポケ鉱山", "オリポケラッシュ"]));
});

it("shows the Hyoryu page with every other game when three games are open", async () => {
  const [mine, rush] = [fixture.history.items[0]!.roundId, revision];
  const card = fixture.page.items[0]!;
  const page = { items: [{ ...card, id: mine, title: "オリポケ鉱山" }, { ...card, id: rush, title: "オリポケラッシュ" }, { ...card, title: "氷竜の塔" }], nextCursor: null };
  const view = open(<GameHowTo id={id} />, () => Response.json(list), () => Response.json({ ...detail, title: "氷竜の塔" }), page);
  await screen.findByText("塔のしかけ");
  await waitFor(() => expect(within(screen.getByRole("navigation", { name: "ゲーム" })).getAllByRole("link").map(a => a.textContent))
    .toEqual(["オリポケ鉱山", "オリポケラッシュ", "氷竜の塔"]));
  expect([...view.container.querySelectorAll<HTMLAnchorElement>("a.gh-other")].map(a => a.getAttribute("href")))
    .toEqual([mine, rush].map(other => `/game-gachas/${other}/how-to-play`));
  expect(screen.getAllByText("ほかのゲーム")).toHaveLength(2);
  expect(view.container.querySelectorAll('.gh-stage.ice img[src*="hyoryu"], .gh-stage.ice img[src*="/h_"]').length).toBeGreaterThan(10);
});

it("falls back to the registered how-to text, as literal text, for other games", async () => {
  const text = "操作\n<script>説明</script>";
  const view = open(<GameHowTo id={id} />, () => Response.json(list), () => Response.json({ ...detail, howToPlay: text }));
  await waitFor(() => expect(view.container.querySelector(".game-how-to__plain > p")?.textContent).toBe(text));
  expect(view.container.querySelector("script")).toBeNull();
});

it.each(["オリポケ鉱山", "オリポケラッシュ", "氷竜の塔", "共通版"])("keeps %s readable without a play action when paused", async title => {
  open(<GameHowTo id={id} />, () => Response.json(list),
    () => Response.json({ ...detail, title, publicState: "paused" }), fixture.page);
  const paused = await screen.findByText("一時停止中");
  expect(paused.closest("a, button")).toBeNull();
  expect(screen.queryByRole("button", { name: "このガチャで遊ぶ" })).toBeNull();
  fireEvent.click(paused);
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(push).not.toHaveBeenCalled();
  expect(details()).toHaveLength(1);
  expect(screen.getByRole("link", { name: "排出カードリストを見る" })).toHaveAttribute("href", `/game-gachas/${id}/lineup`);
  expect(screen.getByRole("link", { name: "実績還元率を見る" })).toHaveAttribute("href", `/game-gachas/${id}/returns`);
});

it.each(["オリポケ鉱山", "オリポケラッシュ", "氷竜の塔", "共通版"])("uses the selling detail for %s even when no bet is available", async title => {
  open(<GameHowTo id={id} />, () => Response.json(list), () => Response.json({
    ...detail, title, publicState: "selling", bets: [{ ...bet, available: false }], importantNotes: "確認する本文",
  }));
  fireEvent.click(await screen.findByRole("button", { name: "このガチャで遊ぶ" }));
  await within(await screen.findByRole("dialog")).findByText("確認する本文");
  expect(push).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("閉じる"));
  expect(screen.queryByRole("dialog")).toBeNull();
});

it.each(["", "【重要事項】**確認**" + "長い先頭行".repeat(250)])("keeps the first block once inside the scroll region %#", async banner => {
  const onConfirm = vi.fn();
  open(<GameNotice id={id} onClose={vi.fn()} onConfirm={onConfirm} title="ゲーム" />, () => Response.json(list),
    () => Response.json({ ...detail, importantNotes: banner + "\n本文の先頭\n本文の末尾" }));
  const region = screen.getByRole("region", { name: "重要事項" });
  const first = await within(region).findByText("本文の先頭");
  expect(document.querySelectorAll(".popttl")).toHaveLength(banner ? 1 : 0);
  if (banner) {
    expect(region.firstElementChild).toHaveClass("popttl");
    expect(region.firstElementChild?.textContent).toBe(banner.replaceAll("**", ""));
    expect(within(region).getByText("確認").tagName).toBe("B");
    expect(first.previousElementSibling).toBe(region.firstElementChild);
  } else expect(region.firstElementChild).toBe(first);
  expect(within(region).getByText("本文の末尾")).toBeInTheDocument();
  expect(region.querySelector("button, .cardlink, .who, .ttl")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "確認した" }));
  expect(onConfirm).toHaveBeenCalledOnce();
});

it("links the small game card to the return rates without nesting it in the detail link", () => {
  const card = { ...fixture.page.items[0]!, title: "オリポケ鉱山" };
  open(<GameCards cards={[card]} />, () => Response.json(list));
  const returns = screen.getByRole("link", { name: "オリポケ鉱山の実績還元率公開中" });
  expect(returns).toHaveTextContent("実績還元率公開中 ›");
  expect(returns).toHaveAttribute("href", `/game-gachas/${card.id}/returns`);
  const detailLink = screen.getByRole("link", { name: "オリポケ鉱山の詳細を見る" });
  expect(detailLink).toHaveAttribute("href", `/game-gachas/${card.id}`);
  expect(detailLink).not.toContainElement(returns);
  // 帯は、サムネイルに重ねず、すぐ下に置く。
  expect(returns.previousElementSibling).toBe(detailLink);
});

it("opens the notice from the small game card before the game", async () => {
  const card = { ...fixture.page.items[0]!, title: "オリポケ鉱山" };
  open(<GameCards cards={[card]} />, () => Response.json(list), () => Response.json({ ...detail, title: "オリポケ鉱山" }));
  expect(screen.getByRole("link", { name: "遊び方" })).toHaveAttribute("href", `/game-gachas/${card.id}/how-to-play`);
  fireEvent.click(screen.getByRole("button", { name: "このガチャで遊ぶ" }));
  expect(await screen.findByRole("dialog")).toBeInTheDocument();
});

it("goes from the showcase through the notice to the game, and back with close", async () => {
  const notes = "【重要事項】必ずご確認ください\n■ 1. 口数\n・**上限**はありません\n＞A×B\n｜送料｜無料｜例外あり\n<b>文字</b>";
  const card = { ...fixture.page.items[0]!, title: "オリポケ鉱山", tags: [{ id, slug: "x", name: "荒さ：マイルド" }] };
  open(<GameShowcase cards={[card, { ...card, id: revision, publicState: "paused" }]} />, () => Response.json(list),
    () => Response.json({ ...detail, title: "オリポケ鉱山", importantNotes: notes }));
  expect(screen.getAllByText("マイルド")).toHaveLength(2);
  expect(screen.getByText("一時停止中")).toBeInTheDocument();
  expect(screen.getAllByRole("link", { name: /実績還元率公開中/ })[0]).toHaveAttribute("href", `/game-gachas/${id}/returns`);
  // 実績還元率は、サムネイルの題字に重ねず、絵のすぐ下に置く。
  expect(screen.getAllByRole("link", { name: /実績還元率公開中/ })[0]!.previousElementSibling).toHaveClass("shot");
  const play = screen.getByRole("button", { name: "このガチャで遊ぶ" });
  fireEvent.click(play);
  const dialog = screen.getByRole("dialog");
  expect(dialog.closest(".gm-card")).toBeNull();
  expect(within(dialog).getByRole("button", { name: "確認した" })).toBeDisabled();
  await within(dialog).findByText("【重要事項】必ずご確認ください");
  expect(within(dialog).getByText("上限").tagName).toBe("B");
  expect(within(dialog).getByText("<b>文字</b>")).toBeInTheDocument();
  expect(within(dialog).getByText("1,000〜3,000")).toBeInTheDocument();
  fireEvent.click(within(dialog).getByText("閉じる"));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(push).not.toHaveBeenCalled();
  fireEvent.click(play);
  await waitFor(() => expect(screen.getByRole("button", { name: "確認した" })).toBeEnabled());
  fireEvent.click(screen.getByRole("button", { name: "確認した" }));
  expect(push).toHaveBeenCalledWith("/game-gachas/" + id);
  // A cancelled navigation must not authorize a later direct visit.
  cleanup();
  open(<GamePlay id={id} />, () => Response.json(list));
  await screen.findByRole("dialog");
  expect(details()).toHaveLength(3);
});

it.each([true, false])("limits confirmation to the original navigation across a loading screen (%s)", async sameEntry => {
  const path = "/game-gachas/" + id;
  push.mockImplementationOnce(() => window.history.pushState({ visit: 1 }, "", path));
  try {
    open(<GameShowcase cards={fixture.page.items} />, () => Response.json(list));
    fireEvent.click(screen.getByRole("button", { name: "このガチャで遊ぶ" }));
    await waitFor(() => expect(screen.getByText("確認した")).toBeEnabled());
    fireEvent.click(screen.getByText("確認した"));
    cleanup();
    if (!sameEntry) window.history.pushState({ visit: 2 }, "", path);
    open(<GamePlay id={id} />, () => Response.json(list));
    if (sameEntry) {
      await screen.findByRole("link", { name: /ログイン/ });
      expect(screen.queryByRole("dialog")).toBeNull();
      cleanup();
      open(<GamePlay id={id} />, () => Response.json(list));
    }
    await screen.findByRole("dialog");
  } finally {
    window.history.replaceState(null, "", "/");
  }
});

it("cannot be confirmed when the notice could not be loaded", async () => {
  open(<GameNotice id={id} onClose={vi.fn()} onConfirm={vi.fn()} title="ゲーム" />, () => Response.json(list), () => problem(503, "UNAVAILABLE"));
  await screen.findByText("重要事項を取得できませんでした。");
  expect(screen.getByRole("button", { name: "確認した" })).toBeDisabled();
});

it("shows the notice before the game when the page is opened directly", async () => {
  open(<GamePlay id={revision} />, () => Response.json(list));
  await screen.findByRole("dialog");
  expect(screen.queryByText("ゲーム一覧へ戻る")).toBeNull();
  await waitFor(() => expect(screen.getByRole("button", { name: "確認した" })).toBeEnabled());
  fireEvent.click(screen.getByRole("button", { name: "確認した" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  await screen.findByText("ゲーム一覧へ戻る");
  expect(await screen.findByRole("link", { name: /ログイン/ })).toHaveAttribute("href", "/login?returnTo=" + encodeURIComponent("/game-gachas/" + revision));
});

it("keeps one exit while a direct visit loads, then hands control to the notice", async () => {
  let resolve!: (response: Response) => void;
  const pending = new Promise<Response>(done => { resolve = done; });
  open(<GamePlay id={id} />, () => Response.json(list), () => pending);
  expect(screen.getByRole("status")).toHaveTextContent("ゲームを準備しています");
  expect(screen.getByRole("link", { name: "ゲーム一覧へ戻る" })).toHaveAttribute("href", "/gachas?category=game");
  resolve(Response.json(detail));
  const dialog = await screen.findByRole("dialog");
  expect(screen.queryByText("ゲーム一覧へ戻る")).toBeNull();
  fireEvent.click(within(dialog).getByText("閉じる"));
  expect(push).toHaveBeenCalledWith("/gachas?category=game");
  expect(calls.map(call => call.url)).toEqual([root]);
});

it.each([GamePlay, GameHost])("keeps an exit for missing and invalid games in %s", async Component => {
  for (const value of [id, "invalid"]) {
    open(<Component id={value} />, () => Response.json(list), () => problem(404, "NOT_FOUND"));
    await screen.findByText("オリパが見つかりません");
    expect(screen.getByRole("link", { name: "ゲーム一覧へ戻る" })).toHaveAttribute("href", "/gachas?category=game");
    expect(screen.queryByRole("dialog")).toBeNull();
    cleanup();
  }
  expect(calls.map(call => call.url)).toEqual([root]);
});

it("retries a failed direct visit without fetching the notice twice and closes to the list", async () => {
  open(<GamePlay id={id} />, () => Response.json(list), () => details().length === 1
    ? problem(503, "UNAVAILABLE") : Response.json(detail));
  const retry = await screen.findByText("再読み込み");
  expect(screen.getByRole("link", { name: "ゲーム一覧へ戻る" })).toHaveAttribute("href", "/gachas?category=game");
  fireEvent.click(retry);
  await waitFor(() => expect(screen.getByRole("button", { name: "確認した" })).toBeEnabled());
  expect(details()).toHaveLength(2);
  fireEvent.keyDown(document, { key: "Escape" });
  expect(push).toHaveBeenCalledWith("/gachas?category=game");
});

it("passes ended games to the existing recovery host without a notice", async () => {
  open(<GamePlay id={id} />, () => Response.json(list), () => Response.json(fixture.ended));
  await screen.findByText(/販売終了前に回した結果/);
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("does not start a connection for an invalid parent", async () => {
  open(<GameHost id="invalid" />, () => Response.json(list));
  await screen.findByText("オリパが見つかりません");
  expect(calls).toHaveLength(0);
});

it.each(["", "https://cdn.example.test"])("limits game images to valid asset paths and allowed prefixes (%s)", base => {
  vi.stubEnv("NEXT_PUBLIC_ASSET_PUBLIC_BASE_URL", base);
  const path = prefix + "/content/assets/" + id;
  expect(resolveGameAsset(path)).toBe(path);
  expect(resolveAssetUrl(path)).toBe(base ? null : path);
  expect(resolveGameAsset("/gacha/ok.webp")).toBe(base + "/gacha/ok.webp");
  for (const value of [null, "//other.test/a", "https://other.test/a", path + "?x", path + "/extra", path + "%2F"]) {
    expect(resolveGameAsset(value)).toBeNull();
  }
});
