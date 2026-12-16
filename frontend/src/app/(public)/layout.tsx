import type { ReactNode } from "react";
import { PageShell } from "@/components/layout/PageShell";
import { PublicClientRuntime } from "@/components/runtime/PublicClientRuntime";
import { ServiceWorkerUpdate } from "@/components/runtime/ServiceWorkerUpdate";
import { StoredCopyNotice } from "@/components/runtime/StoredCopyNotice";
import { PageViewBeacon } from "@/components/runtime/PageViewBeacon";
import { getPublishedSchedules } from "@/lib/public/queries";
import { sabbathTime } from "@/lib/weekly-schedule";

// The header and footer show the Sabbath time from Jadwal Rutin. No time-based revalidate here: that would turn the
// static pages into ISR with a stale-while-revalidate header, which the browser cache then serves offline past the
// service worker. Publishing schedules revalidates the whole public layout instead (triggerPublicRevalidation).

export default async function PublicLayout({ children }: Readonly<{ children: ReactNode }>) {
  const sabbath = sabbathTime(await getPublishedSchedules());
  return (
    <PageShell sabbath={sabbath}>
      <PublicClientRuntime />
      {children}
      {/* Registered here, not in the root layout: the staff area must never receive a service worker. */}
      <ServiceWorkerUpdate />
      <StoredCopyNotice />
      <PageViewBeacon />
    </PageShell>
  );
}
