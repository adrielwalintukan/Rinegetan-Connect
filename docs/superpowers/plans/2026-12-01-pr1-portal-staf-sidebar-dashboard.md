# PR 1 Portal Staff: Sidebar + Dashboard — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the horizontal staff tabs with a left sidebar (drawer on mobile), add a Dashboard landing tab with real-data summaries, and add a cookie-less page-view counter.

**Architecture:** `StaffDashboard.tsx` keeps owning tab state and the `tabs` array; a new `StaffSidebar` renders it grouped. A new `DashboardOverview` renders cards from props; `page.tsx` loads two new RPC results through a fail-soft helper. A public beacon posts the pathname to `/api/statistik/tayang`, which calls a service-role-only RPC.

**Tech Stack:** Next.js 16 App Router, React 19, Tailwind, Supabase (Postgres + RLS + pgTAP), Node test runner.

**Spec:** `docs/superpowers/specs/2026-12-01-portal-staf-refactor-design.md` §5, §9, §10.

## Global Constraints
- RLS decides access; role helpers `private.is_editor_or_admin()` / `private.is_admin()`.
- No raw DB error text reaches the client (`publicErrorMessage` / `clientErrorMessage`).
- Logic in `.mjs`; `.ts` only shim. Tests import `.mjs`.
- Navy/amber design system; `AdventistSymbol` unchanged; touch targets `min-h-11`; mobile required.
- No new npm dependency. No real congregant names in tests/screenshots.
- Existing `?tab=` values, `localStorage` key `staff_active_tab`, and Editor fallback `"announcements"` in `page.tsx` stay.
- `/api/kunjungan` is the pastoral visit form — do not touch.
- Do not stage `remotion/`. Commits without AI attribution.

## Review Focus
1. Editor opens `/staff` with no saved tab → lands on Dashboard, sees no pastoral numbers (test in Task 4).
2. `?tab=prayer` saved for an Editor in `localStorage` → still falls back, never shows pastoral (existing tests must stay green).
3. RPC missing in production (migration not applied yet) → Dashboard cards show "Data belum tersedia", page still renders (Task 4 test with throwing `rpc`).
4. Beacon sent for `/staff`, `/api/...`, `/../`, query strings, 500-char paths → rejected 204 without counting (Task 2 tests).
5. Drawer on 375 px: opens, Esc closes, selecting an item closes it, focus returns to the menu button (manual browser check, Task 5).

---

### Task 1: Migration + pgTAP

**Files:**
- Create: `supabase/migrations/20261201000000_p6_001_staff_dashboard.sql`
- Create: `supabase/tests/p6_001_staff_dashboard.test.sql`

**Interfaces — Produces:**
- `public.notification_category_counts() returns table(category text, total bigint)` — staff only (raise `42501` otherwise), `security definer`, `search_path=''`, execute to `authenticated` only.
- `public.page_view_daily(day date, path text, views bigint not null default 0, primary key(day,path))`, check `char_length(path) between 1 and 200 and path ~ '^/' and path !~ '[?#]'`; RLS on; all privileges revoked from `anon, authenticated`.
- `public.record_page_view(p_path text) returns void` — upsert `+1` on `(now() at time zone 'Asia/Makassar')::date`; execute to `service_role` only.
- `public.page_view_summary(p_days int) returns table(day date, path text, views bigint)` — staff only; `p_days` clamped to 1..90; rows for the last `p_days` days.

- [ ] Step 1: write pgTAP: `has_table page_view_daily`; as non-staff `authenticated` both summary RPCs `throws_ok '42501'`; `anon` cannot execute `record_page_view`; as `service_role` calling `record_page_view('/kegiatan')` twice yields `views = 2`; insert with path `'/a?b'` `throws_ok '23514'`; as a staff fixture user `notification_category_counts()` returns total 1 for `'ibadah'` after inserting one synthetic subscription (`https://push.example.test/1`). Follow fixture/role-switching style of `supabase/tests/p5_003_notification_preferences.test.sql` and an existing staff fixture from `p3_005_prayer_visit.test.sql`.
- [ ] Step 2: write migration. pgTAP runs in CI only; locally verify with `supabase db lint` if available, otherwise review.
- [ ] Step 3: commit `feat(dashboard): RPC ringkasan staff dan penghitung kunjungan halaman`.

### Task 2: Page-view route + beacon

**Files:**
- Create: `frontend/src/lib/analytics/page-view.mjs`, `frontend/src/app/api/statistik/tayang/route.ts`, `frontend/src/components/runtime/PageViewBeacon.tsx`
- Modify: `frontend/src/app/(public)/layout.tsx` (render `<PageViewBeacon />`)
- Test: `frontend/tests/p6-001-page-view.test.mjs`

