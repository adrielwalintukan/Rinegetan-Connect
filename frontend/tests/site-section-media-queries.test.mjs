import test from "node:test";
import assert from "node:assert/strict";
import { getSiteSectionMedia, triggerPublicRevalidation } from "../src/lib/public/queries.mjs";

test("site section media: exports getSiteSectionMedia query function", () => {
  assert.equal(typeof getSiteSectionMedia, "function");
});

test("site section media: triggerPublicRevalidation supports site_section_media", async () => {
  const revalidatedTags = [];
  const revalidatedPaths = [];

  const mockHooks = {
    revalidateTag: (tag) => revalidatedTags.push(tag),
    revalidatePath: (path) => revalidatedPaths.push(path),
  };

  triggerPublicRevalidation("site_section_media", mockHooks);

  assert.ok(revalidatedTags.includes("site-section-media"));
  assert.ok(revalidatedPaths.includes("/"));
  assert.ok(revalidatedPaths.includes("/sekolah-sabat"));
  assert.ok(revalidatedPaths.includes("/tentang-kami"));
});

test("publishing schedules refreshes the whole public layout, where header and footer show the Sabbath time", () => {
  const calls = [];
  triggerPublicRevalidation("schedules", { revalidateTag: () => {}, revalidatePath: (path, type) => calls.push([path, type]) });
  assert.ok(calls.some(([path, type]) => path === "/" && type === "layout"));
  assert.ok(calls.some(([path]) => path === "/sekolah-sabat"));
});
