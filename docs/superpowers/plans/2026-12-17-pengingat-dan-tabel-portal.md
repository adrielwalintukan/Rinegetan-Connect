# Pengingat WhatsApp, Tabel Portal Reusable, Hak Akses, Halaman Pastoral — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a "Kirim sebagai pengingat" mode to the group-post dialog, one reusable `DataTable` + `Pagination` used by every staff data table (including new tables for Doa, Kunjungan, Minat Belajar), and replace the per-column Simpan buttons in Hak Akses with one sticky save bar.

**Architecture:** Pagination math lives in a pure module (`src/lib/staff/pagination.mjs`) and is used by a client `Pagination` component; `DataTable` takes column definitions from its caller and renders a table on `md+` and stacked cards on mobile, paging rows in the browser. The reminder is a text transform over the existing group texts (`reminderText`) plus a `reminder` option on `petugasText`; the API takes `mode` and the dialog picks it.

**Tech Stack:** Next.js 16 (App Router), React, TypeScript/`.mjs` with JSDoc, Tailwind, `node --test` with `renderToStaticMarkup` via `tests/helpers/load-tsx.mjs`.

**Spec:** `docs/superpowers/specs/2026-12-17-pengingat-dan-tabel-portal-design.md`

## Global Constraints

- No new dependencies, no migration, no new API route. Hak Akses keeps using `POST /api/staff/access` with `action: "save"` per role.
- Portal style: navy/slate, touch targets `min-h-11`, table look as in current `ContentTable` (grey header, row dividers, action column right-aligned).
- Page sizes exactly `[10, 25, 50, 100]`, default `10`; the pager is hidden when rows ≤ 10.
- Reminder group text = `📢 Mengingatkan kembali:` + `\n` + the normal group text, with a leading `📢 ` removed from the normal text's first line. Content is otherwise byte-identical to the normal text.
- Reminder petugas text = `Shalom, <nama>. Mengingatkan kembali, Anda bertugas sebagai *<peran>* pada <ibadah|kegiatan> ini.` + blank line + the **normal** group text.
- `mode` accepted values: `"biasa"` (default when absent) and `"pengingat"`; anything else → 400 `"Format permintaan tidak valid."`.
- The 60-second duplicate guard applies to both modes unchanged. "Kirim ulang" for failed petugas messages always sends the normal text.
- Pastoral status still saves immediately on dropdown change; the Detail dialog is read-only; no delete action is added. The sentence "Hanya Admin yang dapat melihat data ini…" stays; the inner `h2` goes (section gets `aria-label`).
- Hak Akses tabular matrix is NOT converted to `DataTable`.
- Fictional names and numbers in tests. Indonesian UI copy.
- Never use `git stash`, `git reset --hard`, `git checkout -- <file>`, `git clean`; never touch `remotion/` or `.superpowers/`. No AI attribution lines in commits.

## Review Focus

1. Changing a pastoral status (`router.refresh()` gives new `rows`) on page 3 → the user stays on page 3; only a changed `resetKey` (filter/search) sends them to page 1, and a shrinking row count clamps to the last page. (Task 1 test, Task 3 ContentTable passes filter+search as `resetKey`.)
2. Hak Akses save where role 2 of 3 fails → role 1 is saved and unmarked, roles 2 and 3 keep their unsaved ticks, the toast names role 2. (Task 4 test.)
3. Announcement or event text (no leading emoji) in reminder mode → prefix added, nothing stripped. (Task 5 test.)
4. `mode: "Pengingat"` / `mode: 1` → 400 and nothing sent. (Task 5 test.)
5. Mobile: an action column (dropdown + Detail) must stay usable in the stacked card view; the column header becomes the visible label. (Task 1 render test checks `data-label`/label text per cell.)

---

### Task 1: Pagination logic, `Pagination` and `DataTable` components

**Files:**
- Create: `frontend/src/lib/staff/pagination.mjs`, `frontend/src/components/staff/Pagination.tsx`, `frontend/src/components/staff/DataTable.tsx`
- Test: `frontend/tests/p8-001-data-table.test.mjs`

