import {
  createStorefrontCatalogClient,
  createStorefrontContentContactClient,
} from "@oripa/storefront-client";
import type {
  PublicComponents,
  StorefrontCatalogClient,
  StorefrontContentContactClient,
  StorefrontTransport,
} from "@oripa/storefront-client";
import { callGlobalFetch, createBrowserPlatformTransport, withoutRetry, type BrowserClientOverrides } from "./browser-client";
import type { PlatformRuntimeConfiguration } from "./runtime-configuration";

type Schemas = PublicComponents["schemas"];

export type ContentBanner = Schemas["ContentBanner"];
export type ContentFooterPage = Schemas["ContentFooterPage"];
export type ContentFooterPageCollection = Schemas["ContentFooterPageCollection"];
export type ContentNotice = Schemas["ContentNotice"];
export type ContentNoticeCollection = Schemas["ContentNoticeCollection"];
export type ContentNoticeSummary = Schemas["ContentNoticeSummary"];
export type ContentStaticPage = Schemas["ContentStaticPage"];
export type LoginGachaSummary = Schemas["LoginGachaSummary"];
export type LoginGachaDetail = Schemas["LoginGachaDetailResponse"]["data"];

export type GachaCategory = Schemas["GachaCategory"];
export type GachaDetail = Schemas["GachaDetail"];
export type GachaPresentationState = Schemas["GachaPresentationState"];
export type GachaSaleState = Schemas["GachaSaleState"];
export type GachaSummary = Schemas["GachaSummary"];
export type GachaSummaryCollection = Schemas["GachaSummaryCollection"];

export type PublicCatalogAdapter = Pick<
  StorefrontCatalogClient,
  "listGameGachas" | "getGameGacha" | "getGameLineup" | "listLoginGachas" | "getLoginGacha" | "getGacha" | "getGachaBySlug" | "getGachaPresentation" | "listGachaCategories" | "listGachaTags" | "listGachas"
> & Pick<
  StorefrontContentContactClient,
  "getNotice" | "getStaticPage" | "listBanners" | "listFooterPages" | "listNotices"
>;

export function createPublicCatalogAdapter(transport: StorefrontTransport, gameTransport = transport): PublicCatalogAdapter {
  const catalog = createStorefrontCatalogClient(transport);
  const games = createStorefrontCatalogClient(withoutRetry(gameTransport));
  const content = createStorefrontContentContactClient(transport);
  return {
    listGameGachas: games.listGameGachas,
    getGameGacha: games.getGameGacha,
    getGameLineup: games.getGameLineup,
    listLoginGachas: catalog.listLoginGachas,
    getLoginGacha: catalog.getLoginGacha,
    getGacha: catalog.getGacha,
    getGachaBySlug: catalog.getGachaBySlug,
    getGachaPresentation: catalog.getGachaPresentation,
    getNotice: content.getNotice,
    getStaticPage: content.getStaticPage,
    listBanners: content.listBanners,
    listFooterPages: content.listFooterPages,
    listGachaCategories: catalog.listGachaCategories,
    listGachaTags: catalog.listGachaTags,
    listGachas: catalog.listGachas,
    listNotices: content.listNotices,
  };
}

export function createBrowserPublicClient(
  configuration?: PlatformRuntimeConfiguration,
  overrides: BrowserClientOverrides = {},
): PublicCatalogAdapter {
  const transport = createBrowserPlatformTransport(configuration, overrides);
  const fetch = overrides.fetch ?? callGlobalFetch;
  const loginCatalog = createStorefrontCatalogClient(createBrowserPlatformTransport(configuration, {
    ...overrides,
    fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }),
  }));
  const guestCatalog = createStorefrontCatalogClient(createBrowserPlatformTransport(configuration, {
    ...overrides,
    fetch: (input, init) => fetch(input, { ...init, credentials: "omit", cache: "no-store" }),
  }));
  // Anonymous reads must never expire a signed-in session, even on 401/403.
  const anonymous = overrides.fetch ?? globalThis.fetch.bind(globalThis);
  const gameTransport = createBrowserPlatformTransport(configuration, {
    ...overrides,
    fetch: (input, init) => anonymous(input, { ...init, credentials: "omit", cache: "no-store", redirect: "error" }),
  });
  return {
    ...createPublicCatalogAdapter(transport, gameTransport),
    listLoginGachas: guestCatalog.listLoginGachas,
    getLoginGacha: loginCatalog.getLoginGacha,
  };
}
