// frontend/tests/p6-007-nav-first-paint.test.mjs
import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { tsxLoader } from "./helpers/load-tsx.mjs";

const link = { __esModule: true, default: ({ children, prefetch, ...props }) => { void prefetch; return React.createElement("a", props, children); } };
const nav = (pathname) => render(React.createElement(
  tsxLoader({ "next/navigation": { usePathname: () => pathname, useRouter: () => ({}) }, "next/link": link })("src/components/layout/GlobalNav.jsx").GlobalNav,
));
const headerClass = (html) => (html.match(/data-testid="global-nav"[^>]*?class="([^"]*)"/)?.[1] ?? "").replaceAll("&amp;", "&");

// ISR on Vercel can render "/" with another pathname, and React does not repair a mismatched class on hydration,
// so the visual state must not depend on the pathname: only the DOM (the hero) and data-* attributes decide it.
test("header classes do not depend on the pathname and follow the hero through CSS", () => {
  const home = headerClass(nav("/"));
  assert.equal(home, headerClass(nav("/kontak")));
  assert.equal(home, headerClass(nav("/index")));
  assert.match(home, /\bsticky\b/);
  assert.match(home, /\[body:has\(\[data-testid=hero\]\)_&\]:fixed/);
  for (const utility of ["bg-transparent", "bg-gradient-to-b", "to-transparent", "shadow-none"]) {
    assert.ok(home.includes(`data-[scrolled=false]:data-[open=false]:${utility}`), utility);
  }
  assert.match(nav("/"), /data-scrolled="false"[^>]*data-open="false"/);
});
