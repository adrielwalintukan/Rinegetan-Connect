// frontend/tests/p6-002-auto-slug.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { slugify } from "../src/lib/content/slug.mjs";
import { insertWithUniqueSlug, prepareSavePayload } from "../src/lib/staff/content-mutations.mjs";

const read = (path) => readFileSync(new URL(`../src/${path}`, import.meta.url), "utf8");
const PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

test("slugify makes a database-valid slug from any title", () => {
  assert.equal(slugify("Ibadah Sabat & Perjamuan Kudus"), "ibadah-sabat-perjamuan-kudus");
  assert.equal(slugify("  Kebaktian Doa — Rabu Malam!  "), "kebaktian-doa-rabu-malam");
  assert.equal(slugify("Café Pemuda Énergie"), "cafe-pemuda-energie");
  assert.equal(slugify("Natal 2026 / Tahun Baru"), "natal-2026-tahun-baru");
  assert.equal(slugify("🙏🙏"), "konten");
  assert.equal(slugify(""), "konten");
  assert.equal(slugify(undefined), "konten");
  const long = slugify("kata ".repeat(80), 120);
  assert.ok(long.length <= 120 && PATTERN.test(long), long);
  for (const input of ["a--b", "-x-", "Ä Ö Ü", "x".repeat(300)]) assert.match(slugify(input, 220), PATTERN);
});

test("new content gets a slug from its title or name; edits never change the slug", () => {
  assert.equal(prepareSavePayload("announcements", { title: "Pengumuman Baru", summary: "s", body: "b" }, false).slug, "pengumuman-baru");
  assert.equal(prepareSavePayload("departments", { name: "Departemen Pemuda" }, false).slug, "departemen-pemuda");
  assert.equal(prepareSavePayload("schedules", { name: "Sekolah Sabat", day_of_week: 6, start_time: "08:45" }, false).slug, "sekolah-sabat");
  assert.equal(prepareSavePayload("announcements", { title: "Judul", slug: "BAD SLUG" }, false).slug, "judul");
  assert.equal(prepareSavePayload("departments", { name: "d ".repeat(200) }, false).slug.length <= 116, true);
  const edit = prepareSavePayload("announcements", { title: "Judul diubah", slug: "slug-lama" }, true);
  assert.equal("slug" in edit, false);
  assert.equal(edit.title, "Judul diubah");
});

test("a taken slug gets the next numeric suffix and other errors pass through", async () => {
  const taken = new Set(["kebaktian", "kebaktian-2"]);
  const tried = [];
  const insert = async (payload) => {
    tried.push(payload.slug);
    return taken.has(payload.slug) ? { data: null, error: { code: "23505" } } : { data: { ...payload, id: "x" }, error: null };
  };
  const saved = await insertWithUniqueSlug(insert, { title: "Kebaktian", slug: "kebaktian" });
  assert.equal(saved.slug, "kebaktian-3");
  assert.deepEqual(tried, ["kebaktian", "kebaktian-2", "kebaktian-3"]);

  const other = { code: "23514", message: "PRIVATE_SENTINEL" };
  await assert.rejects(insertWithUniqueSlug(async () => ({ data: null, error: other }), { slug: "a" }), (error) => error === other);

  await assert.rejects(insertWithUniqueSlug(async () => ({ data: null, error: { code: "23505" } }), { slug: "a" }),
    (error) => error.name !== "PRIVATE" && /judul lain/i.test(error.message));
});

test("forms no longer ask for a slug and the list no longer shows it", () => {
  const dialog = read("components/staff/ContentMutationDialog.tsx");
  assert.doesNotMatch(dialog, /name="slug"|Slug \(URL-friendly\)|handleSlugify/);
  assert.doesNotMatch(read("components/staff/ContentTable.tsx"), /item\.slug/);
  assert.match(read("components/staff/ContentFilterBar.tsx"), /placeholder="Cari judul…"/);
  const save = read("lib/staff/content-mutations.ts");
  assert.match(save, /prepareSavePayload/);
  assert.match(save, /insertWithUniqueSlug/);
});

test("course form shows the page address instead of a slug field and keeps the publish lock", async () => {
  const React = (await import("react")).default;
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { tsxLoader } = await import("./helpers/load-tsx.mjs");
  const load = tsxLoader({ "@/components/ui/modal": { Modal: ({ children }) => React.createElement("div", { role: "dialog" }, children), MODAL_BACKDROP: "" } });
  const { CourseMutationDialog } = load("src/components/staff/CourseMutationDialog.tsx");
  const html = (props) => renderToStaticMarkup(React.createElement(CourseMutationDialog, { kind: "course", isOpen: true, isSaving: false, onClose() {}, async onSave() {}, ...props }));
  const fresh = html({});
  assert.match(fresh, /Alamat halaman/);
  assert.match(fresh, /Ubah alamat/);
  assert.doesNotMatch(fresh, /name="slug"|>Slug</);
  const lesson = html({ kind: "lesson", courseSlug: "materi-uji", initialData: { id: "l", title: "Lesson", slug: "lesson-uji", summary: "", body: "", position: 1, status: "draft", published_at: null } });
  assert.match(lesson, /\/pelajari-alkitab\/materi-uji\/lesson-uji/);
  const locked = html({ initialData: { id: "c", title: "Materi", slug: "materi-uji", summary: "", status: "published", published_at: "2026-10-19" } });
  assert.match(locked, /<input(?=[^>]*name="slug")(?=[^>]*disabled="")[^>]*>/);
  assert.match(locked, /Alamat terkunci setelah publikasi pertama/);
});
