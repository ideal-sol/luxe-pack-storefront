import type { PublicComponents } from "@oripa/storefront-client";
import { assetOrigin } from "../asset-url";
import { gameId } from "../game-route";

type Schemas = PublicComponents["schemas"];
export type Session = Schemas["GameSession"];
export type Detail = Schemas["GameCatalogDetail"];
export type Snapshot = Pick<Session, "stateVersion" | "publicationRevisionId" | "publicState">;
export type Balance = Pick<Session, "balanceCoin" | "balanceSeq">;
type Round = { requestId: string; playerKey: string; spinRequestId: string };
export type Request =
  | { type: "balanceRequest"; requestId: string }
  | { type: "spinRequest"; requestId: string; playerKey: string; betCoin: number }
  | (Round & { type: "roundStatusRequest"; roundId?: string })
  | (Round & { type: "roundEnd"; roundId: string; multiplier: number; winCoin: number })
  | (Round & { type: "cardAction"; roundId: string; action: "keep" | "convert" });
type Incoming = Request | { type: "ready"; version: string; interfaceVersions: number[] }
  | { type: "resize"; height: number };

export function diagnose(reason: string) {
  try { console.warn("[game]", reason); } catch { /* Diagnostics cannot block play. */ }
}

export function gameOrigin() {
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  const origin = process.env.NEXT_PUBLIC_GAME_ORIGIN;
  if (!site || !origin || site !== window.location.origin) return null;
  if (site === "https://ori-poke.com" && origin === "https://game.ori-poke.com") return origin;
  if (site === "https://test.luxe-pack.biz" && origin === "https://game.luxe-pack.biz") return origin;
  if (process.env.NODE_ENV === "development" && site !== origin &&
      /^http:\/\/localhost:\d+$/.test(site) && /^http:\/\/localhost:\d+$/.test(origin)) {
    try { if (new URL(origin).origin === origin) return origin; } catch {}
  }
  return null;
}

export function validPath(path: unknown) {
  return typeof path === "string" && /^[a-z0-9-]{1,32}\/(?!\.{1,2}$)[0-9A-Za-z._-]{1,32}$/.test(path);
}

const integer = (x: unknown): x is number => Number.isSafeInteger(x);
const coin = (x: unknown): x is number => integer(x) && x >= 0;
const positive = (x: unknown): x is number => integer(x) && x > 0;
const text = (x: unknown): x is string => typeof x === "string" && x.trim().length > 0;
const key = (x: unknown): x is string => text(x) && x.length <= 128;
const id = (x: unknown): x is string => typeof x === "string" && /^[a-zA-Z0-9-]{8,64}$/.test(x);
const versions = (v: unknown): v is number[] => Array.isArray(v) && v.length > 0 && Array.from(v).every(positive);

// Copy only known primitives. Unknown fields can contain arbitrary structured clones.
export function receive(value: unknown): Incoming | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const { type, requestId, spinRequestId, roundId, playerKey, action, betCoin, winCoin,
    multiplier, version, interfaceVersions, height } = value as Record<string, unknown>;
  if (type === "ready" && text(version) && versions(interfaceVersions)) return { type, version, interfaceVersions };
  if (type === "resize" && integer(height)) return { type, height };
  if (!id(requestId)) return null;
  if (type === "balanceRequest") return { type, requestId };
  if (!key(playerKey)) return null;
  if (type === "spinRequest" && positive(betCoin)) return { type, requestId, playerKey, betCoin };
  if (!id(spinRequestId)) return null;
  const round = { requestId, playerKey, spinRequestId };
  if (type === "roundStatusRequest" && !("roundId" in value)) return { type, ...round };
  if (!gameId(roundId)) return null;
  if (type === "roundStatusRequest") return { type, ...round, roundId };
  if (type === "roundEnd" && coin(winCoin) && typeof multiplier === "number" && Number.isFinite(multiplier)) {
    return { type, ...round, roundId, winCoin, multiplier };
  }
  if (type === "cardAction" && (action === "keep" || action === "convert")) return { type, ...round, roundId, action };
  return null;
}

export function requireValid(condition: unknown): asserts condition {
  if (!condition) throw new TypeError("Invalid game response");
}

function ranks(list: Schemas["GameRanks"]) {
  requireValid(Array.isArray(list) && list.length === 6);
  return Array.from(list, ({ no, threshold, color }) => {
    requireValid(positive(no) && no <= 6 && coin(threshold) && (color === undefined || typeof color === "string"));
    return { no, threshold, ...(color === undefined ? {} : { color }) };
  });
}