**Interfaces — Produces:**
- `normalizePagePath(raw: unknown): string | null` — strip trailing `/` (except root), reject non-string, `>200`, `?`/`#`, `..`, any segment not `[a-z0-9-]+`, and any first segment outside `PUBLIC_PREFIXES = ["", "kegiatan","kontak","media","notifikasi","pelajari-alkitab","pelayanan","sekolah-sabat","tentang-kami"]`.
- `isBotRequest(headers: Headers): boolean` — UA matches `/bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse/i`, or empty UA, or `sec-purpose`/`purpose` contains `prefetch`.
- `handlePageView(request: Request, deps: { createAdmin: () => any }): Promise<Response>` — always `204`; calls `rpc("record_page_view", { p_path })` only for valid, non-bot requests; swallows and `console.error`s failures.
- `STAFF_DEVICE_KEY = "rc_staff_device"` (exported, used by Task 3).

- [ ] Step 1: tests — `normalizePagePath("/kegiatan/")==="/kegiatan"`, `("/")==="/"`, `("/pelajari-alkitab/materi-uji")` ok; `null` for `"/staff"`, `"/api/x"`, `"/kegiatan?x=1"`, `"/a/../staff"`, `"/" + "a".repeat(250)`, `42`; `isBotRequest` true for `Googlebot`, `Sec-Purpose: prefetch`; `handlePageView` calls rpc once with `{p_path:"/kegiatan"}` for a normal UA, zero times for bot/invalid, returns 204 when rpc throws.
- [ ] Step 2: run `node --test tests/p6-001-page-view.test.mjs` → FAIL.
- [ ] Step 3: implement module; route is a 3-line shim `POST = (r) => handlePageView(r, { createAdmin: createSupabaseAdminClient })`, `runtime = "nodejs"`; add the `shortcut:` comment from spec §5.4.
- [ ] Step 4: `PageViewBeacon` ("use client"): on `usePathname()` change, skip if `localStorage[STAFF_DEVICE_KEY]` set (try/catch), else `navigator.sendBeacon("/api/statistik/tayang", new Blob([JSON.stringify({path})], {type:"application/json"}))`. Renders `null`.
- [ ] Step 5: tests pass; commit `feat(statistik): pencatat kunjungan halaman tanpa cookie`.

### Task 3: Sidebar + drawer

**Files:**
- Create: `frontend/src/components/staff/StaffSidebar.tsx`
- Modify: `frontend/src/components/staff/StaffDashboard.tsx` (header + `<nav>` block replaced; layout becomes `lg:flex` with sidebar; `TabType` gains `"dashboard"`; default `"announcements"` → `"dashboard"` in the client initial-state fallback only; on mount set `localStorage[STAFF_DEVICE_KEY]="1"`)
- Modify: `frontend/tests/p2-506-ui-refactor.test.mjs` (single-row tab bar assertion → sidebar assertion)
- Test: `frontend/tests/p6-001-staff-shell.test.mjs`

**Interfaces — Produces:**
- `StaffSidebar({ tabs, activeTab, onSelect, role, userEmail, badges }: { tabs: {id: TabType; label: string; icon: LucideIcon}[]; activeTab: TabType; onSelect(id: TabType): void; role: "admin"|"editor"; userEmail: string; badges?: Partial<Record<TabType, number>> })`.
- Groups (by id): Ringkasan `[dashboard]`; Konten `[announcements, events, schedules, departments, courses]`; Media `[media, banners]`; Jemaat `[interest, prayer, visit]`; Pengaturan `[audit, staff]`. Empty groups not rendered.
- Desktop `lg:`: `<aside>` fixed width `w-64`, `bg-navy`, active item amber; logo + "Portal Staff" top; email, role badge, Keluar form (`action="/auth/signout"`) bottom.
- Mobile: sticky top bar (logo, active label, button `aria-label="Buka menu"`, `aria-expanded`, `aria-controls="staff-drawer"`); drawer `id="staff-drawer"` `role="dialog"` `aria-modal="true"` from left, backdrop click / Esc / item select closes, focus returns to button, `motion-reduce:transition-none`.
- Keep the `tabs` array literal shape in `StaffDashboard` (existing regex tests depend on `id: "prayer" as TabType, label: "Doa"` etc.); add `{ id: "dashboard" as TabType, label: "Dashboard", icon: LayoutDashboard }` first.
- "Tambah …" button moves into a content header row `flex items-center justify-between` above the tab content.

