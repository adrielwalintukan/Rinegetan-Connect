import "server-only";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createPostgresCache, refreshQuarterly } from "./adventech.mjs";
import { unstable_cache } from "next/cache";
import { isAdultQuarter, selectActiveAdultQuarter, selectSabbathCatalog, sourceDate } from "./catalog.mjs";
import { normalizeReaderLesson, normalizeReaderDay } from "./reader.mjs";

async function fetchQuarterlyFromAdventech(quarterId: string, fetcher: typeof fetch = fetch) {
  if (typeof quarterId !== "string" || !/^\d{4}-0[1-4](?:-[a-z0-9]+)?$/.test(quarterId)) {
    throw new Error("Invalid quarterly identifier");
  }
  return fetchAdventechJson(`${quarterId}/index.json`, fetcher);
}

class InvalidSource extends Error {}

async function fetchAdventechJson(path: string, fetcher: typeof fetch = fetch) {
  const response = await fetcher(
    `https://sabbath-school.adventech.io/api/v2/in/quarterlies/${path}`,
    { redirect: "error", cache: "no-store", signal: AbortSignal.timeout(10_000) },
  );
  if (!response.ok) throw Object.assign(new Error("Upstream unavailable"), { status: response.status });
  if (response.redirected || !/^application\/json(?:\s*;|$)/i.test(response.headers.get("content-type") || "") || !response.body) {
    throw new InvalidSource("Invalid upstream response");
  }
  const etag = response.headers.get("etag");
  const sourceVersion = (etag || response.headers.get("last-modified") || "").trim();
  if (!sourceVersion) throw new InvalidSource("Invalid source version");
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > 2_097_152) { await reader.cancel(); throw new InvalidSource("Upstream response too large"); }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  try {
    return { payload: JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)), sourceVersion, etag };
  } catch { throw new InvalidSource("Invalid JSON"); }
}

type Quarter = { id: string; title: string; start_date: string; end_date: string };

// Cache source records, never the date-dependent decision to call one active.
const cachedIndex = unstable_cache(async () => {
  const { payload } = await fetchAdventechJson("index.json");
  if (!Array.isArray(payload)) throw new InvalidSource("Invalid quarterly index");
  const entries: Quarter[] = payload.filter(q => isAdultQuarter(q) && typeof q.title === "string" && q.title.trim());
  if (!entries.length || new Set(entries.map(q => q.id)).size !== entries.length) {
    throw new InvalidSource("Empty or ambiguous quarterly index");
  }
  return entries.sort((a, b) => sourceDate(b.end_date)!.localeCompare(sourceDate(a.end_date)!));
}, ["sabbath-indonesian-index-v2"], { revalidate: 3600 });

function failure(error: unknown) {
  return error instanceof InvalidSource ? "invalid" : "unavailable";
}

async function fetchCatalog(day: string) {
  const entries = await cachedIndex();
  const active = selectActiveAdultQuarter(entries, new Date(`${day}T04:00:00Z`));
  const archives = entries.filter(q => sourceDate(q.end_date)! < day);
  const links = archives.map(({ id, title }) => ({ id, title }));
  const candidates = active ? [active, ...archives] : archives;
  let reason = entries.some(q => sourceDate(q.start_date)! <= day && sourceDate(q.end_date)! >= day)
    ? "invalid" : "unpublished";
  let firstError: unknown;
  let networkFailures = 0;
  for (const q of candidates) {
    try {
      const detail = await cachedQuarter(q.id);
      if (detail.period !== `${q.start_date}–${q.end_date}`) throw new InvalidSource("Quarter dates disagree");
      const archived = q !== active;
      return { status: "available" as const, archived, reason: archived ? reason : null,
        classes: [{ classId: "adult", label: "Dewasa", ...detail }],
        archives: links.filter(item => item.id !== q.id) };
    } catch (error) {
      if (!firstError) {
        firstError = error;
        reason = failure(error);
      }
      // Stop repeated network timeouts, but keep all verified index links.
      if (failure(error) === "unavailable" && ++networkFailures >= 2) break;
    }
  }
  if (firstError && !links.length) throw firstError;
  return { status: reason === "invalid" ? "invalid" : "unavailable", reason, classes: [], archives: links };
}

function todayWita() {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Makassar" }).format(new Date());
}

export async function loadSabbathCatalog() {
  try { return await fetchCatalog(todayWita()); }
  catch (error) { return { status: failure(error), classes: [] }; }
}