**Interfaces:**
- Produces:
  - `PAGE_SIZES = [10, 25, 50, 100]` and `pageSlice(total: number, page: number, size: number): { page: number; pages: number; start: number; end: number }` from `pagination.mjs`. `page` is clamped to `1..pages`; `pages` is at least 1; `start`/`end` are 0-based slice bounds.
  - `Pagination` props: `{ total: number; page: number; size: number; onPage(page: number): void; onSize(size: number): void }`. It shows "`start+1`–`end` dari `total`", Sebelumnya/Berikutnya buttons, and a "Per halaman" select. It renders nothing when `total <= 10`.
  - `DataTable<T>` props: `{ rows: T[]; rowKey(row: T): string; columns: Column<T>[]; empty: ReactNode; caption: string; resetKey?: string }`, with `Column<T> = { header: string; cell(row: T): ReactNode; align?: "left" | "right"; className?: string }`. The page state lives inside DataTable and resets to 1 only when `resetKey` changes. Export the `Column` type.

- [ ] **Step 1: Write failing tests** in `tests/p8-001-data-table.test.mjs`:
  - `pageSlice`:
    - `pageSlice(37,1,10)` → `{page:1,pages:4,start:0,end:10}`
    - `pageSlice(37,4,10)` → `{page:4,pages:4,start:30,end:37}`
    - `pageSlice(37,9,10).page === 4` (clamp)
    - `pageSlice(0,1,10)` → `{page:1,pages:1,start:0,end:0}`
    - `pageSlice(5,1,25).end === 5`
  - `PAGE_SIZES` deep-equals `[10,25,50,100]`.
  - Render `DataTable` (via `tsxLoader`, `renderToStaticMarkup`):
    - 12 fictional rows and 2 columns (one with `align:"right"`) → markup has exactly 10 `<tr` in `<tbody>`, contains `1–10 dari 12`, contains `<option value="100">`, contains the caption inside `<caption class="sr-only">`, and each body cell carries its column header as a mobile label (e.g. `data-label="Aksi"` or a visible `md:hidden` label span).
    - 3 rows → no "dari" text and no `<select`.
    - 0 rows → the `empty` text.

- [ ] **Step 2: Run** `cd frontend && node --test tests/p8-001-data-table.test.mjs`. Expected: FAIL (modules missing).

- [ ] **Step 3: Implement** the three files to the interfaces above.
  - Mobile uses the `block md:table` pattern from `ContentTable.tsx`.
  - `<th scope="col">` headers; Prev/Next are `<button type="button">` with `min-h-11`, disabled at the ends.
  - The select has a `<label>` "Per halaman".
  - Changing size goes back to page 1.

- [ ] **Step 4: Run** the same test. Expected: PASS. Then run `npm run typecheck` and `npx eslint src/components/staff/DataTable.tsx src/components/staff/Pagination.tsx src/lib/staff/pagination.mjs`. Expected: no errors.

- [ ] **Step 5: Commit** `feat(staff): komponen DataTable dan Pagination reusable`.

### Task 2: Doa, Kunjungan, Minat Belajar as tables

**Files:**
- Modify: `frontend/src/components/staff/PastoralManagers.tsx` (`PastoralManager`, `PrayerRequestManager`, `VisitManager`), `frontend/src/components/staff/StudyInterestManager.tsx`
- Test: `frontend/tests/p3-005-pastoral-staff-ui.test.mjs` (update), `frontend/tests/p8-002-pastoral-tables.test.mjs` (new)

**Interfaces:**
- Consumes: `DataTable`, `Column` (Task 1).
- Produces: unchanged exports `PrayerRequestManager`, `VisitManager`, `StudyInterestManager` with the same props.

- [ ] **Step 1: Write failing tests** in `p8-002-pastoral-tables.test.mjs`, rendering each manager with 2 fictional rows (`router.refresh` stubbed as in `p7-002`):
  - Each markup has `<table` and no `<h2`.
  - Each keeps "Hanya Admin yang dapat melihat data ini".
  - Headers:
    - Doa: `Nama`, `Kontak`, `Permohonan`, `Masuk`, `Status`, `Aksi`;
    - Kunjungan: `Nama`, `Kontak`, `Rencana kunjungan`, `Pesan`, `Masuk`, `Status`, `Aksi`;
    - Minat Belajar: `Nama`, `Kontak`, `Pesan`, `Masuk`, `Status`, `Aksi`.
  - Each row has a status `<select` and a `Detail` button.
  - "Ingin dihubungi" appears for a prayer row with `wants_contact: true`.
  - Long request text is clamped (`line-clamp-2` class).
  - Empty rows → existing empty text ("Belum ada permohonan doa." etc.).

- [ ] **Step 2: Run** `node --test tests/p8-002-pastoral-tables.test.mjs tests/p3-005-pastoral-staff-ui.test.mjs`. Expected: p8-002 FAIL.

