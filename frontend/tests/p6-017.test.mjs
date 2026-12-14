import { test } from "node:test";
import assert from "node:assert/strict";
import { announcementFeed, homeHighlights } from "../src/lib/public/announcements.mjs";

const now = new Date("2026-12-14T16:00:00Z");
const note = (id, published_at, visible_until = null) => ({ id, slug: id, status: "published", published_at, visible_until });
const events = Array.from({ length: 7 }, (_, i) => ({
  ...note("e"+i), announce: true, starts_at: "2026-12-15T0"+i+":00Z", ends_at: "2026-12-15T08:00Z",
}));
const notes = events.map((_, i) => note("a"+i, "2026-12-0"+(i+1)+"T00:00Z"));
const ids = rows => rows.map(row => row.id);

test("WITA: day 30 inclusive and explicit date overrides age in both directions", () => {
  const rows = [note("old", "2026-11-14T15:59Z"), note("ok", "2026-11-14T16:00Z"),
    note("extended", "2026-01-01T00:00Z", "2026-12-15"), note("short", now.toISOString(), "2026-12-14"),
    { ...notes[0], status: "draft" }];
  assert.deepEqual(ids(announcementFeed(rows, [], [], now)), ["ok", "extended"]);
});

test("events expire at end, worship after WITA day, links use original sources", () => {
  const service = { id: "s", status: "published", announce: true, service_type: "rabu_malam", service_date: "2026-12-15", start_time: "07:00", roles: [] };
  const rows = announcementFeed([notes[0]], [events[0], {...events[1], announce:false}, {...events[2], ends_at:"2026-12-14T15:59Z"}],
    [service, {...service,service_date:"2026-12-14"}], now);
  assert.deepEqual(rows.map(row=>row.href), ["/kegiatan#ibadah-s", "/kegiatan/e0", "/pengumuman/a0"]);
});

test("all dates ordered, home shares six places and fills unused quota", () => {
  const feed = (a,e) => announcementFeed(a, [...e].reverse(), [], now);
  assert.deepEqual(ids(feed(notes,events)), ["e0","e1","e2","e3","e4","e5","e6","a6","a5","a4","a3","a2","a1","a0"]);
  assert.deepEqual(ids(homeHighlights(feed(notes,events))), ["e0","e1","e2","a6","a5","a4"]);
  assert.deepEqual(ids(homeHighlights(feed(notes.slice(0,1),events))), ["e0","e1","e2","e3","e4","a0"]);
  assert.deepEqual(ids(homeHighlights(feed(notes,events.slice(0,1)))), ["e0","a6","a5","a4","a3","a2"]);
});

test("detail excludes expired and unpublished notes, retains full body", async () => {
  const { getActiveAnnouncementBySlug } = await import("../src/lib/public/queries.mjs");
  const client = row => ({from() { return this; }, select() { return this; }, eq() { return this; }, maybeSingle: async () => ({data:row})});
  for (const row of [null, note("a","2020-01-01"), {...notes[0], status:"draft"}]) {
    assert.equal(await getActiveAnnouncementBySlug("a", client(row), now), null);
  }
  const result = await getActiveAnnouncementBySlug("a", client({...notes[0],body:"A\n\nB"}), now);
  assert.equal(result.body,"A\n\nB");
});

test("staff picker only offers eligible sources with the correct permission", async () => {
  const { announcementSources } = await import("../src/lib/staff/announcement-sources.mjs");
  const worship = [{id:"s",service_date:"2026-12-15",start_time:"10:00",service_type:"rabu_malam",status:"published"}];
  const agenda = [events[0], {...events[1],announce:false}, {...events[2],announce:false,status:"draft"},
    {...events[3],announce:false,ends_at:"2020-01-01"}];
  const sources = rights => announcementSources(agenda,worship,rights,now);
  assert.deepEqual(ids(sources(["konten.kelola"]).available),["e1"]);
  assert.deepEqual(ids(sources(["ibadah.kelola"]).available),["s"]);
  assert.deepEqual(ids(sources([]).linked),["e0"]);
  assert.deepEqual(sources([]).available,[]);
});
