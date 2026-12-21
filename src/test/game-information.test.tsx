// @vitest-environment-options {"url":"https://ori-poke.com/"}
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PUBLIC_GAME_CATALOG_FIXTURES as fixture, PUBLIC_AUTH_FIXTURE } from "@oripa/storefront-testkit";
import { SessionProvider } from "@/components/auth/session-provider";
import { GameHost } from "@/components/catalog/game-host";
import { PublicClientProvider } from "@/components/catalog/public-client-provider";
import { createBrowserDrawClient, createBrowserPublicClient, type AuthClientAdapter } from "@/lib/platform";
import { resolveGameAsset, resolveAssetUrl } from "@/lib/asset-url";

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
const select = (value: number) => fireEvent.change(screen.getByRole("combobox"), { target: { value } });
const resume = () => fireEvent(document, new Event("visibilitychange"));
function guest(read: (url: string) => Response | Promise<Response>, parent = id) {
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return read(url);
  });
  const client = { getCurrentSession: async () => ({ data: PUBLIC_AUTH_FIXTURE.anonymous_session }) } as unknown as AuthClientAdapter;
  return render(<SessionProvider client={client}><PublicClientProvider>
    <GameHost id={parent} />
  </PublicClientProvider></SessionProvider>);
}

beforeEach(() => {
  calls.length = 0;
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

it.each([1, 11, 20])("renders %i bets with JST periods, literal text and the supplied precision", async size => {
  const bets = Array.from({ length: size }, (_, i) => ({ ...bet, betCoin: 1000 + i, actualReturn: {
    ...bet.actualReturn, startAt: "2025-12-27T15:00:00Z", endExclusive: "2026-01-03T15:00:00Z",
    displayPercent: i === 0 ? "119.0" : i === 1 ? "0.0" : null,
  } }));
  const text = "操作\n<script>説明</script>" + "長文".repeat(100);
  const view = guest(url => Response.json(url === root ? { ...detail, bets, howToPlay: text, importantNotes: "  " } : list));
  await screen.findByText("119.0%");
  expect(screen.getAllByText("12/28〜1/3 の実績")).toHaveLength(size);
  expect(screen.getAllByRole("option")).toHaveLength(size);
  if (size > 1) {
    expect(screen.getByText("0.0%")).toBeInTheDocument();
    expect(screen.getAllByText("—")).toHaveLength(size - 2);
  }
  expect(screen.getByText("遊び方").nextSibling?.textContent).toBe(text);
  expect(screen.queryByText("重要事項")).toBeNull();
  expect(view.container.querySelector("script,iframe")).toBeNull();
  expect(screen.getByRole("link", { name: /ログイン/ })).toHaveAttribute("href", "/login?returnTo=" + encodeURIComponent("/game-gachas/" + id));
  await screen.findByText("初版");
  expect(calls).toHaveLength(2);
  expect(calls.every(c => c.init.credentials === "omit")).toBe(true);
});

it("uses only the selected public bet, respects hidden and empty, and preserves API order at 200 prizes", async () => {
  const prizes = Array.from({ length: 200 }, (_, i) => ({ ...prize, name: "賞品" + i, gradeLabel: i ? null : "PSA10",
    rank: (i % 6) + 1, probability: "secret-chance" }));
  const view = guest(url => Response.json(url === root ? detail : lists().length === 1
    ? { ...list, prizes } : lists().length === 2 ? fixture.hidden : { ...list, prizes: [] }));
  await screen.findByText("賞品199");
  expect([...view.container.querySelectorAll(".game-prizes strong")].map(el => el.textContent)).toEqual(prizes.map(p => p.name));
  expect(screen.getAllByText("PSA10")).toHaveLength(1);
  expect(view.container.innerHTML).not.toContain("secret-chance");
  select(2000);
  await screen.findByText("この段の一覧は公開していません");
  expect(screen.queryByText("賞品199")).toBeNull();
  select(3000);
  expect(lists()).toHaveLength(2);
  select(1000);
  await screen.findByText("表示できる景品はありません。");
});

it.each(["success", "failure", "conflict"])("ignores late A after A-B-A (%s)", async outcome => {
  let release!: (response: Response) => void;
  guest(url => url === root ? Response.json(detail) : lists().length === 1 ? new Promise(ok => { release = ok; })
    : Response.json(lists().length === 2 ? fixture.hidden : list));
  await waitFor(() => expect(lists()).toHaveLength(1));
  select(2000);
  await screen.findByText("この段の一覧は公開していません");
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
  guest(url => url === root ? Response.json(details().length === 1 ? detail :
    { ...detail, publicationRevisionId: next, stateVersion: 2, bets: [detail.bets[1]] })
    : lists().length === 1 ? problem(status, status === 409 ? "GAME_REVISION_CHANGED" : "NOT_FOUND")
    : Response.json({ ...list, publicationRevisionId: next, betCoin: 2000 }));
  await screen.findByText("初版");
  expect(lists()[1]!.url).toBe(root + "/lineups?betCoin=2000&publicationRevisionId=" + next);
  expect(screen.getByRole("combobox")).toHaveValue("2000");
});

it.each([409, 422])("stops repeated lineup errors for %i", async status => {
  guest(url => url === root ? Response.json(detail) : problem(status, status === 409 ? "GAME_REVISION_CHANGED" : "INVALID_GAME_INPUT"));
  await screen.findByText("排出リストを再読み込み");
  await waitFor(() => expect(lists()).toHaveLength(status === 409 ? 2 : 1));
  expect(details()).toHaveLength(status === 409 ? 2 : 1);
});

it.each([{ betCoin: 2000 }, { publicationRevisionId: id }])("rejects returned scope mismatch %#", async mismatch => {
  guest(url => Response.json(url === root ? detail : { ...list, ...mismatch }));
  await screen.findByText("排出リストを再読み込み");
  expect(screen.queryByText("初版")).toBeNull();
});

it("updates same-version rates, rejects late prizes after end, and clears the parent on 404", async () => {
  let release!: (response: Response) => void;
  guest(url => {
    if (url !== root) return lists().length === 1 ? Response.json(list) : new Promise(ok => { release = ok; });
    if (details().length === 4) return problem(404, "NOT_FOUND");
    return Response.json(details().length === 1 ? detail : details().length === 3 ? fixture.ended :
      { ...detail, bets: [{ ...bet, actualReturn: { ...bet.actualReturn, displayPercent: "110.2" } }] });
  });
  await screen.findByText("初版");
  resume();
  await screen.findByText("110.2%");
  await waitFor(() => expect(lists()).toHaveLength(2));
  resume();
  await screen.findByText(/販売を終了しました/);
  await act(async () => release(Response.json(list)));
  expect(screen.queryByText("初版")).toBeNull();
  expect(screen.queryByText("実績還元率")).toBeNull();
  resume();
  await screen.findByText("オリパが見つかりません");
  expect(screen.queryByText(/販売を終了しました/)).toBeNull();
});

it("does not start a connection for an invalid parent", async () => {
  guest(() => Response.json(detail), "invalid");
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
