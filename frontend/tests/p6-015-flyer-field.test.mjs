import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import { ALLOWED_FIELDS } from "../src/lib/staff/content-mutations.mjs";
import { flyerFields } from "../src/lib/media/flyer.mjs";

const read = (file) => readFileSync(resolve(import.meta.dirname, "..", file), "utf8");

test("new columns can be saved through the content API", () => {
  assert.ok(ALLOWED_FIELDS.worship_services.includes("small_group"));
  assert.ok(ALLOWED_FIELDS.worship_services.includes("flyer_asset_id"));
  assert.ok(ALLOWED_FIELDS.media_assets.includes("show_in_gallery"));
});

test("a flyer uploaded from a form is approved, published and kept out of the gallery", () => {
  assert.deepEqual(flyerFields("  Kemah   Pemuda "), {
    alt_text: "Flyer Kemah Pemuda",
    category: "umum",
    subject_age_group: "general",
    consent_status: "approved",
    auto_publish: "true",
    show_in_gallery: "false",
  });
  assert.equal(flyerFields("").alt_text, "Flyer kegiatan jemaat");
  assert.match(read("src/app/api/staff/media/upload/route.ts"), /show_in_gallery:\s*formData\.get\("show_in_gallery"\)\s*!==\s*"false"/);
});

test("the event and worship forms offer a flyer, and Kelompok Kecil takes a typed group with suggestions", () => {
  assert.match(read("src/components/staff/ContentMutationDialog.tsx"), /<FlyerField/);
  const worship = read("src/components/staff/WorshipServiceDialog.tsx");
  assert.match(worship, /<FlyerField/);
  assert.match(worship, /aria-label="Kelompok Kecil"/);
  assert.match(worship, /<datalist/);
  assert.match(read("src/components/staff/MediaManager.tsx"), /Tampilkan di galeri/);
});
