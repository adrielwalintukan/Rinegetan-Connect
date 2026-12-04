// Agenda cards are posters of one ratio, so a flyer never stretches its neighbours.
// Synthetic events only.
import assert from "node:assert/strict";
import test from "node:test";

const render = async (event) => {
  const React = (await import("react")).default;
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { tsxLoader } = await import("./helpers/load-tsx.mjs");
  const load = tsxLoader({ "next/link": { __esModule: true, default: ({ children, ...props }) => React.createElement("a", props, children) } });
  const { EventCard, posterDate } = load("src/components/sections/EventsSection.jsx");
  return { html: renderToStaticMarkup(React.createElement(EventCard, { event })), posterDate };
};

const base = { id: "e1", title: "Kemah Contoh", date: "Rab, 16 Des – Jum, 18 Des 2026", time: "16 Des 09.00 – 18 Des 09.00 WITA", location: "Lapangan Contoh", summary: "Ringkasan contoh", category: "Pemuda", href: "/kegiatan/kemah-contoh" };

test("a flyer card is the flyer itself with the text on a dark fade, no white card", async () => {
  const { html } = await render({ ...base, image_url: "/api/media/file/x.jpg" });
  assert.match(html, /data-testid="event-poster-e1"/);
  assert.match(html, /aspect-\[4\/5\]/);
  assert.doesNotMatch(html, /card-surface/);
  assert.match(html, /bg-gradient-to-t from-navy-900/);
  assert.match(html, /Kemah Contoh/);
  assert.match(html, /line-clamp-2/, "long summaries are clipped; the card opens the full page");
  assert.match(html, /href="\/kegiatan\/kemah-contoh"/);
});

test("a card without a flyer is a navy type poster of the same ratio with a large date", async () => {
  const { html, posterDate } = await render({ ...base, id: "e2", date: "Jumat, 4 Desember 2026" });
  assert.match(html, /data-testid="event-poster-e2"/);
  assert.match(html, /aspect-\[4\/5\]/);
  assert.doesNotMatch(html, /card-surface/);
  assert.match(html, />4<\/span>/);
  assert.deepEqual(posterDate("Rab, 16 Des – Jum, 18 Des 2026"), { day: "16", month: "Des" });
  assert.deepEqual(posterDate("Sabat, 5 Desember 2026"), { day: "5", month: "Des" });
  assert.equal(posterDate(""), null);
  assert.equal(posterDate("Segera"), null);
});