// Past quarters stay readable by fetching and verifying the requested quarter directly.
async function fetchQuarter(quarterId: string) {
  const detail = await fetchQuarterlyFromAdventech(quarterId);
  const q = detail.payload?.quarterly;
  if (q?.id !== quarterId || !isAdultQuarter(q)) {
    throw new InvalidSource("Invalid quarterly source");
  }
  const classes = selectSabbathCatalog([{ classId: "adult", payload: detail.payload }]);
  if (classes.length !== 1 || classes[0].quarterly.lessons.some((lesson: { id: string }) => !/^\d{2}$/.test(lesson.id))) {
    throw new InvalidSource("Invalid quarterly metadata");
  }
  return { status: "available" as const, start: sourceDate(q.start_date)!, quarterly: classes[0].quarterly,
    period: `${q.start_date}–${q.end_date}`, sourceUrl: `https://sabbath-school.adventech.io/in/${quarterId}`,
    sourceVersion: detail.sourceVersion, fetchedAt: new Date().toISOString() };
}

const cachedQuarter = unstable_cache(fetchQuarter, ["sabbath-reader-quarter-v2"], { revalidate: 3600 });

export async function loadSabbathQuarter(quarterId: string) {
  if (!/^\d{4}-0[1-4]$/.test(quarterId)) return { status: "not-found" as const };
  try {
    const quarter = await cachedQuarter(quarterId);
    return quarter.start > todayWita() ? { status: "not-found" as const } : quarter;
  } catch (error) {
    return { status: (error as { status?: unknown })?.status === 404 ? "not-found" as const : "unavailable" as const };
  }
}

const cachedLesson = unstable_cache(async (quarterly: Parameters<typeof normalizeReaderLesson>[1], lessonId: string) => {
  const result = await fetchAdventechJson(`${quarterly.id}/lessons/${lessonId}/index.json`);
  return { status: "available" as const, data: normalizeReaderLesson(result.payload, quarterly, lessonId),
    sourceUrl: `https://sabbath-school.adventech.io/in/${quarterly.id}/${lessonId}`,
    sourceVersion: result.sourceVersion, fetchedAt: new Date().toISOString() };
}, ["sabbath-reader-lesson-v1"], { revalidate: 3600 });

const cachedDay = unstable_cache(async (quarterId: string, lesson: Parameters<typeof normalizeReaderDay>[1], dayId: string) => {
  const result = await fetchAdventechJson(`${quarterId}/lessons/${lesson.id}/days/${dayId}/read/index.json`);
  return { status: "available" as const, data: normalizeReaderDay(result.payload, lesson, dayId), lesson,
    sourceUrl: `https://sabbath-school.adventech.io/in/${quarterId}/${lesson.id}/${dayId}`,
    sourceVersion: result.sourceVersion, fetchedAt: new Date().toISOString() };
}, ["sabbath-reader-day-v1"], { revalidate: 3600 });

export async function loadSabbathLesson(quarterId: string, lessonId: string) {
  if (!/^\d{4}-0[1-4]$/.test(quarterId) || !/^\d{2}$/.test(lessonId)) return { status: "not-found" as const };
  const quarter = await loadSabbathQuarter(quarterId);
  if (quarter.status !== "available") return quarter;
  const quarterly = quarter.quarterly;
  if (!quarterly.lessons.some((item: { id: string }) => item.id === lessonId)) return { status: "not-found" as const };
  try { return await cachedLesson(quarterly, lessonId); }
  catch { return { status: "unavailable" as const }; }
}

export async function loadSabbathDay(quarterId: string, lessonId: string, dayId: string) {
  if (!/^\d{4}-0[1-4]$/.test(quarterId) || !/^\d{2}$/.test(lessonId) || !/^\d{2}$/.test(dayId)) return { status: "not-found" as const };
  const lesson = await loadSabbathLesson(quarterId, lessonId);
  if (lesson.status !== "available") return lesson;
  if (!lesson.data.days.some((item: { id: string }) => item.id === dayId)) return { status: "not-found" as const };
  try { return await cachedDay(quarterId, lesson.data, dayId); }
  catch { return { status: "unavailable" as const }; }
}

export async function loadSabbathQuarterly(quarterId: string) {
  return refreshQuarterly(`id-${quarterId}`, {
    authorized: async () => false,
    fetchQuarterly: () => fetchQuarterlyFromAdventech(quarterId),
    readCache: async (sourceId: string) => createPostgresCache(await createServerSupabaseClient()).readCache(sourceId),
    writeCache: async (snapshot: Parameters<ReturnType<typeof createPostgresCache>["writeCache"]>[0]) =>
      createPostgresCache(await createServerSupabaseClient()).writeCache(snapshot),
    now: () => new Date(),
  });
}
