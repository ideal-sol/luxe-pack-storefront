// @vitest-environment-options {"url":"https://ori-poke.com/"}
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PUBLIC_GAME_CATALOG_FIXTURES as catalog, PUBLIC_GAME_FIXTURES as fixture } from "@oripa/storefront-testkit";
import { USER_XSRF_COOKIE } from "@oripa/storefront-client/browser";
import { GameConnection, initial, acceptsLineup, type Surface, type View } from "@/lib/game/connection";
import { gameOrigin, receive, translate, validPath } from "@/lib/game/protocol";
import { readFileSync } from "node:fs";
import contract from "../../vendor/oripa/GAMECAT-20261219/public.openapi.json";
import { SESSION_ACCESS_REJECTED } from "@/lib/platform/browser-client";

const id = "00000000-0000-4000-8000-000000000001";
const origin = "https://game.ori-poke.com";
const session = fixture.session;
const detail = catalog.detail;
const { playerKey } = session;
const { spinRequestId, roundId } = fixture.playing;
const ready = { type: "ready", version: session.gameVersion, interfaceVersions: [1] };
const spin = { type: "spinRequest", playerKey, requestId: spinRequestId, betCoin: 1000 };
const query = { type: "roundStatusRequest", playerKey, spinRequestId, requestId: "query-0001" } as const;
const end = { type: "roundEnd", playerKey, requestId: "ending-01", spinRequestId, roundId, multiplier: 0.1, winCoin: 100 };
const action = { type: "cardAction", playerKey, requestId: "action-01", spinRequestId, roundId, action: "convert" };
const balance = { type: "balanceRequest", requestId: "balance-01" };
const recovery = { ...session, stateVersion: 2, publicState: "ended", mode: "recovery" };
const json = (body: unknown, status = 200) => Response.json(body, { status });
const delayed = <T,>(value: T, ms: number) => new Promise<T>(resolve => setTimeout(() => resolve(value), ms));
const tick = (ms = 0) => vi.advanceTimersByTimeAsync(ms);
const calls: { path: string; init: RequestInit }[] = [];
const queue = new Map<string, (() => Response | Promise<Response>)[]>();
const surface: Surface = {};
let currentMember: string | undefined;
const identity = (id: string) => ({ authenticated: true, user: { id } });
let view: View;
let host: GameConnection;
const mount = document.createElement("div");
const sent = vi.fn();
const reject = vi.fn();

