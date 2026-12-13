// frontend/tests/p6-004-lesson-pdf.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  MAX_PDF_BYTES, attachLessonPdf, formatPdfSize, isPdfBytes, lessonPdfPath, lessonPdfUrl, parseAttachInput, removeLessonPdf, signLessonPdf,
} from "../src/lib/courses/lesson-pdf.mjs";

const read = (path) => readFileSync(new URL(`../src/${path}`, import.meta.url), "utf8");
const LESSON = "9d000000-0000-4000-8000-000000000001";
const PATH = `lessons/${LESSON}/9e000000-0000-4000-8000-000000000001.pdf`;
const pdf = (size = 2048) => new Blob([new TextEncoder().encode("%PDF-1.7\n"), new Uint8Array(size)]);

/** Minimal fakes: a session client (RLS) and a service-role client (storage). */
function fakes({ lesson = { id: LESSON, attachment_path: null, attachment_size: null }, updateError = null, file = pdf(), signError = null } = {}) {
  const calls = { updates: [], removed: [], signed: [] };
  const session = {
    from: () => {
      const q = {
        select() { return q; }, eq() { return q; },
        maybeSingle: async () => ({ data: lesson, error: null }),
        update(values) { calls.updates.push(values); return { eq: () => ({ select: () => ({ single: async () => (updateError ? { data: null, error: updateError } : { data: { ...lesson, ...values }, error: null }) }) }) }; },
      };
      return q;
    },
  };
  const admin = {
    storage: { from: () => ({
      download: async () => (file ? { data: file, error: null } : { data: null, error: { message: "PRIVATE_SENTINEL" } }),
      remove: async (paths) => { calls.removed.push(...paths); return { error: null }; },
      createSignedUrl: async (path, seconds) => { calls.signed.push([path, seconds]); return signError ? { data: null, error: signError } : { data: { signedUrl: `https://storage.example.test/${path}?token=x` }, error: null }; },
    }) },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { attachment_path: PATH }, error: null }) }) }) }),
  };
  return { session, admin, calls };
}

test("paths, sizes and magic bytes", async () => {
  assert.match(lessonPdfPath(LESSON, "9e000000-0000-4000-8000-000000000001"), /^lessons\/9d0{6}-0{4}-4000-8000-0{11}1\/9e.*\.pdf$/);
  assert.equal(MAX_PDF_BYTES, 20 * 1024 * 1024);
  assert.equal(formatPdfSize(1536000), "1,5 MB");
  assert.equal(formatPdfSize(20000), "20 KB");
  assert.equal(lessonPdfUrl(LESSON), `/api/pelajari-alkitab/pdf/${LESSON}`);
  assert.equal(await isPdfBytes(pdf()), true);
  assert.equal(await isPdfBytes(new Blob(["<html>"])), false);
});

test("attach input is validated at the trust boundary", () => {
  assert.deepEqual(parseAttachInput({ lessonId: LESSON, path: PATH, source: "  Materi buatan jemaat  " }), { lessonId: LESSON, path: PATH, source: "Materi buatan jemaat" });
  for (const bad of [
    null, {}, { lessonId: "x", path: PATH, source: "s" },
    { lessonId: LESSON, path: "lessons/other/9e000000-0000-4000-8000-000000000001.pdf", source: "s" },
    { lessonId: LESSON, path: `lessons/9d000000-0000-4000-8000-000000000002/9e000000-0000-4000-8000-000000000001.pdf`, source: "s" },
    { lessonId: LESSON, path: `${PATH}/../x.pdf`, source: "s" },
    { lessonId: LESSON, path: PATH, source: "   " },
    { lessonId: LESSON, path: PATH, source: "x".repeat(301) },
    { lessonId: LESSON, path: PATH, source: "s", extra: 1 },
  ]) assert.throws(() => parseAttachInput(bad), (error) => error.status === 400, JSON.stringify(bad));
});

test("attaching verifies the file, saves through RLS and removes the old file", async () => {
  const { session, admin, calls } = fakes({ lesson: { id: LESSON, attachment_path: `lessons/${LESSON}/9e000000-0000-4000-8000-0000000000aa.pdf` } });
  const saved = await attachLessonPdf({ session, admin }, { lessonId: LESSON, path: PATH, source: "Materi buatan jemaat" });
  assert.deepEqual(calls.updates, [{ attachment_path: PATH, attachment_source: "Materi buatan jemaat", attachment_size: pdf().size }]);
  assert.deepEqual(calls.removed, [`lessons/${LESSON}/9e000000-0000-4000-8000-0000000000aa.pdf`]);
  assert.equal(saved.attachment_path, PATH);
});

test("a fake, oversized or unsaved upload is removed and reported safely", async () => {
  for (const [options, pattern] of [
    [{ file: new Blob(["<script>alert(1)</script>"]) }, /bukan PDF/],
    [{ file: pdf(MAX_PDF_BYTES) }, /20 MB/],
    [{ file: null }, /tidak ditemukan/],
    [{ updateError: { code: "42501", message: "PRIVATE_SENTINEL" } }, /^(?!.*PRIVATE_SENTINEL)/],
    [{ lesson: null }, /tidak ditemukan/],
  ]) {
    const { session, admin, calls } = fakes(options);
    await assert.rejects(attachLessonPdf({ session, admin }, { lessonId: LESSON, path: PATH, source: "s" }), (error) => pattern.test(error.message) && !/PRIVATE_SENTINEL/.test(error.message));
    assert.deepEqual(calls.removed, [PATH], JSON.stringify(options));
  }
});

test("removing clears the columns first, then the file", async () => {
  const { session, admin, calls } = fakes({ lesson: { id: LESSON, attachment_path: PATH } });
  await removeLessonPdf({ session, admin }, LESSON);
  assert.deepEqual(calls.updates, [{ attachment_path: null, attachment_source: null, attachment_size: null }]);
  assert.deepEqual(calls.removed, [PATH]);
});

test("reading signs a one-minute URL only when RLS lets the reader see the lesson", async () => {
  const visible = fakes({ lesson: { id: LESSON, attachment_size: 1000 } });
  assert.equal(await signLessonPdf(visible, LESSON), `https://storage.example.test/${PATH}?token=x`);
  assert.deepEqual(visible.calls.signed, [[PATH, 60]]);
  const hidden = fakes({ lesson: null });
  assert.equal(await signLessonPdf(hidden, LESSON), null);
  assert.deepEqual(hidden.calls.signed, []);
  assert.equal(await signLessonPdf(visible, "not-a-uuid"), null);
});

test("routes, reader and form are wired", () => {
  assert.match(read("app/api/staff/courses/attachment/route.ts"), /requirePermission\(session, "pelajaran\.kelola"\)[\s\S]*attachLessonPdf[\s\S]*removeLessonPdf/);
  const reader = read("app/api/pelajari-alkitab/pdf/[lessonId]/route.ts");
  assert.match(reader, /signLessonPdf/);
  assert.match(reader, /Response\.redirect|status: 302/);
  assert.match(read("app/(public)/pelajari-alkitab/[courseSlug]/[lessonSlug]/page.tsx"), /lessonPdfUrl/);
  assert.match(read("lib/courses/public-queries.mjs"), /attachment_size/);
  const panel = read("components/staff/LessonPdfPanel.tsx");
  for (const text of ["course-files", "Sumber / izin materi", "accept=\"application/pdf\"", "/api/staff/courses/attachment"]) assert.ok(panel.includes(text), text);
});
