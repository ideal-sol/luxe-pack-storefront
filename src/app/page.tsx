import { SessionBoundContent } from "@/components/auth/member-access";
import { ConnectedFirstBuyHome } from "@/components/points/first-buy-connected";
import { HomeFirstBuy } from "@/components/points/first-buy-home";
import { FirstBuyLayoutNotice } from "@/components/points/first-buy-layout-preview";
import { firstBuyLayoutOffer, readFirstBuyLayoutState } from "@/lib/presentation/first-buy-layout";
import type { Metadata } from "next";
import { HomeAssist } from "@/components/catalog/home-assist";
import { PublicHome } from "@/components/catalog/public-home";
import { CardRegistrationReturnRouter } from "@/components/payment/card-registration-return-router";

const siteName = process.env.NEXT_PUBLIC_APP_NAME?.trim() || "OripaZ";
const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://ori-poke.com").replace(/\/+$/, "") + "/";

/**
 * トップページだけのタイトル・説明文（検索結果の見出しと説明に使われる）。
 * 共通のタイトル（layout.tsx の「%s | サイト名」）は付けず、このまま出す。
 */
export const metadata: Metadata = {
  description: `PSA10やシュリンク付き未開封BOXが当たる、ポケモンカード専門のオンラインオリパ「${siteName}」。当たったカードは最短即日発送、いらないカードはコインに交換できます。`,
  referrer: "no-referrer",
  title: { absolute: `【公式】${siteName}｜ポケモンカード専門のオンラインオリパ` },
};

/**
 * 検索結果の「サイト名」の欄に使われる構造化データ（schema.org の WebSite）。トップページにだけ置く。
 * 別名（alternateName）はオリポケのときだけ付ける。
 */
const websiteStructuredData = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  ...(siteName === "オリポケ" ? { alternateName: ["ori-poke", "オリポケ公式"] } : {}),
  name: siteName,
  url: siteUrl,
};

export default async function HomePage({
  searchParams,
}: {
  readonly searchParams?: Promise<{
    readonly first_buy?: string | readonly string[];
    readonly popup?: string | readonly string[];
    readonly card_registration_id?: string | readonly string[];
  }>;
}) {
  const query = await searchParams;
  const registrationId = typeof query?.card_registration_id === "string"
    ? query.card_registration_id
    : null;
  if (registrationId) return <CardRegistrationReturnRouter registrationId={registrationId} />;
  const layoutState = readFirstBuyLayoutState(query?.first_buy, process.env.STOREFRONT_FIRST_BUY_LAYOUT_PREVIEW === "1");
  return (
    <>
      {/* 中身はこのファイルで決めた固定の値だけ（会員の入力は入らない） */}
      <script dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteStructuredData).replace(/</g, "\\u003c") }} type="application/ld+json" />
      {!layoutState && <ConnectedFirstBuyHome />}
      {layoutState && <HomeFirstBuy key={`${layoutState}-${query?.popup === "1"}`} offer={firstBuyLayoutOffer(layoutState)} showPopup={query?.popup === "1"} />}
      {layoutState && <FirstBuyLayoutNotice path="/" state={layoutState} />}
      <SessionBoundContent><PublicHome /></SessionBoundContent>
      <HomeAssist />
    </>
  );
}