- [ ] **Step 3: Implement.**
  - Replace the `<ul>` cards with `DataTable`. The section gets `aria-label={title}`.
  - Detail dialog: a small read-only dialog in the same file (`role="dialog"`, `aria-modal`, close button, Escape closes) showing the full name, contact, date, status label and the long text with `whitespace-pre-line`.
  - `StudyInterestManager` reuses the same table approach. Keep its `changeStatus` endpoint.
  - Remove the strings from `p3-005` that no longer apply only if truly gone. "Tanpa nama", "Tanpa kontak", `min-h-11`, `Asia/Makassar`, `role="alert"`, `whitespace-pre-line` must remain.

- [ ] **Step 4: Run** both tests plus `npm run typecheck`. Expected: PASS.

- [ ] **Step 5: Commit** `feat(staff): Doa, Kunjungan, Minat Belajar dalam tabel dengan aksi di kanan`.

### Task 3: Existing tables use `DataTable`

**Files:**
- Modify: `frontend/src/components/staff/ContentTable.tsx`, `frontend/src/components/staff/AuditLogViewer.tsx`, `frontend/src/components/staff/WhatsAppManager.tsx` (recipient table and failure list)
- Test: existing tests touching these (`grep -l "ContentTable\|AuditLogViewer\|WhatsAppManager" tests/*.mjs`) plus additions in `tests/p8-001-data-table.test.mjs`

**Interfaces:**
- Consumes: `DataTable` (Task 1).
- Produces: unchanged component props.

- [ ] **Step 1: Write failing tests** (append to `p8-001`):
  - Rendering `AuditLogViewer` with 30 fictional logs shows `1–10 dari 30`.
  - `ContentTable` source contains `<DataTable` and passes a `resetKey` built from the active filter and search text (assert by regex `resetKey=`).
  - `WhatsAppManager` source contains `<DataTable` for recipients.

- [ ] **Step 2: Run** `node --test tests/p8-001-data-table.test.mjs`. Expected: the new asserts FAIL.

- [ ] **Step 3: Implement.**
  - Move each table's columns into `Column[]` with the same cell content and actions. Behaviour (buttons, dialogs, filters, search) is unchanged.
  - The failure list in `WhatsAppManager` becomes a `DataTable` with columns `Pesan`, `Waktu`, `Galat`, `Aksi`, keeping the "Kirim ulang" button and the labels.

- [ ] **Step 4: Run** `npm test` (whole suite) and `npm run typecheck`. Expected: all pass; adjust only assertions that check old markup structure, never behaviour.

- [ ] **Step 5: Commit** `refactor(staff): tabel konten, log audit, dan WhatsApp memakai DataTable`.

### Task 4: Hak Akses sticky save bar

**Files:**
- Modify: `frontend/src/components/staff/AccessMatrix.tsx`
- Test: `frontend/tests/p7-002-access-matrix.test.mjs`

**Interfaces:**
- Consumes: existing `withViewRights`, `POST /api/staff/access`.
- Produces: export a pure helper `saveDirtyRoles(dirty: AccessRole[], post: (role: AccessRole) => Promise<AccessData>): Promise<{ saved: string[]; failed: AccessRole | null; latest: AccessData | null }>` from `AccessMatrix.tsx`. It calls `post` in order and stops at the first throw.

- [ ] **Step 1: Write failing tests:**
  - Rendered markup has no `Simpan` button inside `<thead>`; the header still has every role name.
  - `saveDirtyRoles` with three roles where the 2nd `post` rejects → `saved` deep-equals `["r1"]`, `failed.code === "r2"`, and the 3rd `post` is never called.
  - The source shows the bar copy: `Ada perubahan pada`, `Batal`, `Simpan perubahan`, `sticky bottom-0`, and the dirty marker `belum disimpan` (sr-only).

- [ ] **Step 2: Run** `node --test tests/p7-002-access-matrix.test.mjs`. Expected: new tests FAIL.

- [ ] **Step 3: Implement.**
  - Remove the per-column and mobile "Simpan hak X" buttons.
  - Add a dirty dot (`<span aria-hidden>` plus `<span class="sr-only">belum disimpan</span>`) next to a dirty role's name.
  - Add the bar, shown when any role is dirty, with:
    - the text `Ada perubahan pada {n} peran`;
    - **Batal**, which resets `draft` to `data.matrix`;
    - **Simpan perubahan**, which calls `saveDirtyRoles`, then sets `data` to `latest`, replaces only the saved roles' draft with `latest.matrix` (other roles keep their draft), and shows a toast: success `Hak akses disimpan.`, or on failure `Hak {failed.name} belum tersimpan. Perubahan lain tetap ada.`
  - `send()` for rename/add/delete must also merge: after success, keep unsaved draft entries of roles that still exist.

