// frontend/tests/p6-006-error-pages.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { tsxLoader } from "./helpers/load-tsx.mjs";

const read = (path) => readFileSync(new URL(`../src/${path}`, import.meta.url), "utf8");
const passthrough = ({ children, className }) => React.createElement("div", { className }, children);
const load = tsxLoader({
  "@/components/identity/AdventistSymbol": { AdventistSymbol: () => null },
  "@/components/motion/Reveal": { Reveal: passthrough },
});

test("public error pages reuse the navy hero, offer next steps and show only the digest", () => {
  const { ErrorPage } = load("src/components/sections/ErrorPage.tsx");
  const html = renderToStaticMarkup(React.createElement(ErrorPage, { eyebrow: "Galat 404", title: "Halaman tidak ditemukan", description: "Uji", reference: "abc123" }));
  assert.match(html, /<h1[^>]*>Halaman tidak ditemukan<\/h1>/);
  assert.match(html, /href="\/"[^>]*>Ke Beranda/);
  for (const href of ["/kegiatan", "/sekolah-sabat", "/pelajari-alkitab", "/kontak"]) assert.ok(html.includes(`href="${href}"`), href);
  assert.match(html, /Kode laporan: abc123/);
  const bare = renderToStaticMarkup(React.createElement(ErrorPage, { eyebrow: "x", title: "y", description: "z", suggestions: false }));
  assert.doesNotMatch(bare, /Mungkin Anda mencari/);
});

test("every boundary exists and none prints the raw error message", () => {
  const notFound = read("app/not-found.tsx");
  assert.match(notFound, /PageShell/);
  assert.match(notFound, /robots: \{ index: false \}/);
  // (public)/layout.tsx already renders the header and footer; wrapping again showed a double header.
  assert.doesNotMatch(read("app/(public)/not-found.tsx"), /PageShell/);
  for (const file of ["app/error.tsx", "app/(public)/error.tsx", "app/global-error.tsx", "app/(public)/pelajari-alkitab/error.tsx"]) {
    const source = read(file);
    assert.match(source, /"use client"/, file);
    assert.match(source, /reset/, file);
    assert.doesNotMatch(source, /error\.message/, file);
  }
  assert.match(read("app/global-error.tsx"), /<html lang="id">/);
  assert.match(read("app/(public)/error.tsx"), /Halaman belum dapat ditampilkan/);
});