- [ ] Step 1: tests — render `StaffDashboard` (loader pattern of `tests/p3-001-course-ui.test.mjs`) for editor with `initialTab:"announcements"`: markup contains `aria-label="Buka menu"`, `Ringkasan`, `Konten`, no `Jemaat`, no `Kelola Staff`; for admin contains `Jemaat`, `Log Audit`; source of `StaffSidebar.tsx` contains `aria-modal="true"`, `Escape`, `min-h-11`; `p2-506` updated to assert `<StaffSidebar` used and `AdventistSymbol` kept.
- [ ] Step 2: run → FAIL. Step 3: implement. Step 4: `npm test` all green (existing staff tests included).
- [ ] Step 5: commit `feat(staff): navigasi sidebar dan drawer mobile`.

### Task 4: Dashboard overview

**Files:**
- Create: `frontend/src/lib/staff/dashboard-stats.mjs` (+ `.ts` shim), `frontend/src/components/staff/DashboardOverview.tsx`
- Modify: `frontend/src/app/staff/(protected)/page.tsx` (add `loadDashboardStats(client)` to the `Promise.all`; pass `dashboardStats`), `StaffDashboard.tsx` (render `DashboardOverview` when `activeTab === "dashboard"`; badges for interest/prayer/visit = count of `status === "new"`)
- Test: `frontend/tests/p6-001-dashboard.test.mjs`

**Interfaces — Produces:**
- `loadDashboardStats(client): Promise<{ notifications: {category:string; total:number}[] | null; pageViews: {day:string; path:string; views:number}[] | null }>` — each RPC wrapped in its own try/catch; any error (including missing `rpc`) → that field `null`.
- `summarizePageViews(rows, days=30, today: string): { daily: {day:string; views:number}[] /* length=days, zero-filled, oldest first */; top: {path:string; views:number}[] /* max 10, desc */; total: number }`.
- `countByStatus(items: {status:string}[]): { draft:number; published:number; archived:number }`.
- `upcomingWithin(events: {starts_at:string; status:string}[], now: Date, days=7)` — published, `starts_at` in `[now, now+7d)`, ascending.
- `DashboardOverview` props: `{ role, announcements, events, schedules, departments, courses, prayer, visits, interest, stats, onOpenTab(id) }`.
  - Admin-only row: three stat cards "Permohonan doa baru", "Kunjungan baru", "Minat belajar baru" (count `status==="new"`, button opens tab).
  - "Status konten": one horizontal stacked bar per type (Pengumuman, Kegiatan, Jadwal Rutin, Departemen, Pelajari Alkitab) with Draft (slate-300) / Terbit (navy) / Arsip (amber-300), numbers as text too, legend.
  - "Agenda 7 hari": list of events, or "Tidak ada kegiatan terbit dalam 7 hari ke depan."
  - "Langganan notifikasi": horizontal bars per category labelled Pengumuman / Ibadah / Pelajari Alkitab / Sekolah Sabat.
  - "Kunjungan halaman 30 hari": vertical bars (div heights in %), `aria-label` with total; top-10 list; note "Jumlah halaman dibuka, bukan jumlah orang. Kunjungan dari perangkat staff tidak dihitung."
  - `null` stat → card shows "Data belum tersedia." (no error text). Zero data → explicit empty message.
- Charts: plain divs; each bar has a text value; colors from Tailwind navy/amber already in config.

- [ ] Step 1: tests — `summarizePageViews` zero-fills 30 days and sorts top; `countByStatus`; `upcomingWithin` excludes draft and day 8; `loadDashboardStats({})` (no rpc) → both `null`; render `DashboardOverview` editor → no "Permohonan doa baru"; admin with one `new` prayer → shows `1`; `stats.pageViews=null` → "Data belum tersedia."; markup never contains a raw error sentinel.
- [ ] Step 2: FAIL → Step 3: implement → Step 4: `npm test` green.
- [ ] Step 5: commit `feat(staff): halaman Dashboard ringkasan`.

### Task 5: Verify + PR
- [ ] `npm run typecheck`, `npm run lint`, `npm run build`, `npm test` → all pass.
- [ ] `next start` locally; screenshots at 1440 px and 375 px of Dashboard and one content tab, drawer open (synthetic or empty data only).
- [ ] Commit spec + plan docs; push branch `feat/portal-staf-sidebar-dashboard`; `gh pr create --base development` (body via `--body-file` written by Node, UTF-8); merge method squash (by owner).