- [ ] **Step 4: Run** the test and `npm run typecheck`. Expected: PASS.

- [ ] **Step 5: Commit** `feat(staff): satu bilah Simpan di Hak Akses`.

### Task 5: Reminder mode

**Files:**
- Modify: `frontend/src/lib/whatsapp/messages.mjs` (+ `.d.ts`/`.ts` twin if present), `frontend/src/lib/whatsapp/group-post.mjs`, `frontend/src/app/api/staff/whatsapp/group-post/route.ts`, `frontend/src/components/staff/GroupPostDialog.tsx`
- Test: `frontend/tests/p7-006-whatsapp-group-post.test.mjs` (append)

**Interfaces:**
- Produces:
  - `reminderText(groupText: string): string` in `messages.mjs`.
  - `petugasText({ name, roles, kind, groupText, reminder = false })`.
  - `parseMode(value: unknown): "biasa" | "pengingat"` in `group-post.mjs` (`undefined` → `"biasa"`, otherwise must be one of the two, else `AdminError("Format permintaan tidak valid.", 400)`).
  - `sendGroupPost(admin, waha, table, id, userId, contactIds = [], mode = "biasa")`.
  - The `groupPostPreview` result gains `reminderPreview: string`.

- [ ] **Step 1: Write failing tests:**
  - `reminderText("📢 *INFO ADVENTIST PRIA:*\n\n_Kamis_")` === `"📢 Mengingatkan kembali:\n*INFO ADVENTIST PRIA:*\n\n_Kamis_"`.
  - `reminderText("*Judul*\nisi")` === `"📢 Mengingatkan kembali:\n*Judul*\nisi"`.
  - `petugasText({name:"Budi",roles:["Pemusik"],kind:"ibadah",groupText:"X",reminder:true})` === `"Shalom, Budi. Mengingatkan kembali, Anda bertugas sebagai *Pemusik* pada ibadah ini.\n\nX"`. Without `reminder` the output is unchanged from today.
  - POST with `mode:"pengingat"` on an announcement sends text starting `📢 Mengingatkan kembali:\n*` and is logged as `group_post` with status `sent`.
  - POST with petugas and `mode:"pengingat"` → the private text starts `Shalom, Budi. Mengingatkan kembali,` and does **not** contain `Mengingatkan kembali:` (the group prefix).
  - `mode:"Pengingat"` and `mode:1` → 400 and WAHA not called.
  - GET returns `reminderPreview` starting with `📢 Mengingatkan kembali:`.
  - Dialog render with `initialData` that has a `last` send → the "Kirim sebagai pengingat" radio is checked and the reminder preview shows; with no `last` → "Kirim biasa" is checked.

- [ ] **Step 2: Run** `node --test tests/p7-006-whatsapp-group-post.test.mjs`. Expected: new tests FAIL.

- [ ] **Step 3: Implement.**
  - The route parses `input.mode` with `parseMode` and passes it to `sendGroupPost`.
  - `sendGroupPost` builds `text = mode === "pengingat" ? reminderText(base) : base` for the group (and the flyer caption), and passes `reminder: mode === "pengingat"` with the **base** text to `petugasText`.
  - The dialog adds a radio group (`fieldset` with legend "Jenis kiriman") above the preview. Its default comes from `data.last`, it swaps the preview between `preview`/`reminderPreview`, and it sends `mode` in the POST body.
  - `retryPetugas` is untouched.

- [ ] **Step 4: Run** `npm test` and `npm run typecheck`. Expected: all pass.

- [ ] **Step 5: Commit** `feat(whatsapp): kirim sebagai pengingat untuk semua konten`.

### Task 6: Verify whole branch

- [ ] **Step 1:** In `frontend`, run `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`. Expected: 0 errors, all tests pass, build OK.
- [ ] **Step 2:** If `.claude/launch.json` has `frontend-dev`, open `/staff` as a local Superadmin and check the following, then fix any issue with a commit.
  - Doa, Kunjungan and Minat Belajar show tables with pagination.
  - The Hak Akses bar appears after one tick and Batal clears it.
  - The Kirim ke grup dialog shows the two modes. Do not press send.
