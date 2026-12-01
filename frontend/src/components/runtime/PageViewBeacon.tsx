"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { STAFF_DEVICE_KEY } from "@/lib/analytics/page-view";

/** Counts one page view per navigation; no cookie, and staff devices are skipped. */
export function PageViewBeacon() {
  const pathname = usePathname();
  useEffect(() => {
    if (!pathname || typeof navigator.sendBeacon !== "function") return;
    try {
      if (localStorage.getItem(STAFF_DEVICE_KEY)) return;
    } catch {}
    navigator.sendBeacon("/api/statistik/tayang", new Blob([JSON.stringify({ path: pathname })], { type: "application/json" }));
  }, [pathname]);
  return null;
}
