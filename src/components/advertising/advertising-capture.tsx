"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { advertisingLastClick } from "@/lib/platform/advertising-client";

import { lineLinkRetryRoute } from "@/lib/routes/navigation";

export function AdvertisingCapture() {
  const pathname = usePathname();
  if (pathname === lineLinkRetryRoute) return null;
  return <CaptureLanding pathname={pathname} />;
}

function CaptureLanding({ pathname }: { readonly pathname: string }) {
  const search = useSearchParams().toString();
  useEffect(() => {
    void advertisingLastClick.capture(search);
  }, [pathname, search]);
  return null;
}
