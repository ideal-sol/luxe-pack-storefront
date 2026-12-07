"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AppIcon } from "@/components/common/app-icon";
import { currentNavigationHref, mobileNavigation } from "@/lib/routes/navigation";

export function MobileBottomNavigation() {
  const pathname = usePathname() ?? "";
  const currentHref = currentNavigationHref(pathname, mobileNavigation.map((item) => item.href));

  return (
    <nav aria-label="モバイルナビゲーション" className="mobile-navigation">
      {mobileNavigation.map((item) => {
        const current = item.href === currentHref;
        return (
          <Link aria-current={current ? "page" : undefined} href={item.href} key={item.href}>
            <AppIcon name={item.icon} size={27} />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
