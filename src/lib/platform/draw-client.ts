import {
  createIdempotencyKey,
  isDrawProblemError,
  type BrowserStorefrontDrawClient,
  type DrawCount,
  type DrawProblemCode,
  type PublicComponents,
} from "@oripa/storefront-client";
import { createBrowserStorefrontDrawClient } from "@oripa/storefront-client/browser";
import { callGlobalFetch, type BrowserClientOverrides } from "./browser-client";
import {
  readPlatformRuntimeConfiguration,
  type PlatformRuntimeConfiguration,
} from "./runtime-configuration";

type Schemas = PublicComponents["schemas"];

export type DrawResponse = Schemas["DrawResponse"];
export type DrawHistoryCollection = Schemas["DrawHistoryCollection"];
export type DrawHistoryEntry = Schemas["DrawHistoryEntry"];
export type StorefrontDrawCount = DrawCount;
export type StorefrontDrawProblemCode = DrawProblemCode;
export type DrawClientAdapter = BrowserStorefrontDrawClient;

export function createBrowserDrawClient(
  configuration: PlatformRuntimeConfiguration = readPlatformRuntimeConfiguration(),
  overrides: BrowserClientOverrides = {},
): DrawClientAdapter {
  const options = {
    base_url: configuration.baseUrl,
    default_timeout_ms: configuration.defaultTimeoutMs,
    site_version: configuration.siteVersion,
    ...overrides,
    fetch: overrides.fetch ?? callGlobalFetch,
  };
  const draw = createBrowserStorefrontDrawClient(options);
  // Only the mounted member's history can publish an auth rejection.
  const history = createBrowserStorefrontDrawClient({
    ...options,
    fetch: (input, init) => (overrides.fetch ?? globalThis.fetch)(input, { ...init, cache: "no-store", redirect: "error" }),
  });
  return { ...draw, listDrawHistory: history.listDrawHistory, listGameDraws: history.listGameDraws };
}

export { createIdempotencyKey, isDrawProblemError };