export function pair(b: Balance): Balance {
  requireValid(coin(b.balanceCoin) && positive(b.balanceSeq));
  return { balanceCoin: b.balanceCoin, balanceSeq: b.balanceSeq };
}

export function snapshot(data: Detail | Session) {
  const { stateVersion, publicationRevisionId, publicState } = data;
  requireValid(positive(stateVersion) && gameId(publicationRevisionId) &&
    ["selling", "paused", "ended"].includes(publicState));
  return { stateVersion, publicationRevisionId, publicState };
}

export function validateDetail(data: Detail) {
  snapshot(data);
  requireValid(text(data.title) && (data.thumbnail === null || (data.thumbnail && typeof data.thumbnail === "object")));
  if (data.publicState === "ended") return;
  requireValid([data.description, data.notices, data.howToPlay, data.importantNotes, data.publishEndAt]
    .every(value => value === null || typeof value === "string") && text(data.publishStartAt));
  requireValid(Array.isArray(data.bets) && data.bets.length >= 1 && data.bets.length <= 20);
  for (const bet of data.bets) {
    requireValid(positive(bet.betCoin) && typeof bet.available === "boolean" &&
      typeof bet.showLineup === "boolean" && bet.actualReturn?.unit === "%");
  }
}

export function sessionData(s: Session) {
  snapshot(s);
  requireValid(s.outcome === "session" && key(s.playerKey) && versions(s.interfaceVersions) &&
    validPath(s.gamePath) && text(s.gameVersion) && s.mode === (s.publicState === "ended" ? "recovery" : "sale") &&
    Array.isArray(s.bets) && s.bets.length > 0);
  pair(s);
  const bets = s.bets.map(({ betCoin, available, ranks: list }) => {
    requireValid(positive(betCoin) && typeof available === "boolean");
    return { betCoin, available: s.mode === "sale" && available, ranks: ranks(list) };
  });
  return { ...s, bets };
}

export function correlation(r: Request) {
  const requestId = r.requestId;
  if (r.type === "balanceRequest") return { requestId };
  const spinRequestId = r.type === "spinRequest" ? requestId : r.spinRequestId;
  return { requestId, spinRequestId, ...("roundId" in r ? { roundId: r.roundId } : {}) };
}

export function failure(r: Request, expired = false) {
  return { type: "error", ...correlation(r), code: expired ? "LOGIN_REQUIRED" : "RESULT_PENDING",
    message: expired ? "もう一度ログインしてください。" : "結果を確認しています。しばらくお待ちください。" };
}

// Only accept the exact public asset URL supplied by Platform. Check the
// raw string before URL parsing can erase a port, credentials or dot segments.
function publishedImage(value: string) {
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  const api = process.env.NEXT_PUBLIC_PLATFORM_API_BASE_URL;
  // Validate the configured relative server and its API major. The contract
  // test checks both against the pinned OpenAPI server and build input.
  const version = api?.match(/^\/api\/v([1-9]\d*)$/)?.[1];
  if (!site || !site.startsWith("https://") || !gameOrigin() || version !== "2") return false;
  const prefix = site + api + "/content/assets/";
  if (!value.startsWith(prefix) || !gameId(value.slice(prefix.length))) return false;
  const parsed = new URL(value);
  return parsed.origin === site && parsed.href === value;
}

