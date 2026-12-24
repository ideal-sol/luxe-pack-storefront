"use client";

import Image from "next/image";
import { usePathname } from "next/navigation";
import { MemberRouteAccess } from "@/components/auth/member-access";
import { PointClientProvider } from "@/components/points/point-client-provider";
import { brandAssetUrl } from "@/lib/brand-assets";
import { usesPreRegisterShell } from "@/lib/pre-register";
import { isGamePlayPath } from "@/lib/routes/game";
import { MobileBottomNavigation } from "./mobile-bottom-navigation";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";

export function StorefrontShell({ children, firstBuyLayoutEnabled }: {
  readonly children: React.ReactNode;
  readonly firstBuyLayoutEnabled: boolean;
}) {
  const pathname = usePathname();
  if (usesPreRegisterShell(pathname)) return <div className="pre-register-shell">
    <header className="pre-register-shell__header">
      <Image alt="オリポケ" height={74} loading="eager" src={brandAssetUrl("logo.webp")} unoptimized width={240} />
    </header>
    <main className="site-main">{children}</main>
  </div>;
  // ゲームの画面は、ヘッダー・フッター・下のメニューを出さず、1画面に収める（先方の指定 2026-12-24）。
  if (isGamePlayPath(pathname)) return <PointClientProvider>
    <main className="site-main site-main--game-play"><MemberRouteAccess>{children}</MemberRouteAccess></main>
  </PointClientProvider>;
  return <PointClientProvider>
    <SiteHeader firstBuyLayoutEnabled={firstBuyLayoutEnabled} />
    <main className="site-main"><MemberRouteAccess>{children}</MemberRouteAccess></main>
    <SiteFooter />
    <MobileBottomNavigation />
  </PointClientProvider>;
}
