import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";

const root = resolve(import.meta.dirname, "..");
const read = (file) => readFileSync(resolve(root, file), "utf8");

test("the Portal Staff notification panel is fixed to the viewport on phones, not absolute", () => {
  const source = read("src/components/staff/StaffTopbar.tsx");
  const panel = source.match(/className=\{`\$\{popover\} (fixed[^`]*)`\}/)?.[1];
  assert.ok(panel, "bell panel class not found");
  // `absolute` and `fixed` together left the panel absolute and 36px wide on a phone.
  assert.doesNotMatch(source.match(/const popover = "([^"]*)"/)[1], /\babsolute\b/);
  assert.match(panel, /\binset-x-2\b/);
  assert.match(panel, /\bsm:absolute\b/);
});

test("the public header offers Notifikasi in place of the duplicate Kegiatan utility link", () => {
  const source = read("src/components/layout/GlobalNav.jsx");
  assert.match(source, /data-testid="nav-utility-notifikasi"/);
  assert.match(source, /href="\/notifikasi"/);
  assert.doesNotMatch(source, /<Link href="\/kegiatan"/);
});

test("the mobile menu collapses Tentang Kami behind a toggle and keeps a gap under its divider", () => {
  const source = read("src/components/layout/GlobalNav.jsx");
  assert.match(source, /data-testid="mobile-about-toggle"/);
  assert.match(source, /aria-expanded=\{aboutOpen\}/);
  assert.match(source, /id="mobile-about-list"[^>]*pt-4/);
  assert.match(source, /\{ label: "Tentang Kami", href: ABOUT_HREF \}/, "the About page itself stays reachable");
});
