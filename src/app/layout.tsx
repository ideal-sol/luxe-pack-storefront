import { Suspense } from "react";
import { PurchaseConversionRecovery } from "@/components/analytics/purchase-conversion-recovery";
import { LineFriendConversionDelivery } from "@/components/analytics/line-friend-conversion-delivery";
import { AdvertisingCapture } from "@/components/advertising/advertising-capture";
import type { Metadata, Viewport } from "next";
import { StorefrontShell } from "@/components/layout/storefront-shell";
import { MotionEffects } from "@/components/common/motion-effects";
import { ToastProvider } from "@/components/common/toast-provider";
import { SessionProvider } from "@/components/auth/session-provider";
import { PublicClientProvider } from "@/components/catalog/public-client-provider";
import { brandIcons, usesBrandIcons } from "@/lib/brand-icons";
import { GoogleTagManagerNoScript, GoogleTagManagerScript } from "@/components/analytics/google-tag-manager";
import "@/styles/font-noto-sans-jp.css";
import "@/styles/globals.css";
import "@/styles/theme-oripoke.css";
import "@/styles/first-buy-offer.css";
import "@/styles/game-catalog.css";

const siteName = process.env.NEXT_PUBLIC_APP_NAME?.trim() || "OripaZ";

export const metadata: Metadata = {
  applicationName: siteName,
  description: `${siteName} ポケモンカード専門のオンラインオリパ`,
  ...(usesBrandIcons(siteName) ? { icons: brandIcons } : {}),
  // Next.js replaces this object when a page defines openGraph. Include siteName in page overrides.
  openGraph: { siteName },
  title: {
    default: siteName,
    template: `%s | ${siteName}`,
  },
};

export const viewport: Viewport = {
  colorScheme: "light",
  themeColor: "#00beb1",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ja">
      <head><GoogleTagManagerScript /></head>
      <body>
        <GoogleTagManagerNoScript />
        <Suspense fallback={null}><AdvertisingCapture /></Suspense>
        <ToastProvider>
          <SessionProvider>
            <LineFriendConversionDelivery />
            <Suspense fallback={null}><PurchaseConversionRecovery /></Suspense>
            <PublicClientProvider>
              <MotionEffects />
              <StorefrontShell firstBuyLayoutEnabled={process.env.STOREFRONT_FIRST_BUY_LAYOUT_PREVIEW === "1"}>{children}</StorefrontShell>
            </PublicClientProvider>
          </SessionProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
