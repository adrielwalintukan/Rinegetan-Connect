// frontend/tests/p6-012-servant-photo.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { tsxLoader } from "./helpers/load-tsx.mjs";
import { PHOTO_ENDPOINT, photoFields, photoProblem, scaleToFit } from "../src/lib/church/servant-photo.mjs";
import { getPublicMediaAssets } from "../src/lib/public/queries.mjs";

// Synthetic names only (no real congregation members).
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("the upload files a portrait as approved, published and out of the gallery", () => {
  assert.equal(PHOTO_ENDPOINT, "/api/staff/media/upload");
  assert.deepEqual(photoFields("  Anton   Contoh "), {
    alt_text: "Foto Anton Contoh", category: "pelayan", subject_age_group: "general", consent_status: "approved", auto_publish: "true",
  });
  assert.equal(photoFields("x".repeat(400)).alt_text.length, 300);
  const route = read("src/app/api/staff/media/upload/route.ts");
  assert.match(route, /MEDIA_CATEGORIES = \[[^\]]*"pelayan"/);
  assert.match(read("src/types/media.ts"), /\| "pelayan"/);
  assert.match(read("../supabase/migrations/20261206000000_p6_012_media_category_pelayan.sql"), /add value if not exists 'pelayan'/);
});

test("photos are shrunk to fit and never enlarged; unsuitable files are explained", () => {
  assert.deepEqual(scaleToFit(4000, 3000), { width: 1600, height: 1200 });
  assert.deepEqual(scaleToFit(3000, 4000), { width: 1200, height: 1600 });
  assert.deepEqual(scaleToFit(800, 600), { width: 800, height: 600 });
  assert.deepEqual(scaleToFit(0, 600), { width: 0, height: 0 });
  assert.equal(photoProblem({ type: "image/jpeg", size: 3_000_000 }), null);
  assert.match(photoProblem({ type: "application/pdf", size: 10 }), /JPG, PNG, atau WebP/);
  assert.match(photoProblem({ type: "image/png", size: 16 * 1024 * 1024 }), /15 MB/);
});

test("the public gallery and home page leave servant portraits out", async () => {
  const calls = [];
  const chain = {
    select: () => chain,
    eq(column, value) { calls.push(`${column}=${value}`); return chain; },
    is(column, value) { calls.push(`${column} is ${value}`); return chain; },
    neq(column, value) { calls.push(`${column}!=${value}`); return chain; },
    order: () => chain,
    then: (resolve) => resolve({ data: [{ id: "a1", album_assets: [] }], error: null }),
  };
  const assets = await getPublicMediaAssets({}, { from: () => chain });
  assert.equal(assets.length, 1);
  assert.deepEqual(calls.sort(), ["category!=pelayan", "consent_status=approved", "hidden_at is null", "show_in_gallery=true", "status=published"]);
});

const load = tsxLoader({ "@/components/ui/modal": { Modal: ({ children }) => React.createElement("div", null, children), MODAL_BACKDROP: "" } });
const render = (props) => renderToStaticMarkup(React.createElement(load("src/components/staff/ServantDialog.tsx").ServantDialog, {
  isOpen: true, isSaving: false, assignment: null, people: [], assignments: [], photos: [], defaultYear: 2031, onClose() {}, onSave: async () => {}, ...props,
}));
const photo = { id: "m1", storage_path: "derivatives/2031/01/uji.jpg", alt_text: "Foto Anton Contoh", consent_status: "approved", status: "published", hidden_at: null };

test("the form uploads the photo itself, only after the consent box, and previews the current one", () => {
  const empty = render();
  assert.match(empty, /Orang ini sudah setuju fotonya ditampilkan di situs gereja\./);
  assert.match(empty, /<button[^>]*disabled=""[^>]*>(?:(?!<\/button>).)*Unggah foto/s, "the upload button waits for consent");
  assert.match(empty, /accept="image\/jpeg,image\/png,image\/webp"/);
  assert.doesNotMatch(empty, /Pilih dari foto yang sudah ada/, "no existing photos, nothing to pick");
  const person = { id: "p1", full_name: "Anton Contoh", honorific: "Sdr.", photo_asset_id: "m1" };
  const assignment = { id: "x1", term_year: 2031, person_id: "p1", category: "majelis", unit: "", role: "Anggota", position: 1, status: "draft" };
  const edit = render({ assignment, people: [person], assignments: [assignment], photos: [photo] });
  assert.match(edit, /<img src="\/api\/media\/file\/derivatives\/2031\/01\/uji\.jpg" alt="Foto Anton Contoh"/);
  assert.match(edit, /Ganti foto/);
  assert.match(edit, /Atur foto/, "an existing photo can be reframed");
  assert.doesNotMatch(empty, /Atur foto/, "nothing to reframe without a photo");
  assert.match(edit, /Lepas foto/);
  assert.match(edit, /Pilih dari foto yang sudah ada/);
  const hidden = render({ assignment, people: [person], assignments: [assignment], photos: [{ ...photo, consent_status: "pending" }] });
  assert.doesNotMatch(hidden, /<img/, "a photo without approved consent is never previewed or offered");
});
