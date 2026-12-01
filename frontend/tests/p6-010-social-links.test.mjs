// frontend/tests/p6-010-social-links.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { tsxLoader } from "./helpers/load-tsx.mjs";
import { CHURCH } from "../src/data/content.js";

const read = (path) => readFileSync(new URL(`../src/${path}`, import.meta.url), "utf8");
const link = { __esModule: true, default: ({ children, prefetch, ...props }) => { void prefetch; return React.createElement("a", props, children); } };
const load = tsxLoader({ "next/link": link, "@/components/motion/Reveal": { Reveal: ({ children }) => React.createElement("div", null, children) },
  "@/components/forms/PrayerRequestForm": { PrayerRequestForm: () => null }, "@/components/forms/VisitForm": { VisitForm: () => null } });

test("official social links are listed once, over https, without share-tracking parameters", () => {
  assert.deepEqual(CHURCH.socials.map((social) => [social.icon, social.label]), [["facebook", "Facebook"], ["instagram", "Instagram"], ["youtube", "YouTube"]]);
  assert.deepEqual(CHURCH.socials.slice(1).map((social) => social.href), [
    "https://www.instagram.com/rinegetanadventistyouth", "https://www.youtube.com/@gmahkrinegetan1121",
  ]);
  for (const social of CHURCH.socials) {
    const url = new URL(social.href);
    assert.equal(url.protocol, "https:");
    assert.equal(url.search, "", `${social.label} link carries tracking parameters`);
  }
});

test("the footer and the contact page show every social link and open them safely", () => {
  const footer = renderToStaticMarkup(React.createElement(load("src/components/layout/GlobalFooter.jsx").GlobalFooter));
  for (const social of CHURCH.socials) {
    assert.ok(footer.includes(`href="${social.href}"`), social.href);
    assert.match(footer, new RegExp(`aria-label="${social.label}"`));
    assert.ok(footer.includes(`data-testid="footer-social-${social.icon}"`), social.icon);
  }
  const contact = renderToStaticMarkup(React.createElement(load("src/components/pages/KontakPage.jsx").default));
  assert.match(contact, /data-testid="contact-socials"/);
  for (const social of CHURCH.socials) {
    assert.ok(contact.includes(`data-testid="contact-social-${social.icon}"`), social.icon);
    assert.ok(contact.includes(`href="${social.href}"`), social.href);
  }
  assert.equal((contact.match(/rel="noopener noreferrer"/g) || []).length >= 3, true);
});

test("search engines learn the profiles through sameAs", () => {
  assert.match(read("app/layout.tsx"), /const sameAs = CHURCH\.socials\.map\(\(s\) => s\.href\)/);
});