function plan(path: string, ...items: unknown[]) {
  queue.set(path, items.map(item => typeof item === "function" ? item as () => Promise<Response>
    : () => item instanceof Response ? item : json(item)));
}
function count(path: string) { return calls.filter(c => c.path === path).length; }
function types() { return sent.mock.calls.map(([data]) => data.type); }
function last() { return sent.mock.calls.at(-1)?.[0]; }
function emit(data: unknown, from = origin, source = surface.frame!.node.contentWindow) {
  window.dispatchEvent(new MessageEvent("message", { data, origin: from, source }));
}
async function start(member = true) {
  host = new GameConnection(id, member, mount, surface, v => { view = v; });
  host.start();
  await tick();
}
async function connect() {
  await start();
  vi.spyOn(surface.frame!.node.contentWindow!, "postMessage").mockImplementation(sent);
  emit(ready);
  expect(last()).toMatchObject({ type: "init", playerKey, interfaceVersion: 1 });
  expect(sent.mock.calls[0]![1]).toBe(origin);
  sent.mockClear();
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", window.location.origin);
  vi.stubEnv("NEXT_PUBLIC_GAME_ORIGIN", origin);
  vi.stubEnv("NEXT_PUBLIC_PLATFORM_API_BASE_URL", imageBase);
  vi.stubEnv("NEXT_PUBLIC_ASSET_PUBLIC_BASE_URL", "https://storefront.example.test");
  document.cookie = USER_XSRF_COOKIE + "=" + "a".repeat(64) + "; Path=/; Secure";
  vi.spyOn(console, "warn").mockImplementation(() => {});
  view = initial;
  window.addEventListener(SESSION_ACCESS_REJECTED, reject);
  document.body.append(mount);
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    const path = url.split("/").at(-1)!;
    calls.push({ path, init });
    if (currentMember && url.endsWith("/auth/session")) {
      return queue.get("identity")?.shift()?.() ?? json(identity(currentMember));
    }
    if (currentMember && path === "balance") {
      const owner = currentMember === "B" ? memberB : currentMember === "C" ? memberC : session;
      const key = new Headers(init.headers).get("X-Game-Player-Key");
      if (!url.endsWith("/game-gachas/" + id + "/balance") || key !== owner.playerKey) {
        return json({ outcome: "error", code: "PLAYER_MISMATCH", message: "会員が変わりました" });
      }
      return queue.get(path)?.shift()?.() ?? json({ outcome: "balance", playerKey: owner.playerKey,
        balanceCoin: owner.balanceCoin, balanceSeq: owner.balanceSeq + 1 });
    }
    const next = (path === "session" && !url.endsWith("/auth/session") && queue.has("game-session")
      ? queue.get("game-session") : queue.get(path))?.shift();
    if (next) return next();
    if (url.endsWith("/auth/session")) return json({});
    return json(path === id ? detail : path === "session" ? session : path === "balance" ?
      { ...fixture.balance, playerKey } : path === "end" ? fixture.choosing : path === "card-action" ?
      fixture.converted : fixture.playing);
  });
});
afterEach(() => {
  host?.dispose();
  window.removeEventListener(SESSION_ACCESS_REJECTED, reject);
  mount.replaceChildren();
  mount.remove();
  delete surface.frame;
  delete surface.previous;
  delete surface.candidate;
  delete surface.reconfirming;
  currentMember = undefined;
  calls.length = 0;
  queue.clear();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

it("uses a raw path and the exact origin pair", () => {
  expect(validPath("mine/2026-12-17.4")).toBe(true);
  for (const path of ["a/.", "a/..", "a", "a/b/c", "a//b", "/a/b", "https://x/y", "a/b?x", "a/b#x",
    "a/%2e", "a/b%2fc", "a/b\\x", "a/" + "a".repeat(33)]) expect(validPath(path)).toBe(false);
  expect(gameOrigin()).toBe(origin);
  for (const other of ["https://game.luxe-pack.biz", "http://localhost:3872", "", origin + "/"]) {
    vi.stubEnv("NEXT_PUBLIC_GAME_ORIGIN", other);
    expect(gameOrigin()).toBeNull();
  }
  vi.stubEnv("NEXT_PUBLIC_GAME_ORIGIN", origin);
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://test.luxe-pack.biz");
  expect(gameOrigin()).toBeNull();
  expect(receive({ ...spin, requestId: "x" })).toBeNull();
  expect(receive({ ...query, roundId: null })).toBeNull();
});

it("does not preload, connect twice or call a member operation for guests", async () => {
  const first = new GameConnection(id, true, mount, surface, vi.fn());
  first.start();
  first.dispose();
  await start(false);
  expect(view.status).toBe("guest");
  expect(calls.map(c => c.path)).toEqual([id]);
  expect(calls[0]?.init.credentials).toBe("omit");
  expect(mount.childElementCount).toBe(0);
});

it("ignores pre-init traffic, wrong source, wrong origin, incompatible ready and malformed messages", async () => {
  await start();
  vi.spyOn(surface.frame!.node.contentWindow!, "postMessage").mockImplementation(sent);
  emit(spin);
  emit(ready, origin, window);
  emit(ready, "https://example.org");
  emit({ ...ready, interfaceVersions: [2] });
  emit(spin);
  expect(sent).not.toHaveBeenCalled();
  emit({ ...ready, version: "changed" });
  await tick();
  expect(last().type).toBe("init");
  emit({ type: "resize", height: -1 });
  expect(surface.frame!.node.style.height).toBe("320px");
  emit({ type: "resize", height: 9999 });
  emit({ type: "resize", height: 100.5 });
  expect(surface.frame!.node.style.height).toBe("2400px");
  expect(count("spins")).toBe(0);
});

it("rejects all twelve invalid endings without ACK, mutation or logging raw data, then accepts H1", async () => {
  await connect();
  const before = view;
  const loop: Record<string, unknown> = {};
  loop.self = loop;
  const invalid: unknown[] = ["requestId", "spinRequestId", "roundId", "playerKey", "multiplier", "winCoin"]
    .map(k => Object.fromEntries(Object.entries(end).filter(([name]) => name !== k)));
  for (const patch of [{ winCoin: "100" }, { multiplier: null }, { roundId: "" }, { winCoin: 0.5 },
    { winCoin: 100n }, { roundId: loop }]) invalid.push({ ...end, ...patch });
  vi.mocked(console.warn).mockImplementation(() => { throw Error("log offline"); });
  for (const data of invalid) emit(data);
  emit({ type: "unknown" });
  emit({ ...end, multiplier: Infinity });
  await tick();
  expect(console.warn).toHaveBeenCalledTimes(14);
  expect(sent).not.toHaveBeenCalled();
  expect(calls).toHaveLength(2);
  expect(view).toBe(before);
  plan("end", { ...fixture.choosing, convertAllowed: false });
  emit({ ...end, winCoin: 101 });
  expect(types()).toEqual(["roundEndAck"]);
  await tick();
  expect(types()).toEqual(["roundEndAck", "cardResult"]);
  expect(last().convertAllowed).toBe(false);
  expect(JSON.parse(String(calls.at(-1)?.init.body))).toEqual({ playerKey, spinRequestId, multiplier: 0.1, winCoin: 101 });
});

it("answers status in order, keeps the original spin ID and projects only allowed fields", async () => {
  await connect();
  plan("status", () => delayed(json(fixture.choosing), 400), { ...fixture.playing, privateField: true });
  emit(query);
  await tick();
  emit({ ...query, requestId: "query-0002" });
  await tick(500);
  expect(types()).toEqual(["spinResult", "balanceUpdate"]);
  expect(sent.mock.calls[0]![0]).toMatchObject({ spinRequestId, requestId: "query-0002", roundId });
  expect(sent.mock.calls[0]![0]).not.toHaveProperty("privateField");
  expect(last()).not.toHaveProperty("requestId");
  expect(count("status")).toBe(2);
});

it("sends paired balances, independent action and current prize state, and filters images", async () => {
  await connect();
  plan("end", { ...fixture.choosing, card: { ...fixture.choosing.card, imageUrl: "https://wrong.example/p.png" } });
  emit(end);
  await tick();
  expect(last().card.imageUrl).toBe("");
  plan("card-action", { ...fixture.kept, action: "keep", prizeStatus: "converted" },
    { ...fixture.converted, balanceSeq: undefined, balanceCoin: undefined });
  emit(action);
  await tick();
  expect(last()).toMatchObject({ type: "cardActionAck", action: "keep", prizeStatus: "converted" });
  emit(action);
  await tick();
  expect(last()).not.toHaveProperty("balanceCoin");
  expect(count("balance")).toBe(0);
  emit(balance);
  await tick();
  expect(last()).toMatchObject({ type: "balanceUpdate", requestId: balance.requestId, playerKey });
});

it("refreshes the wallet only for verified commits, including recovery after lost responses", async () => {
  await connect();
  const refresh = vi.fn();
  const listener = new AbortController();
  document.addEventListener("storefront:wallet-refresh", refresh, { signal: listener.signal });
  try {
    const lost = () => Promise.reject(new Error("response lost"));
    plan("spins", lost);
    plan("status", { ...fixture.playing, spinRequestId: "unrelated" },
      { outcome: "error", code: "RESULT_PENDING", spinRequestId, message: "確認中" }, fixture.playing,
      { ...fixture.converted, balanceCoin: undefined, balanceSeq: undefined });
    for (const request of [spin, query, query]) {
      emit(request);
      await tick();
      expect(refresh).not.toHaveBeenCalled();
    }
    emit(query);
    await tick();
    expect(refresh).toHaveBeenCalledOnce();
    plan("card-action", fixture.kept, { ...fixture.kept, prizeStatus: "converted" },
      { ...fixture.converted, action: null }, { ...fixture.converted, roundPhase: "choosing" },
      { outcome: "error", code: "CONVERT_FAILED", spinRequestId, roundId, message: "失敗" }, lost);
    for (const request of [end, { ...action, action: "keep" }, action, action, action, action, action]) {
      emit(request);
      await tick();
      expect(refresh).toHaveBeenCalledOnce();
    }
    emit(query);
    await tick();
    expect(refresh).toHaveBeenCalledTimes(2);
    plan("card-action", () => delayed(json(fixture.converted), 100));
    emit(action);
    await tick();
    host.dispose();
    await tick(100);
    expect(refresh).toHaveBeenCalledTimes(2);
  } finally {
    listener.abort();
  }
});

it("refreshes after BET_UNAVAILABLE and keeps SMS outside the frame", async () => {
  await connect();
  plan("spins", { outcome: "error", spinRequestId, code: "BET_UNAVAILABLE", message: "更新" });
  emit(spin);
  await tick();
  expect(types()).toEqual(["error", "init"]);
  plan("card-action", { outcome: "error", spinRequestId, roundId, code: "SMS_REQUIRED", message: "認証" });
  emit(action);
  await tick();
  expect(last().code).toBe("SMS_REQUIRED");
  expect(view.sms).toBe(true);
});

it("keeps the total deadline across CSRF and body parsing with no late result", async () => {
  await connect();
  plan("session", () => delayed(json({}), 5000));
  plan("spins", () => Object.assign(json({}), { json: () => delayed(fixture.playing, 2500) }));
  emit(spin);
  await tick(6999);
  expect(sent).not.toHaveBeenCalled();
  await tick(1);
  expect(last()).toMatchObject({ type: "error", code: "RESULT_PENDING", spinRequestId });
  await tick(3000);
  expect(count("spins")).toBe(1);
  expect(sent).toHaveBeenCalledTimes(1);
});

it.each([true, false])("reinitializes CSRF once with the same key, repeat refusal %s", async twice => {
  await connect();
  const csrf = () => json({ code: "CSRF_TOKEN_MISMATCH" }, 403);
  plan("spins", csrf(), twice ? csrf() : fixture.playing);
  emit(spin);
  await tick(100);
  expect(calls.map(c => c.path)).toEqual([id, "session", "session", "spins", "session", "spins"]);
  for (const call of calls.filter(c => c.path === "spins")) {
    const headers = new Headers(call.init.headers);
    expect(headers.get("Idempotency-Key")).toBe("game-spin:" + spinRequestId);
    expect(headers.get("X-Oripa-Client-Version")).toBe("2.0.0-alpha.64");
  }
  expect(types()).toEqual(twice ? ["error"] : ["spinResult", "balanceUpdate"]);
  expect(reject).not.toHaveBeenCalled();
});

it.each([429, 500, 502, 503, 504, 418, 201, 200])("maps HTTP %s or invalid HTML to a pending result", async status => {
  await connect();
  plan("end", new Response("<html>offline</html>", { status }));
  emit(end);
  await tick();
  expect(types()).toEqual(["roundEndAck", "error"]);
  expect(last()).toMatchObject({ code: "RESULT_PENDING", requestId: end.requestId, spinRequestId, roundId });
  expect(last().message.length).toBeGreaterThan(0);
  expect(count("end")).toBe(1);
});

it.each([401,403])("sends a correlated login error before discarding the frame on %i", async status => {
  await connect();
  plan("end", json({}, status));
  emit(end);
  await tick(100);
  expect(types()).toEqual(["roundEndAck", "error"]);
  expect(last()).toMatchObject({ requestId: end.requestId, spinRequestId, roundId, code: "LOGIN_REQUIRED" });
  expect(reject).toHaveBeenCalledOnce();
  expect(surface.frame).toBeUndefined();
  expect(view.status).toBe("guest");
});

it("isolates 422 by contents and generation, drops stale auth, forwards late player unchanged", async () => {
  await connect();
  plan("card-action", json({}, 422), fixture.kept);
  emit(action);
  await tick();
  emit(action);
  await tick();
  expect(count("card-action")).toBe(1);
  expect(last().code).toBe("RESULT_PENDING");
  emit({ ...action, action: "keep" });
  await tick();
  expect(count("card-action")).toBe(2);
  plan("spins", () => delayed(json({}, 401), 2000));
  emit(spin);
  await tick();
  host.dispose();
  plan("session", { ...session, playerKey: "second", balanceCoin: 12 });
  await start();
  expect(last()).toMatchObject({ type: "init", playerKey: "second", balanceCoin: 12 });
  sent.mockClear();
  await tick(17000);
  expect(sent).not.toHaveBeenCalled();
  expect(reject).not.toHaveBeenCalled();
  expect(count("spins")).toBe(1);
  const mismatch = { outcome: "error", code: "PLAYER_MISMATCH", message: "別の会員", spinRequestId, roundId,
    balanceCoin: 12, balanceSeq: 4, prizeStatus: "held" };
  plan("card-action", mismatch);
  emit(action);
  await tick();
  expect(count("card-action")).toBe(3);
  expect(JSON.parse(String(calls.at(-1)?.init.body)).playerKey).toBe(playerKey);
  expect(last()).toEqual({ type: "error", code: "PLAYER_MISMATCH", message: "別の会員", requestId: action.requestId, spinRequestId, roundId });
  plan("end", mismatch);
  emit(end);
  await tick();
  expect(types().slice(-2)).toEqual(["roundEndAck", "error"]);
  host.dispose();
  await start(false);
  expect(mount.childElementCount).toBe(0);
});

it("adopts the highest version before same-kind sequence and invalidates outstanding lineups", async () => {
  await connect();
  const previous = view.current!;
  expect(acceptsLineup(view, previous)).toBe(true);
  const node = surface.frame!.node;
  plan("session", () => delayed(json({ ...recovery, gamePath: "other/v2", interfaceVersions: [2] }), 500),
    { ...session, balanceSeq: 2, balanceCoin: 8800 });
  plan(id, () => delayed(json({ ...detail, stateVersion: 2, publicState: "ended" }), 200));
  emit(ready);
  emit(ready);
  await tick(100);
  expect(last().balanceCoin).toBe(8800);
  await tick(400);
  expect(view.ended).toBe(true);
  expect(acceptsLineup(view, previous)).toBe(false);
  expect(last().bets[0].available).toBe(false);
  expect(last().balanceCoin).toBe(8800);
  expect(surface.frame!.node).toBe(node);
  await tick(200);
  expect(view.detail?.publicState).toBe("ended");
});

it("catches up detail 10, session 11, detail 12 with only the old side requested again", async () => {
  plan(id, { ...detail, stateVersion: 10 }, { ...detail, stateVersion: 12, publicState: "paused" });
  plan("session", { ...session, stateVersion: 11 }, { ...session, stateVersion: 12, publicState: "paused",
    bets: session.bets.map(b => ({ ...b, available: false })) });
  await connect();
  expect(calls.map(c => c.path)).toEqual([id, "session", id, "session"]);
  expect(view.detail?.publicState).toBe("paused");
  expect(view.current?.stateVersion).toBe(12);
  plan("session", { ...session, stateVersion: 13 });
  plan(id, { ...detail, stateVersion: 13 });
  document.dispatchEvent(new Event("visibilitychange"));
  await tick();
  expect(view.detail?.publicState).toBe("selling");
  expect(count("balance")).toBe(1);
});

it("refetches both sides of an equal-version conflict and rejects older data", async () => {
  plan(id, { ...detail, stateVersion: 10 }, { ...detail, stateVersion: 9 }, { ...detail, stateVersion: 10 });
  plan("session", { ...session, stateVersion: 10, publicState: "paused" }, { ...session, stateVersion: 10 });
  await connect();
  expect(count(id)).toBe(3);
  expect(count("session")).toBe(2);
  expect(view.current?.stateVersion).toBe(10);
});

it("bounds repeated state drift to three correction reads then five spaced reconnects", async () => {
  plan(id, ...Array.from({ length: 10 }, (_,i) => ({ ...detail, stateVersion: i*2+1 })));
  plan("session", ...Array.from({ length: 10 }, (_,i) => ({ ...session, stateVersion: i*2+2 })));
  await start();
  expect(calls).toHaveLength(5);
  await tick(9999);
  expect(calls).toHaveLength(5);
  await tick(140001);
  expect(calls).toHaveLength(10);
  expect(view.status).toBe("failed");
  await tick(600000);
  expect(calls).toHaveLength(10);
});

it("keeps recovery active through failed detail retry exhaustion and manual detail retry", async () => {
  plan("session", recovery);
  plan(id, () => delayed(json({}, 503), 6000), ...Array.from({ length: 5 }, () => json({}, 503)),
    { ...detail, publicState: "ended", stateVersion: 2 });
  await connect();
  expect(view.ended).toBe(true);
  const frame = surface.frame;
  await tick(156000);
  expect(view.status).toBe("failed");
  expect(count(id)).toBe(6);
  expect(count("session")).toBe(1);
  emit(query);
  await tick();
  expect(types()).toEqual(["spinResult", "balanceUpdate"]);
  emit(action);
  await tick();
  expect(last().type).toBe("cardActionAck");
  host.retry();
  await tick();
  expect(count(id)).toBe(7);
  expect(view.status).toBe("active");
  expect(frame).toBe(surface.frame);
  expect(view.ended).toBe(true);
});

it("has one retry schedule for overlapping triggers and stops on logout", async () => {
  await connect();
  plan("session", json({}, 503), json({}, 503));
  emit(ready);
  await tick();
  emit(ready);
  document.dispatchEvent(new Event("visibilitychange"));
  await tick(9999);
  expect(count("session")).toBe(2);
  await tick(1);
  expect(count("session")).toBe(3);
  host.dispose();
  await tick(60000);
  expect(count("session")).toBe(3);
});

it.each([422,503])("gives a manual retry on initial session failure %i with no fabricated error", async status => {
  plan("session", json({}, status));
  await start();
  expect(view.status).toBe("failed");
  expect(count("session")).toBe(1);
  expect(mount.childElementCount).toBe(0);
  host.retry();
  await tick();
  expect(count("session")).toBe(2);
  expect(mount.childElementCount).toBe(1);
});

it("does not implicitly retry detail or display an unpublished parent", async () => {
  plan(id, json({}, 503), Response.json({ status: 404, type: "about:blank", title: "Missing", code: "NOT_FOUND",
    request_id: "request-404", retryable: false }, { status: 404, headers: { "content-type": "application/problem+json" } }));
  await start(false);
  await tick(8000);
  expect(count(id)).toBe(1);
  host.retry();
  await tick();
  expect(view.status).toBe("missing");
  expect(mount.childElementCount).toBe(0);
});

it("does not use a wrong spin, half balance pair, unknown outcome or malformed ranks", async () => {
  await connect();
  plan("spins", { ...fixture.playing, spinRequestId: "wrong-id" }, { ...fixture.playing, balanceSeq: undefined },
    { ...fixture.playing, outcome: "other" }, { ...fixture.playing, ranks: [] });
  for (let i=0; i<4; i++) {
    emit(spin);
    await tick();
    expect(last()).toMatchObject({ type: "error", code: "RESULT_PENDING" });
  }
  expect(count("spins")).toBe(4);
});

it("does not lose a refresh when the latest request returns lower than the displayed version", async () => {
  await connect();
  plan("session", { ...session, stateVersion: 2 }, session, { ...session, stateVersion: 2, balanceSeq: 3, balanceCoin: 75 });
  plan(id, { ...detail, stateVersion: 2 });
  emit(ready);
  await tick();
  emit(ready);
  await tick();
  expect(view.detail?.stateVersion).toBe(2);
  expect(last()).toMatchObject({ type: "init", balanceSeq: 3, balanceCoin: 75 });
  expect(count("session")).toBe(4);
});

it("keeps the latest same-state bets when an earlier request arrives last", async () => {
  await connect();
  const full = Array.from({ length: 20 }, (_, i) => ({ ...session.bets[0]!, betCoin: i+1 }));
  plan("session", () => delayed(json(session), 300), { ...session, bets: full });
  emit(ready);
  emit(ready);
  await tick(300);
  expect(sent).toHaveBeenCalledTimes(1);
  expect(last().bets).toHaveLength(20);
});

it("preserves versioned balances when a conversion overtakes an older read", async () => {
  await connect();
  plan("balance", () => delayed(json({ outcome: "balance", playerKey, balanceCoin: 9000, balanceSeq: 2 }), 400));
  plan("card-action", { ...fixture.converted, balanceCoin: 9100, balanceSeq: 3 });
  emit(balance);
  emit(action);
  await tick(500);
  expect(types()).toEqual(["cardActionAck", "balanceUpdate"]);
  expect(last()).toMatchObject({ requestId: balance.requestId, balanceSeq: 2, balanceCoin: 9000 });
  emit(ready);
  await tick();
  expect(last()).toMatchObject({ type: "init", balanceSeq: 3, balanceCoin: 9100 });
});

it.each(["ROUND_EXPIRED", "ROUND_NOT_FOUND", "REQUEST_MISMATCH", "RESULT_PENDING",
  "INSUFFICIENT_BALANCE", "CONVERT_FAILED", "NOT_ELIGIBLE"])("preserves %s with correlated IDs", async code => {
  await connect();
  plan("status", { outcome: "error", code, message: "結果はお問い合わせください。", spinRequestId, roundId });
  emit(query);
  await tick();
  expect(last()).toEqual({ type: "error", requestId: query.requestId, code, message: "結果はお問い合わせください。", spinRequestId, roundId });
});

it("rejects miscorrelated API responses and supports an in-flight action with a null result", async () => {
  await connect();
  plan("status", { ...fixture.choosing, roundId: id });
  emit({ ...query, roundId });
  await tick();
  expect(last()).toMatchObject({ code: "RESULT_PENDING", roundId });
  plan("card-action", { ...fixture.kept, roundPhase: "playing", action: null },
    { ...fixture.kept, prizeStatus: "converted", action: null }, { ...fixture.kept, prizeStatus: "held", action: null });
  for (const phase of ["playing", "ended", "ended"]) {
    emit(action);
    await tick();
    expect(last()).toMatchObject({ type: "cardActionAck", roundPhase: phase, action: null });
  }
});

it("isolates CSRF timeout, response loss and failed unsolicited reads", async () => {
  await connect();
  plan("session", () => delayed(json({}), 7100));
  emit(spin);
  await tick(8000);
  expect(count("spins")).toBe(0);
  expect(last().code).toBe("RESULT_PENDING");
  plan("spins", () => Promise.reject(new Error("response lost")));
  emit(spin);
  await tick();
  expect(count("spins")).toBe(1);
  expect(last().code).toBe("RESULT_PENDING");
  sent.mockClear();
  plan("balance", json({}, 503));
  document.dispatchEvent(new Event("visibilitychange"));
  await tick();
  expect(types()).toEqual(["init"]);
  host.dispose();
  plan("session", session);
  await start();
  expect(last().type).toBe("init");
});

const ended = { ...detail, publicState: "ended", stateVersion: 2 };
const unavailable = () => json({}, 503);
const resume = () => document.dispatchEvent(new Event("visibilitychange"));

it.each([0, 50])("retires the old member before rechecking auth with a balance delay of %i", async delay => {
  const refresh = vi.fn();
  const next = { ...session, playerKey: "second", balanceCoin: 1200, balanceSeq: 1 };
  plan("game-session", { ...session, balanceCoin: 9000, balanceSeq: 89 }, () => delayed(json(next), 25), next);
  const attach = async (member: string) => {
    currentMember = member;
    host = new GameConnection(id, true, mount, surface, v => { view = v; }, { member, refresh });
    host.start();
    await tick();
  };
  await attach("A");
  const frame = surface.frame!;
  vi.spyOn(frame.node.contentWindow!, "postMessage").mockImplementation(sent);
  emit(ready);
  expect(frame.ready).toBe(true);
  plan("spins", { outcome: "error", spinRequestId, message: "確認", code: "SMS_REQUIRED" });
  emit(spin);
  await tick();
  expect(view.sms).toBe(true);
  plan("balance", () => delayed(json({ ...fixture.balance, playerKey, balanceSeq: 90 }), 400),
    () => delayed(json({ outcome: "error", code: "PLAYER_MISMATCH", message: "確認" }), delay));
  plan("status", () => delayed(json(fixture.choosing), 500));
  plan("end", () => delayed(json({}, 401), 600));
  emit(balance);
  emit(query);
  emit(end);
  await tick();
  sent.mockClear();
  resume();
  await tick(60);
  expect(frame.node.hidden).toBe(true);
  expect(refresh).toHaveBeenCalledOnce();
  expect(view.sms).toBe(false);
  expect(sent).not.toHaveBeenCalled();
  const loadedUrl = frame.node.src;
  await attach("B");
  expect(frame.node.src).toBe(loadedUrl);
  expect(frame.node.hidden).toBe(true);
  expect(frame.ready).toBe(false);
  expect(sent).not.toHaveBeenCalled();
  vi.spyOn(frame.node.contentWindow!, "postMessage").mockImplementation(sent);
  emit(ready);
  await tick(160000);
  expect(types()).toEqual(["init"]);
  expect(last()).toMatchObject({ playerKey: "second", balanceCoin: 1200, balanceSeq: 2 });
  expect(reject).not.toHaveBeenCalled();
  expect(count("session")).toBe(8); // includes A and B's pre-init identity reads
  expect(surface.frame).toBe(frame);

  // A valid pre-switch spin delivered late by the same window retains A's
  // identifiers. No B-specific fields may cross back with the rejection.
  plan("spins", { outcome: "error", code: "PLAYER_MISMATCH", message: "別の会員", spinRequestId,
    balanceCoin: 1200, balanceSeq: 1, prizeStatus: "held", roundId });
  emit(spin);
  await tick();
  expect(JSON.parse(String(calls.at(-1)?.init.body))).toEqual({ playerKey, spinRequestId, betCoin: spin.betCoin });
  expect(last()).toEqual({ type: "error", requestId: spinRequestId, spinRequestId,
    code: "PLAYER_MISMATCH", message: "別の会員" });
  expect(refresh).toHaveBeenCalledOnce();
});

it("fails closed if parent authentication still identifies the old member", async () => {
  const refresh = vi.fn();
  const attach = async () => {
    currentMember = "A";
    host = new GameConnection(id, true, mount, surface, v => { view = v; }, { member: "A", refresh });
    host.start();
    await tick();
  };
  plan("session", session, ...Array(2).fill({ ...session, playerKey: "second" }));
  await attach();
  vi.spyOn(surface.frame!.node.contentWindow!, "postMessage").mockImplementation(sent);
  emit(ready);
  emit(ready);
  await tick();
  expect(refresh).toHaveBeenCalledOnce();
  await attach();
  await tick(160000);
  expect(refresh).toHaveBeenCalledOnce();
  expect(view.status).toBe("failed");
  expect(surface.frame!.node.hidden).toBe(true);
  expect(types()).toEqual(["init"]);
  host.retry();
  expect(refresh).toHaveBeenCalledTimes(2);
  await attach();
  expect(last()).toMatchObject({ playerKey });
  expect(surface.frame!.node.hidden).toBe(false);
});

it.each(["end", "status"])("preserves the configured CDN and blocks untrusted images on %s", async path => {
  await connect();
  const cdn = "https://storefront.example.test/gacha/card.png";
  for (const imageUrl of [cdn, cdn.replace("https:", "http:"), cdn.replace(".test/", ".test.example/"),
    cdn.replace("//", "//user@"), cdn.replace(".test/", ".test:8443/"), cdn + "?", cdn + "#",
    cdn.replace("/gacha/", "/x/../gacha/"), cdn.replace("/gacha/", "/%2e%2e/gacha/")]) {
    plan(path, { ...fixture.choosing, card: { ...fixture.choosing.card, imageUrl } });
    emit(path === "end" ? end : query);
    await tick();
    expect(last()).toMatchObject({ type: "cardResult", card: { imageUrl: imageUrl === cdn ? cdn : "" } });
    if (imageUrl !== cdn) expect(console.warn).toHaveBeenLastCalledWith("[game]", "blocked image");
  }
});

it.each([1000, 11000])("reconnects recovery while detail waits or is in flight at %i ms", async at => {
  plan("session", recovery, { ...recovery, balanceCoin: 75, balanceSeq: 3 });
  plan(id, unavailable, () => delayed(json(ended), 2500));
  await connect();
  await tick(at);
  emit(ready);
  resume();
  await tick(100);
  const init = sent.mock.calls.find(([m]) => m.type === "init")?.[0];
  expect(init).toMatchObject({ type: "init", balanceCoin: 75, balanceSeq: 3 });
  expect(init.bets.every((b: { available: boolean }) => !b.available)).toBe(true);
  await tick(150000);
  expect(view.detail?.publicState).toBe("ended");
  expect(count(id)).toBe(2);
  expect(count("session")).toBe(2);
  expect(types().filter(t => t === "init")).toHaveLength(1);
});

it("records ready at retry exhaustion without opening a second loop", async () => {
  plan("session", recovery, recovery);
  plan(id, ...Array(6).fill(unavailable), ended);
  await connect();
  await tick(150000);
  emit(ready);
  resume();
  await tick(160000);
  expect(view.status).toBe("failed");
  expect(count("session")).toBe(1);
  host.retry();
  await tick();
  expect(count("session")).toBe(2);
  expect(count(id)).toBe(7);
  expect(last().type).toBe("init");
  expect(view.ended).toBe(true);
});

it.each(["visible", "ready", "bet", "retry", "conflict", "recovery"])("requires a manual session after 422 on %s", async trigger => {
  const recovering = trigger === "recovery";
  if (recovering) {
    plan("session", recovery);
    plan(id, unavailable, ended);
  }
  await connect();
  const invalid = json({}, 422);
  plan("game-session", ...(trigger === "retry" ? [unavailable] : trigger === "conflict"
    ? [{ ...session, stateVersion: 2, publicState: "paused" }] : []), invalid);
  if (trigger === "conflict") plan(id, { ...detail, stateVersion: 3 });
  if (trigger === "visible") resume();
  else if (trigger === "bet") {
    plan("spins", { outcome: "error", spinRequestId, code: "BET_UNAVAILABLE", message: "更新" });
    emit(spin);
  } else emit(ready);
  await tick(trigger === "retry" ? 10000 : 0);
  expect(view.status).toBe("failed");
  expect(console.warn).toHaveBeenCalledWith("[game]", "invalid connection request");
  expect(types().filter(t => t === "error")).toHaveLength(trigger === "bet" ? 1 : 0);
  const total = count("session");
  expect(total).toBe(["retry", "conflict", "bet"].includes(trigger) ? 3 : 2);
  emit(ready);
  resume();
  await tick(160000);
  expect(count("session")).toBe(total);
  expect(view.status).toBe("failed");
  plan("game-session", recovering ? recovery : { ...session, stateVersion: trigger === "conflict" ? 3 : 1 });
  host.retry();
  await tick();
  expect(last().type).toBe("init");
  expect(view.status).toBe("active");
  expect(view.ended).toBe(recovering);
  expect(count("session")).toBe(total + 1);
});

it("ignores outstanding refreshes after a 422 even across a manual retry", async () => {
  await connect();
  plan("session", () => delayed(json(recovery), 500), json({}, 422), session);
  emit(ready);
  emit(ready);
  await tick(100);
  expect(view.status).toBe("failed");
  host.retry();
  await tick();
  expect(last().type).toBe("init");
  await tick(200000);
  expect(view.ended).toBe(false);
  expect(types()).toEqual(["init"]);
  expect(count("session")).toBe(4);
});

it("spaces five automatic session retries after 503 and waits for manual input", async () => {
  await connect();
  plan("session", ...Array(6).fill(unavailable));
  emit(ready);
  await tick();
  let expected = 2;
  for (const seconds of [10, 20, 40, 40, 40]) {
    await tick(seconds * 1000 - 1);
    expect(count("session")).toBe(expected);
    await tick(1);
    expect(count("session")).toBe(++expected);
  }
  await tick(160000);
  expect(view.status).toBe("failed");
  expect(count("session")).toBe(7);
  host.retry();
  await tick();
  expect(view.status).toBe("active");
});

const memberB = { ...session, playerKey: "second", balanceCoin: 1200, balanceSeq: 1 };
async function attachMember(member: string, refresh: () => void) {
  currentMember = member;
  host = new GameConnection(id, true, mount, surface, v => { view = v; }, { member, refresh });
  host.start();
  await tick();
}

it.each(["ready", "session"])("rechecks authentication on resume before first %s without a balance read", async late => {
  const refresh = vi.fn();
  if (late === "session") plan("session", () => delayed(json(session), 500));
  await attachMember("A", refresh);
  resume();
  resume();
  await tick(700);
  if (surface.frame) {
    vi.spyOn(surface.frame.node.contentWindow!, "postMessage").mockImplementation(sent);
    emit(ready);
    expect(surface.frame.node.hidden).toBe(true);
  }
  expect(sent).not.toHaveBeenCalled();
  expect(refresh).toHaveBeenCalledOnce();
  // A waiting for ready has already been verified. Neither case may
  // produce a visibility balance request with an uninitialized key.
  expect(count("balance")).toBe(late === "ready" ? 1 : 0);
  plan("session", memberB);
  await attachMember("B", refresh);
  vi.spyOn(surface.frame!.node.contentWindow!, "postMessage").mockImplementation(sent);
  emit(ready);
  expect(types()).toEqual(["init"]);
  expect(last()).toMatchObject({ playerKey: "second", balanceCoin: 1200 });
});

it.each(["stale", "state", "revision", "valid B"])("keeps the previous member guard through a discarded %s session", async reason => {
  const refresh = vi.fn();
  plan("session", session, memberB);
  await attachMember("A", refresh);
  emit(ready);
  resume();
  await tick();
  expect(refresh).toHaveBeenCalledOnce();
  plan(id, { ...detail, stateVersion: 12 }, { ...detail, stateVersion: 12 });
  const conflict = reason === "state" ? { publicState: "paused" }
    : reason === "revision" ? { publicationRevisionId: "00000000-0000-4000-8000-000000000099" } : { stateVersion: 11 };
  plan("session", () => delayed(json({ ...memberB, stateVersion: 12, ...conflict }), 100),
    { ...(reason === "valid B" ? memberB : session), stateVersion: 12 });
  await attachMember("B", refresh);
  vi.spyOn(surface.frame!.node.contentWindow!, "postMessage").mockImplementation(sent);
  emit(ready);
  await tick(200);
  if (reason === "valid B") {
    expect(sent).not.toHaveBeenCalled();
    startChild();
    expect(last()).toMatchObject({ playerKey: "second", balanceCoin: 1200, balanceSeq: 2 });
  } else {
    expect(sent).not.toHaveBeenCalled();
    expect(surface.frame?.node.hidden).toBe(true);
    expect(view.status).toBe("failed");
    host.retry();
    expect(refresh).toHaveBeenCalledTimes(2);
    plan(id, { ...detail, stateVersion: 12 });
    plan("session", { ...session, stateVersion: 12 });
    await attachMember("A", refresh);
    vi.spyOn(surface.frame!.node.contentWindow!, "postMessage").mockImplementation(sent);
    emit(ready);
    expect(last()).toMatchObject({ playerKey });
  }
});

it.each([10100, 30100, 70010])("corrects stale recovery during detail backoff or read at %i ms", async at => {
  const latest = { ...recovery, stateVersion: 12 };
  plan("session", latest, { ...session, stateVersion: 11 }, latest);
  plan(id, unavailable, unavailable, unavailable, () => delayed(json({ ...ended, stateVersion: 12 }), 2500));
  await connect();
  await tick(at);
  const reads = count(id);
  emit(ready);
  resume();
  await tick(100);
  expect(count("session")).toBe(3);
  expect(count(id)).toBe(reads);
  expect(sent.mock.calls.filter(([m]) => m.type === "init").map(([m]) => m.bets.every((b: { available: boolean }) => !b.available))).toEqual([true]);
  expect(view.ended).toBe(true);
  await tick(73000 - at);
  expect(count(id)).toBe(4);
  expect(count("session")).toBe(3);
  expect(view.status).toBe("active");
});

it("restores manual recovery when a compatible ready follows an incompatible ready after 422", async () => {
  plan("session", recovery, json({}, 422), recovery);
  plan(id, ended);
  await connect();
  emit(ready);
  await tick();
  expect(view.status).toBe("failed");
  emit({ ...ready, interfaceVersions: [2] });
  expect(view.status).toBe("unsupported");
  emit(ready);
  resume();
  await tick(160000);
  expect(view.status).toBe("failed");
  expect(count("session")).toBe(2);
  expect(types()).not.toContain("init");
  expect(types()).not.toContain("error");
  host.retry();
  await tick();
  expect(count("session")).toBe(3);
  expect(last().type).toBe("init");
  expect(view.ended).toBe(true);
});

const imageBase = contract.servers[0]!.url;
it("matches the official public server to the production build input", () => {
  expect(contract.info.version).toBe("2.0.0-alpha.58");
  expect(contract.servers).toHaveLength(1);
  expect(readFileSync(".github/workflows/production-artifact.yml", "utf8").split("\n").map(line => line.trim()))
    .toContain("NEXT_PUBLIC_PLATFORM_API_BASE_URL: " + imageBase);
});
const imagePath = imageBase + "/content/assets/" + id;
it.each(["end", "status"])("allows only exact same-site published prize URLs on %s", async path => {
  await connect();
  const site = window.location.origin;
  const good = site + imagePath;
  for (const imageUrl of [good, "https://test.luxe-pack.biz" + imagePath, origin + imagePath,
    "https://admin.ori-poke.com" + imagePath, site + ".example" + imagePath, site + ":443" + imagePath,
    site.replace("https:", "http:") + imagePath, good.replace("//", "//user@"), good.replace("//", "//@"),
    site + "/a/.." + imagePath, site + "/%2e" + imagePath, site + "\\" + imagePath, good + "/", good + "?",
    good + "#", good.replace("assets", "other"), good.replace(id, "asset"), good.replace(id, "%30" + id.slice(1))]) {
    plan(path, { ...fixture.choosing, card: { ...fixture.choosing.card, imageUrl } });
    emit(path === "end" ? end : query);
    await tick();
    expect(last()).toMatchObject({ type: "cardResult", card: { imageUrl: imageUrl === good ? good : "" } });
  }
});

it("rejects a public image independently of the transport when build inputs are missing or inconsistent", () => {
  const image = window.location.origin + imagePath;
  for (const value of [undefined, "", imageBase + "/", " " + imageBase, imageBase + "0", "/other",
    imageBase.replace("2", "1"), imageBase.replace("2", "02"), window.location.origin + imageBase]) {
    vi.stubEnv("NEXT_PUBLIC_PLATFORM_API_BASE_URL", value);
    expect(translate(query, { ...fixture.choosing, card: { ...fixture.choosing.card, imageUrl: image } },
      playerKey, vi.fn())[0]).toMatchObject({ card: { imageUrl: "" } });
  }
  vi.stubEnv("NEXT_PUBLIC_PLATFORM_API_BASE_URL", imageBase);
  vi.stubEnv("NEXT_PUBLIC_GAME_ORIGIN", "https://game.luxe-pack.biz");
  expect(translate(query, { ...fixture.choosing, card: { ...fixture.choosing.card, imageUrl: image } },
    playerKey, vi.fn())[0]).toMatchObject({ card: { imageUrl: "" } });
});

const memberC = { ...session, playerKey: "account-C", balanceCoin: 3700, stateVersion: 12 };

it.each(["first", "correction", "recovery", "back to B"])("withholds C from parent B on %s and reconnects once", async scenario => {
  const refresh = vi.fn();
  plan("session", session, memberB);
  await attachMember("A", refresh);
  emit(ready);
  resume();
  await tick();
  expect(refresh).toHaveBeenCalledOnce();
  const ended = scenario === "recovery";
  const candidate = ended ? { ...memberC, mode: "recovery", publicState: "ended" } : memberC;
  const latest = { ...detail, stateVersion: 12, publicState: candidate.publicState };
  plan(id, latest, latest);
  const stale = () => delayed(json({ ...memberB, stateVersion: 11 }), 100);
  plan("session", ...scenario === "first" ? [candidate] : [stale, candidate]);
  const returned = scenario === "back to B";
  plan("identity", () => delayed(json(identity(returned ? "B" : "C")), 200));
  await attachMember("B", refresh);
  vi.spyOn(surface.frame!.node.contentWindow!, "postMessage").mockImplementation(sent);
  emit(ready);
  emit(ready);
  await tick(150);
  expect(sent).not.toHaveBeenCalled();
  expect(surface.frame!.node.hidden).toBe(true);
  expect(refresh).toHaveBeenCalledOnce();
  await tick(160000);
  expect(sent).not.toHaveBeenCalled();
  expect(surface.frame!.node.hidden).toBe(true);
  expect(view).toEqual({ ...initial, status: returned ? "failed" : "loading" });
  if (returned) {
    host.retry();
    host.retry();
  }
  expect(refresh).toHaveBeenCalledTimes(2);
  const valid = returned ? { ...memberB, stateVersion: 12 } : candidate;
  plan("session", valid);
  await attachMember(returned ? "B" : "C", refresh);
  vi.spyOn(surface.frame!.node.contentWindow!, "postMessage").mockImplementation(sent);
  emit(ready);
  expect(types()).toEqual(["init"]);
  expect(last()).toMatchObject({ playerKey: valid.playerKey, balanceCoin: valid.balanceCoin });
  expect(surface.frame!.node.hidden).toBe(false);
  expect(view.ended).toBe(ended);
  // Initial A proof, visible A balance, then only the confirmed member's proof.
  expect(calls.filter(c => c.path === "balance").map(c => new Headers(c.init.headers).get("X-Game-Player-Key")))
    .toEqual([playerKey, playerKey, valid.playerKey]);
});

it.each([503, 0, 200])("requires manual recovery on failed, delayed or incomplete identity (%i)", async status => {
  const refresh = vi.fn();
  plan("identity", status ? json({}, status) : () => delayed(json(identity("A")), 8000));
  await attachMember("A", refresh);
  await tick(160000);
  expect(view.status).toBe("failed");
  expect(surface.frame).toBeUndefined();
  expect(refresh).not.toHaveBeenCalled();
  expect(count("session")).toBe(2);
  host.retry();
  host.retry();
  expect(refresh).toHaveBeenCalledOnce();
  await attachMember("A", refresh);
  vi.spyOn(surface.frame!.node.contentWindow!, "postMessage").mockImplementation(sent);
  emit(ready);
  expect(types()).toEqual(["init"]);
});

it.each([401, 200])("ignores late identity %i from a superseded connection", async status => {
  const refresh = vi.fn();
  plan("identity", () => delayed(json(identity("A"), status), 500));
  await attachMember("A", refresh);
  resume();
  resume();
  plan("session", memberB);
  await attachMember("B", refresh);
  vi.spyOn(surface.frame!.node.contentWindow!, "postMessage").mockImplementation(sent);
  emit(ready);
  await tick(160000);
  expect(refresh).toHaveBeenCalledOnce();
  expect(reject).not.toHaveBeenCalled();
  expect(types()).toEqual(["init"]);
  expect(last()).toMatchObject({ playerKey: memberB.playerKey, balanceCoin: 1200 });
});

it("stops repeated identity changes and handles a subsequent logout", async () => {
  const refresh = vi.fn();
  plan("identity", identity("B"), identity("C"), { authenticated: false, user: null });
  plan("session", memberB, memberC, memberC);
  await attachMember("A", refresh);
  await attachMember("B", refresh);
  await tick(160000);
  expect(view.status).toBe("failed");
  expect(refresh).toHaveBeenCalledOnce();
  host.retry();
  await attachMember("C", refresh);
  expect(reject).toHaveBeenCalledOnce();
  expect(view.status).toBe("guest");
  expect(surface.frame).toBeUndefined();
  expect(sent).not.toHaveBeenCalled();
});

const proofB = { outcome: "balance", playerKey: memberB.playerKey, balanceCoin: 1200, balanceSeq: 2 };
function checkedPlayers() {
  return calls.filter(c => c.path === "balance").map(c => new Headers(c.init.headers).get("X-Game-Player-Key"));
}

function startChild() {
  const node = surface.frame!.node;
  vi.spyOn(node.contentWindow!, "postMessage").mockImplementation(sent);
  emit(ready);
  expect(node.hidden).toBe(false);
  expect(types()).toEqual(["init"]);
}

it.each(["consistent", "known candidate changes", "unpaired first snapshot", "equal amounts"])(
  "pairs the candidate with the current parent before sending anything: %s", async scenario => {
    const refresh = vi.fn();
    const normal = scenario === "consistent";
    const known = scenario === "known candidate changes";
    const b12 = { ...memberB, stateVersion: 12 };
    const other = scenario === "equal amounts" ? { ...memberC, balanceCoin: 1200 } : memberC;
    plan(id, { ...detail, stateVersion: 12 });
    plan("session", ...known ? [() => delayed(json({ ...memberB, stateVersion: 11 }), 40), other]
      : [normal ? b12 : other]);
    plan("identity", identity("B"));
    await attachMember("B", refresh);
    await tick(300);
    expect(checkedPlayers()).toEqual(known ? [] : [normal ? memberB.playerKey : memberC.playerKey]);
    if (!normal) {
      expect(surface.frame).toBeUndefined();
      expect(view).toEqual({ ...initial, status: "failed" });
      await tick(160000);
      expect(sent).not.toHaveBeenCalled();
      expect(count("balance")).toBe(known ? 0 : 1);
      expect(refresh).not.toHaveBeenCalled();
      host.retry();
      host.retry();
      expect(refresh).toHaveBeenCalledOnce();
      plan(id, { ...detail, stateVersion: 12 });
      plan("session", b12);
      await attachMember("B", refresh);
    }
    startChild();
    expect(last()).toMatchObject({ playerKey: memberB.playerKey, balanceCoin: 1200, balanceSeq: 2 });
    expect(view.status).toBe("active");
    expect(calls.at(-1)?.path).toBe("balance");
    const reads = count("balance");
    plan("balance", { ...proofB, balanceCoin: 1250, balanceSeq: 3 });
    emit(balance);
    await tick();
    expect(count("balance")).toBe(reads + 1);
    expect(checkedPlayers().at(-1)).toBe(memberB.playerKey);
    expect(types()).toEqual(["init", "balanceUpdate"]);
    expect(last()).toMatchObject({ requestId: balance.requestId, balanceCoin: 1250, balanceSeq: 3 });
  });

it.each(["error", "missing key", "wrong key", "missing seq", "invalid amount", "conflict", "401", "503", "timeout"])(
  "rejects invalid balance verification (%s) and recovers as B", async scenario => {
    const refresh = vi.fn();
    const invalid = {
      error: { outcome: "error", code: "PLAYER_MISMATCH", message: "確認" },
      "missing key": { ...proofB, playerKey: undefined },
      "wrong key": { ...proofB, playerKey: memberC.playerKey },
      "missing seq": { ...proofB, balanceSeq: undefined },
      "invalid amount": { ...proofB, balanceCoin: -1 },
      conflict: { ...proofB, balanceCoin: 1199, balanceSeq: 1 },
      "401": json({}, 401), "503": json({}, 503), timeout: () => delayed(json(proofB), 7100),
    };
    plan("session", memberB, memberB);
    plan("balance", invalid[scenario as keyof typeof invalid]);
    await attachMember("B", refresh);
    await tick(160000);
    expect(surface.frame).toBeUndefined();
    expect(sent).not.toHaveBeenCalled();
    expect(checkedPlayers()).toEqual([memberB.playerKey]);
    expect(refresh).not.toHaveBeenCalled();
    if (scenario === "401") {
      expect(reject).toHaveBeenCalledOnce();
      expect(view.status).toBe("guest");
    } else {
      expect(view.status).toBe("failed");
      host.retry();
      expect(refresh).toHaveBeenCalledOnce();
    }
    await attachMember("B", refresh);
    startChild();
    expect(last()).toMatchObject({ playerKey: memberB.playerKey, balanceCoin: 1200 });
    expect(checkedPlayers()).toEqual([memberB.playerKey, memberB.playerKey]);
  });

it.each([1, 5])("retains the newer complete balance pair when proof has sequence %i", async balanceSeq => {
  plan("session", { ...memberB, balanceSeq: 4 });
  plan("balance", { ...proofB, balanceCoin: 1350, balanceSeq });
  await attachMember("B", vi.fn());
  startChild();
  expect(last()).toMatchObject(balanceSeq === 5
    ? { balanceSeq: 5, balanceCoin: 1350 } : { balanceSeq: 4, balanceCoin: 1200 });
});

it.each([200, 401])("discards a superseded player check returning %i despite repeated ready and resume", async status => {
  const refresh = vi.fn();
  plan("session", session, memberB);
  await attachMember("A", refresh);
  emit(ready);
  resume();
  await tick();
  plan("session", memberB, memberC);
  plan(id, detail, { ...detail, stateVersion: 12 });
  plan("balance", () => delayed(json(proofB, status), 500));
  const navigate = vi.spyOn(surface.frame!.node, "setAttribute");
  await attachMember("B", refresh);
  const node = surface.frame!.node;
  vi.spyOn(node.contentWindow!, "postMessage").mockImplementation(sent);
  emit(ready);
  emit(ready);
  await tick();
  expect(node.hidden).toBe(true);
  expect(sent).not.toHaveBeenCalled();
  expect(checkedPlayers()).toEqual([playerKey, playerKey, memberB.playerKey]);
  expect(navigate).not.toHaveBeenCalledWith("src", expect.anything());
  resume();
  resume();
  expect(refresh).toHaveBeenCalledTimes(2);
  await attachMember("C", refresh);
  startChild();
  await tick(160000);
  expect(navigate.mock.calls.filter(([attr]) => attr === "src")).toHaveLength(1);
  expect(checkedPlayers()).toEqual([playerKey, playerKey, memberB.playerKey, memberC.playerKey]);
  expect(reject).not.toHaveBeenCalled();
  expect(types()).toEqual(["init"]);
  expect(last()).toMatchObject({ playerKey: memberC.playerKey, balanceCoin: 3700 });
});

it("rechecks the publication after a delayed proof and only initializes the updated recovery session", async () => {
  plan(id, () => delayed(json(ended), 50));
  plan("session", memberB, { ...recovery, playerKey: memberB.playerKey, balanceSeq: 3, balanceCoin: 1150 });
  plan("balance", () => delayed(json(proofB), 100), { ...proofB, balanceSeq: 4, balanceCoin: 1100 });
  await attachMember("B", vi.fn());
  await tick(60);
  expect(surface.frame).toBeUndefined();
  await tick(100);
  startChild();
  expect(view.ended).toBe(true);
  expect(last()).toMatchObject({ playerKey: memberB.playerKey, balanceCoin: 1100, balanceSeq: 4 });
  expect(last().bets.every((bet: { available: boolean }) => !bet.available)).toBe(true);
  expect(checkedPlayers()).toEqual([memberB.playerKey, memberB.playerKey]);
  plan("session", { ...recovery, playerKey: memberB.playerKey, balanceSeq: 3, balanceCoin: 1150 });
  emit(ready);
  await tick();
  expect(types()).toEqual(["init", "init"]);
  expect(last()).toMatchObject({ balanceCoin: 1100, balanceSeq: 4 });
  expect(count("balance")).toBe(2);
});

it("waits for manual auth after visibility changes during a rejected first session", async () => {
  const refresh = vi.fn();
  plan("session", json({}, 422));
  await attachMember("A", refresh);
  resume();
  await tick(160000);
  expect(refresh).not.toHaveBeenCalled();
  expect(count("session")).toBe(1);
  expect(count("balance")).toBe(0);
  host.retry();
  expect(refresh).toHaveBeenCalledOnce();
  expect(count("session")).toBe(1);
});

it("bounds stale recovery corrections and keeps the original detail deadline", async () => {
  const latest = { ...recovery, stateVersion: 12 };
  plan("session", latest, ...Array(4).fill(session), latest);
  plan(id, unavailable, unavailable, { ...ended, stateVersion: 12 });
  await connect();
  await tick(10100);
  emit(ready);
  await tick(19899);
  expect(count(id)).toBe(2);
  expect(count("session")).toBe(5);
  expect(sent).not.toHaveBeenCalled();
  await tick(1);
  expect(count(id)).toBe(3);
  expect(count("session")).toBe(6);
  expect(types()).toEqual(["init"]);
  expect(view.ended).toBe(true);
});
