import { createBrowserGameClient } from "@oripa/storefront-client/browser";
import { createStorefrontCatalogClient, createStorefrontIdentityClient, type StorefrontRequestOptions } from "@oripa/storefront-client";
import { createBrowserPlatformTransport } from "./browser-client";
import { readPlatformRuntimeConfiguration } from "./runtime-configuration";
import { isPlatformNotFound } from "./problem-details";
import { diagnose, requireValid, type Request } from "../game/protocol";

export class GameFailure extends Error {
  constructor(readonly status: number, readonly mismatch = false) {
    super("Game transport failure");
  }
  get expired() { return this.status === 401 || (this.status === 403 && !this.mismatch); }
}

type Operation = Request | { type: "session" } | { type: "detail" } | { type: "identity" } | { type: "verifyPlayer" };

// Per-operation transport isolates CSRF initialization, aborts and authentication
// failures. Only the owning connection may notify the global session provider.
async function attempt(id: string, op: Operation, player: string, signal: AbortSignal) {
  const config = readPlatformRuntimeConfiguration();
  requireValid(new URL(config.baseUrl, window.location.origin).origin === window.location.origin);
  const guardedFetch: typeof globalThis.fetch = async (input, init) => {
    signal.throwIfAborted();
    const response = await globalThis.fetch(input, { ...init, redirect: "error", cache: "no-store",
      ...(op.type === "detail" ? { credentials: "omit" } : {}) });
    signal.throwIfAborted();
    if (response.status === 404 && op.type === "detail") return response;
    if (!response.ok) {
      const mismatch = response.status === 403 &&
        (await response.clone().json().catch(() => null))?.code === "CSRF_TOKEN_MISMATCH";
      throw new GameFailure(response.status, mismatch);
    }
    return response;
  };
  // The transport wraps fetch errors, including failures during CSRF initialization.
  let failure: GameFailure | undefined;
  const fetcher: typeof guardedFetch = async (...args) => {
    try { return await guardedFetch(...args); }
    catch (error) {
      if (error instanceof GameFailure) failure = error;
      throw error;
    }
  };
  const client = createBrowserGameClient({
    base_url: config.baseUrl, default_timeout_ms: config.defaultTimeoutMs,
    site_version: config.siteVersion, fetch: fetcher,
  });
  function invoke() {
    switch (op.type) {
      case "identity":
      case "detail": {
        const transport = createBrowserPlatformTransport(config, { fetch: fetcher });
        const scoped = {
          request: <T>(options: StorefrontRequestOptions) => transport.request<T>({ ...options, retry: false, signal }),
        };
        return op.type === "identity" ? createStorefrontIdentityClient(scoped).getCurrentSession()
          : createStorefrontCatalogClient(scoped).getGameGacha(id);
      }
      case "session": return client.session(id, signal);
      case "verifyPlayer":
      case "balanceRequest": return client.balance(id, player, signal);
      case "spinRequest": return client.spin(id, {
        playerKey: op.playerKey, spinRequestId: op.requestId, betCoin: op.betCoin,
      }, signal);
      case "roundStatusRequest": return client.status(id, {
        playerKey: op.playerKey, spinRequestId: op.spinRequestId, ...(op.roundId ? { roundId: op.roundId } : {}),
      }, signal);
      case "roundEnd": return client.end(id, op.roundId, {
        playerKey: op.playerKey, spinRequestId: op.spinRequestId, multiplier: op.multiplier, winCoin: op.winCoin,
      }, signal);
      case "cardAction": return client.cardAction(id, op.roundId, {
        playerKey: op.playerKey, spinRequestId: op.spinRequestId, action: op.action, requestId: op.requestId,
      }, signal);
    }
  }
  try {
    const response = await invoke();
    requireValid(response.metadata.status === 200);
    return response.data;
  } catch (error) {
    if (isPlatformNotFound(error) && op.type === "detail") throw new GameFailure(404);
    throw failure ?? error;
  }
}

export async function requestGame(id: string, op: Operation, player: string, lifetime: AbortSignal,
  started = performance.now()) {
  const deadline = started + 7000;
  const controller = new AbortController();
  const signal = AbortSignal.any([lifetime, controller.signal]);
  const timer = setTimeout(() => controller.abort(), Math.max(0, deadline - performance.now()));
  function check() {
    signal.throwIfAborted();
    if (performance.now() >= deadline) throw new GameFailure(0);
  }
  async function run() {
    for (let count = 0; ; count++) {
      check();
      try { return await attempt(id, op, player, signal); }
      catch (error) {
        check();
        if (!(error instanceof GameFailure) || !error.mismatch) throw error;
        if (count > 0) {
          diagnose("repeated CSRF rejection");
          throw error;
        }
      }
    }
  }
  // Body decoding and even a non-cooperative transport must share the same bound.
  try {
    const aborted = new Promise<never>((_, reject) => {
      signal.addEventListener("abort", () => reject(new GameFailure(0)), { once: true });
    });
    const data = await Promise.race([run(), aborted]);
    check();
    return data;
  } finally {
    clearTimeout(timer);
    controller.abort();
  }
}