function imageUrl(value: string) {
  if (text(value) && publishedImage(value)) return value;
  const base = assetOrigin(process.env.NEXT_PUBLIC_ASSET_PUBLIC_BASE_URL ?? "");
  if (base && text(value) && value.startsWith(base + "/") && !/[\\?#%\x00-\x20\x7f]/.test(value) &&
      value.slice(base.length + 1).split("/").every(s => s && s !== "." && s !== "..") &&
      new URL(value).origin === base) return value;
  diagnose("blocked image");
  return "";
}

const statuses = ["held", "converted", "shipping", "expired", "other"];
const errors = ["RESULT_PENDING", "INSUFFICIENT_BALANCE", "BET_UNAVAILABLE", "NOT_ELIGIBLE", "SMS_REQUIRED",
  "REQUEST_MISMATCH", "ROUND_NOT_FOUND", "CONVERT_FAILED", "ROUND_EXPIRED", "PLAYER_MISMATCH"];
function actions(a: Schemas["GameCardAck"]["prizeActions"]) {
  requireValid(typeof a.convert === "boolean" && typeof a.ship === "boolean");
  return { convert: a.convert, ship: a.ship };
}

type Result = Schemas["GameBalance" | "GamePlayerError" | "GameSpinResult" | "GameCardResult" |
  "GameCardAck" | "GamePending" | "GameRoundError"];

export function translate(r: Request, result: Result, playerKey: string, observe: (b: Balance) => void) {
  const ids = correlation(r);
  if ("spinRequestId" in ids) {
    requireValid("spinRequestId" in result && result.spinRequestId === ids.spinRequestId);
    if (result.roundId !== undefined) {
      requireValid(gameId(result.roundId) && (!ids.roundId || ids.roundId === result.roundId));
    }
  }
  if (result.outcome === "error") {
    const e = result as Schemas["GameRoundError"] | Schemas["GamePlayerError"];
    requireValid(errors.includes(e.code) && text(e.message));
    const error = { type: "error", ...ids, code: e.code, message: e.message };
    if (e.code === "PLAYER_MISMATCH") return [error];
    requireValid("playerKey" in r && r.playerKey === playerKey && "spinRequestId" in e);
    const { prizeStatus, convertAllowed, prizeActions, roundId } = e;
    requireValid((prizeStatus === undefined || statuses.includes(prizeStatus)) &&
      (convertAllowed === undefined || typeof convertAllowed === "boolean"));
    const extra = { ...error, ...(roundId ? { roundId } : {}), ...(prizeStatus ? { prizeStatus } : {}),
      ...(convertAllowed === undefined ? {} : { convertAllowed }),
      ...(prizeActions === undefined ? {} : { prizeActions: actions(prizeActions) }) };
    if ("balanceSeq" in e || "balanceCoin" in e) {
      const b = pair(e as Balance);
      observe(b);
      return [{ ...extra, ...b }];
    }
    return [extra];
  }
  if (r.type === "balanceRequest") {
    requireValid(result.outcome === "balance" && result.playerKey === playerKey);
    const b = pair(result);
    observe(b);
    return [{ type: "balanceUpdate", requestId: r.requestId, playerKey, ...b }];
  }
  requireValid(r.playerKey === playerKey && "roundId" in result && gameId(result.roundId));
  const round = { ...ids, roundId: result.roundId };
  if (result.outcome === "card_action_ack") {
    const { action, roundPhase, prizeStatus, convertAllowed, prizeActions } = result;
    requireValid(r.type !== "spinRequest" && [null, "keep", "convert"].includes(action) &&
      statuses.includes(prizeStatus) && typeof convertAllowed === "boolean" &&
      ["playing", "choosing", "ended"].includes(roundPhase));
    const ack = { type: "cardActionAck", ...round, action, roundPhase, prizeStatus,
      convertAllowed, prizeActions: actions(prizeActions) };
    if (!("balanceSeq" in result || "balanceCoin" in result)) return [ack];
    const b = pair(result as Balance);
    observe(b);
    return [{ ...ack, ...b }];
  }
  requireValid(positive(result.betCoin) && text(result.gameVersion));
  const fixed = { ...round, betCoin: result.betCoin, ranks: ranks(result.ranks) };
  if (result.outcome === "spin_result") {
    const { winCoin, rankIndex } = result.result;
    requireValid((r.type === "spinRequest" || r.type === "roundStatusRequest") && coin(winCoin) &&
      coin(rankIndex) && rankIndex <= 5 && JSON.stringify(ranks(result.result.ranks)) === JSON.stringify(fixed.ranks));
    const b = pair(result);
    observe(b);
    return [{ type: "spinResult", ...fixed, gameVersion: result.gameVersion, result: { winCoin, rankIndex, ranks: fixed.ranks } },
      { type: "balanceUpdate", playerKey, ...b }];
  }
  const { action, prizeStatus, scoreCoin, rankIndex, convertAllowed, prizeActions, card } = result;
  requireValid(result.outcome === "card_result" && (r.type === "roundEnd" || r.type === "roundStatusRequest") &&
    action === null && prizeStatus === "held" && coin(scoreCoin) && coin(rankIndex) && rankIndex <= 5 &&
    typeof convertAllowed === "boolean" && text(card.name) && typeof card.imageUrl === "string" &&
    (card.gradeLabel === null || typeof card.gradeLabel === "string"));
  return [{ type: "cardResult", ...fixed, scoreCoin, rankIndex, action, prizeStatus, convertAllowed,
    prizeActions: actions(prizeActions), card: { name: card.name, gradeLabel: card.gradeLabel, imageUrl: imageUrl(card.imageUrl) } }];
}
