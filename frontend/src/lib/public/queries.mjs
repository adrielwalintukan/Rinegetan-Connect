import { createClient } from "@supabase/supabase-js";
import { resolveWeeklyOccurrences } from "../schedule-wita.mjs";
import { getMediaPublicUrl } from "../media/url.mjs";
import { latestTerm } from "../church/servants-public.mjs";
import { announcementFeed, isActive } from "./announcements.mjs";
import { witaToday } from "../staff/dashboard-stats.mjs";

function getPublicClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    return null;
  }
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/**
 * Sets image_url from each row's cover asset (plus image_alt/width/height when withMeta). Visibility is enforced by the
 * media_assets anon RLS policy (published, consent approved, not hidden): hidden assets simply do not come back.
 * A failed lookup logs a warning and returns the rows untouched.
 * @param {any} client
 * @param {any[]} rows
 * @param {{ withMeta?: boolean }} [opts]
 */
export async function attachCoverUrls(client, rows, { withMeta = false } = {}) {
  const ids = rows.map((r) => r.cover_asset_id).filter(Boolean);
  if (ids.length === 0) return rows;
  const assetsMap = {};
  try {
    const { data: assets } = await client
      .from("media_assets")
      .select("id, storage_path, alt_text, width, height")
      .in("id", ids);
    for (const a of assets || []) assetsMap[a.id] = a;
  } catch (e) {
    console.warn("Failed to fetch cover assets:", e);
    return rows;
  }
  return rows.map((row) => {
    const cover = row.cover_asset_id ? assetsMap[row.cover_asset_id] : null;
    if (!cover?.storage_path) return row;
    const out = { ...row, image_url: getMediaPublicUrl(cover.storage_path) };
    if (withMeta) Object.assign(out, { image_alt: cover.alt_text || "", image_width: cover.width ?? null, image_height: cover.height ?? null });
    return out;
  });
}

export async function getPublishedAnnouncements(client = getPublicClient()) {
  if (!client) return [];
  try {
    const { data, error } = await client
      .from("announcements")
      .select("*")
      .eq("status", "published")
      .order("created_at", { ascending: false });
    if (error) {
      console.error("Error fetching published announcements:", error);
      return [];
    }
    const rows = await attachCoverUrls(client, data || [], { withMeta: true });
    return rows.map((a) => ({ ...a, image_url: a.image_url ?? null }));
  } catch (err) {
    console.error("Failed to query announcements:", err);
    return [];
  }
}

export async function getActiveAnnouncementBySlug(slug, client = getPublicClient(), now = new Date()) {
  if (!client || !slug) return null;
  const { data, error } = await client.from("announcements").select("*")
    .eq("slug", slug).eq("status", "published").maybeSingle();
  if (error || !data || !isActive(data, now)) return null;
  const [note] = await attachCoverUrls(client, [data], { withMeta: true });
  return note;
}

export async function getAnnouncementFeed(events = getPublishedEvents(), worship = getUpcomingWorshipServices()) {
  const [notes, agenda, services] = await Promise.all([getPublishedAnnouncements(), events, worship]);
  return announcementFeed(notes, agenda, services);
}

const WITA = "Asia/Makassar";
const dayFormat = new Intl.DateTimeFormat("id-ID", { timeZone: WITA, weekday: "short", day: "numeric", month: "short", year: "numeric" });
const dayNoYear = new Intl.DateTimeFormat("id-ID", { timeZone: WITA, weekday: "short", day: "numeric", month: "short" });
const shortDay = new Intl.DateTimeFormat("id-ID", { timeZone: WITA, day: "numeric", month: "short" });
const timeFormat = new Intl.DateTimeFormat("id-ID", { timeZone: WITA, hour: "2-digit", minute: "2-digit", hour12: false });
const witaDay = (date) => new Date(date.getTime() + 8 * 3600e3).toISOString().slice(0, 10);
const hhmm = (date) => timeFormat.format(date).replace(":", ".");

/**
 * Formats event timestamps into readable WITA date and time strings. Events ending on a later WITA day show both dates,
 * so a three-day camp reads "16 Des 09.00 – 18 Des 09.00" instead of "09.00 – 09.00".
 * @param {string | null | undefined} startsAt
 * @param {string | null | undefined} endsAt
 * @returns {{ date: string; time: string }}
 */
export function formatEventWita(startsAt, endsAt) {
  if (!startsAt) return { date: "", time: "WITA" };
  try {
    const start = new Date(startsAt);
    if (isNaN(start.getTime())) return { date: "", time: "WITA" };
    const end = endsAt ? new Date(endsAt) : null;
    if (!end || isNaN(end.getTime())) return { date: dayFormat.format(start), time: `${hhmm(start)} WITA` };
    if (witaDay(start) === witaDay(end)) return { date: dayFormat.format(start), time: `${hhmm(start)} – ${hhmm(end)} WITA` };
    const sameYear = witaDay(start).slice(0, 4) === witaDay(end).slice(0, 4);
    return {
      date: `${(sameYear ? dayNoYear : dayFormat).format(start)} – ${dayFormat.format(end)}`,
      time: `${shortDay.format(start)} ${hhmm(start)} – ${shortDay.format(end)} ${hhmm(end)} WITA`,
    };
  } catch {
    return { date: "", time: "WITA" };
  }
}

/** Published flyer/cover URLs by asset id. RLS hides unpublished or unconsented assets, so they simply drop out. */
async function assetUrls(client, ids) {
  const wanted = [...new Set(ids.filter(Boolean))];
  if (wanted.length === 0) return {};
  try {
    const { data } = await client.from("media_assets").select("id, storage_path, alt_text").in("id", wanted);
    return Object.fromEntries((data || []).filter((a) => a.storage_path).map((a) => [a.id, getMediaPublicUrl(a.storage_path)]));
  } catch (e) {
    console.warn("Failed to fetch flyer assets:", e instanceof Error ? e.name : "unknown");
    return {};
  }
}

/** Card/detail shape shared by the agenda list and the event page. */
function toPublicEvent(event, urls) {
  const dt = formatEventWita(event.starts_at, event.ends_at);
  const place = event.venue || event.location || "Gereja GMAHK Rinegetan";
  return {
    ...event,
    image_url: (event.cover_asset_id && urls[event.cover_asset_id]) || event.image_url || event.image || null,
    start_date: dt.date,
    date: dt.date,
    start_time: dt.time,
    time: dt.time,
    location: place,
    venue: place,
  };
}

/**
 * Published events that have not ended, soonest first. Same rule as the home agenda: an event without an end
 * leaves once it starts. Past events stay reachable at /kegiatan/[slug].
 * @param {any} [client] injected in tests @param {Date} [now]
 */
export async function getPublishedEvents(client = getPublicClient(), now = new Date()) {
  if (!client) return [];
  try {
    const { data, error } = await client
      .from("events")
      .select("*")
      .eq("status", "published")
      .order("starts_at", { ascending: true });
    if (error) {
      console.error("Error fetching published events:", error);
      return [];
    }
    const current = (data || []).filter((event) => Date.parse(event.ends_at ?? event.starts_at) >= now.getTime());
    const rows = await attachCoverUrls(client, current, { withMeta: true });
    return rows.map((event) => toPublicEvent(event, {}));
  } catch (err) {
    console.error("Failed to query events:", err);
    return [];
  }
}

/** One published event for /kegiatan/[slug], or null. @param {string} slug @param {any} [client] injected in tests */
export async function getPublishedEventBySlug(slug, client = getPublicClient()) {
  if (!client || typeof slug !== "string" || !slug) return null;
  try {
    const { data, error } = await client.from("events").select("*").eq("slug", slug).eq("status", "published").maybeSingle();
    if (error || !data) return null;
    const urls = await assetUrls(client, [data.cover_asset_id]);
    return toPublicEvent(data, urls);
  } catch (err) {
    console.error("Failed to query event:", err instanceof Error ? err.name : "unknown");
    return null;
  }
}

export async function getPublishedSchedules(startDate = null, endDate = null) {
  const client = getPublicClient();
  if (!client) return [];
  try {
    const [schedulesRes, exceptionsRes] = await Promise.all([
      client.from("schedules").select("*").eq("status", "published"),
      client.from("schedule_exceptions").select("*"),
    ]);
    if (schedulesRes.error) {
      console.error("Error fetching published schedules:", schedulesRes.error);
      return [];
    }
    const schedules = schedulesRes.data || [];
    const exceptions = exceptionsRes.data || [];

    if (!startDate || !endDate) {
      return schedules;
    }

    return resolveWeeklyOccurrences(schedules, exceptions, startDate, endDate);
  } catch (err) {
    console.error("Failed to query schedules:", err);
    return [];
  }
}

/** Published duty rosters from today (WITA) through 14 days ahead, plus all later announcements. RLS already hides drafts from anon. */
export async function getUpcomingWorshipServices() {
  const client = getPublicClient();
  if (!client) return [];
  try {
    const today = witaToday();
    const horizon = witaToday(new Date(Date.now() + 14 * 86400000));
    const { data, error } = await client
      .from("worship_services")
      .select("*")
      .eq("status", "published")
      .gte("service_date", today)
      .or(`service_date.lte.${horizon},announce.eq.true`)
      .order("service_date", { ascending: true })
      .order("start_time", { ascending: true });
    if (error) {
      console.error("Error fetching worship services:", error.code ?? "unknown");
      return [];
    }
    const services = await attachCoverUrls(client, (data || []).map(service => ({
      ...service, cover_asset_id: service.flyer_asset_id,
    })), { withMeta: true });
    return services.map(service => ({ ...service, flyer_url: service.image_url ?? null }));
  } catch (err) {
    console.error("Failed to query worship services:", err instanceof Error ? err.name : "unknown");
    return [];
  }
}

/**
 * Published servants of the newest term year, with a photo URL only when the asset is published, has approved consent
 * and is not hidden (otherwise the card falls back to initials).
 * @param {any} [client] injected in tests
 * @returns {Promise<{ termYear: number | null, entries: object[] }>}
 */
export async function getPublishedServants(client = getPublicClient()) {
  const empty = { termYear: null, entries: [] };
  if (!client) return empty;
  try {
    const { data, error } = await client
      .from("church_assignments")
      .select("id,term_year,category,unit,role,position,person:church_people(full_name,honorific,photo_asset_id)")
      .eq("status", "published")
      .limit(1000);
    if (error) {
      console.error("Error fetching servants:", error.code ?? "unknown");
      return empty;
    }
    const { termYear, rows } = latestTerm((data ?? []).filter((row) => row.person));
    const assetIds = [...new Set(rows.map((row) => row.person.photo_asset_id).filter(Boolean))];
    const photos = new Map();
    if (assetIds.length > 0) {
      const { data: assets, error: assetError } = await client
        .from("media_assets")
        .select("id,storage_path")
        .in("id", assetIds)
        .eq("status", "published")
        .eq("consent_status", "approved")
        .is("hidden_at", null);
      if (assetError) console.error("Error fetching servant photos:", assetError.code ?? "unknown");
      for (const asset of assets ?? []) photos.set(asset.id, getMediaPublicUrl(asset.storage_path));
    }
    return {
      termYear,
      entries: rows.map((row) => ({
        id: row.id,
        category: row.category,
        unit: row.unit,
        role: row.role,
        position: row.position,
        name: row.person.full_name,
        honorific: row.person.honorific ?? null,
        photoUrl: photos.get(row.person.photo_asset_id) ?? null,
      })),
    };
  } catch (err) {
    console.error("Failed to query servants:", err instanceof Error ? err.name : "unknown");
    return empty;
  }
}

export async function getPublicMediaAlbums() {
  const client = getPublicClient();
  if (!client) return [];
  try {
    const { data, error } = await client
      .from("media_albums")
      .select(`
        *,
        cover:cover_asset_id (
          id,
          storage_path,
          mime_type,
          alt_text,
          caption
        ),
        album_assets (
          asset_id
        )
      `)
      .eq("status", "published")
      .order("occurred_on", { ascending: false });

    if (error) {
      console.error("Error fetching published media albums:", error);
      return [];
    }

    return (data || []).map((album) => ({
      ...album,
      photo_count: album.album_assets ? album.album_assets.length : 0,
    }));
  } catch (err) {
    console.error("Failed to query media albums:", err);
    return [];
  }
}

export async function getPublicMediaAssets(options = {}, client = getPublicClient()) {
  const { category = null, albumId = null } = options;
  if (!client) return [];
  try {
    const query = client
      .from("media_assets")
      .select(`
        *,
        album_assets (
          album_id,
          position,
          is_cover,
          album:album_id (
            id,
            title,
            slug,
            category
          )
        )
      `)
      .eq("status", "published")
      .eq("consent_status", "approved")
      .is("hidden_at", null)
      // Servant portraits belong to the Pelayan Jemaat pages, not the gallery or the home page.
      .neq("category", "pelayan")
      // Flyers uploaded from a form (and assets staff switched off) stay out of the gallery.
      .eq("show_in_gallery", true)
      .order("created_at", { ascending: false });

    const { data, error } = await query;
    if (error) {
      console.error("Error fetching published media assets:", error);
      return [];
    }

    let assets = data || [];

    if (albumId) {
      assets = assets.filter((asset) =>
        asset.album_assets?.some((aa) => aa.album_id === albumId)
      );
    }

    if (category && category !== "all" && category !== "Semua") {
      const catLower = category.toLowerCase();
      assets = assets.filter(
        (asset) =>
          asset.category === catLower ||
          asset.album_assets?.some((aa) => aa.album?.category === catLower)
      );
    }

    return assets;
  } catch (err) {
    console.error("Failed to query media assets:", err);
    return [];
  }
}

export async function getSiteSectionMedia() {
  const client = getPublicClient();
  if (!client) return {};

  try {
    const { data, error } = await client
      .from("site_section_media")
      .select(`
        section_key,
        asset_id,
        custom_alt_text,
        custom_caption,
        object_position,
        asset:asset_id (
          id,
          storage_path,
          mime_type,
          alt_text,
          caption,
          status,
          consent_status,
          hidden_at
        )
      `);

    if (error) {
      console.error("Error fetching site section media:", error);
      return {};
    }

    const map = {};
    for (const item of data || []) {
      if (!item.asset || item.asset.status !== "published" || item.asset.hidden_at) {
        continue;
      }
      map[item.section_key] = {
        section_key: item.section_key,
        asset_id: item.asset_id,
        image_url: getMediaPublicUrl(item.asset.storage_path),
        url: getMediaPublicUrl(item.asset.storage_path),
        alt_text: item.custom_alt_text || item.asset.alt_text,
        caption: item.custom_caption || item.asset.caption,
        object_position: item.object_position || "center",
      };
    }
    return map;
  } catch (err) {
    console.error("Failed to query site section media:", err);
    return {};
  }
}

export function triggerPublicRevalidation(entityType, hooks = null) {
  try {
    if (hooks?.revalidateTag && hooks?.revalidatePath) {
      hooks.revalidateTag("public-content");
      hooks.revalidateTag(`public-${entityType}`);
      hooks.revalidatePath("/");
      if (["announcements", "events", "worship_services", "media", "media_assets"].includes(entityType)) {
        hooks.revalidatePath("/pengumuman");
      }
      if (entityType === "announcements") hooks.revalidatePath("/sitemap.xml");
      if (entityType === "events" || entityType === "worship_services") hooks.revalidatePath("/kegiatan");
      if (entityType === "schedules") {
        hooks.revalidatePath("/sekolah-sabat");
        // The public header and footer show the Sabbath time from Jadwal Rutin on every public page.
        hooks.revalidatePath("/", "layout");
      }
      if (entityType === "church_people" || entityType === "church_assignments") hooks.revalidatePath("/tentang-kami/pelayan-jemaat", "layout");
      if (
        entityType === "media" ||
        entityType === "media_assets" ||
        entityType === "media_albums"
      ) {
        hooks.revalidatePath("/media");
        hooks.revalidateTag("public-media");
        hooks.revalidateTag("media-assets");
        hooks.revalidateTag("media-albums");
      }
      if (entityType === "site_section_media") {
        hooks.revalidateTag("site-section-media");
        hooks.revalidatePath("/");
        hooks.revalidatePath("/sekolah-sabat");
        hooks.revalidatePath("/tentang-kami");
        hooks.revalidatePath("/pelayanan");
        hooks.revalidatePath("/staff");
      }
      return;
    }

    // In Next.js runtime
    return import("next/cache").then(({ revalidateTag, revalidatePath }) => {
      try {
        revalidateTag("public-content");
        revalidateTag(`public-${entityType}`);
        revalidatePath("/");
        if (["announcements", "events", "worship_services", "media", "media_assets"].includes(entityType)) {
          revalidatePath("/pengumuman");
        }
        if (entityType === "announcements") revalidatePath("/sitemap.xml");
        if (entityType === "events" || entityType === "worship_services") revalidatePath("/kegiatan");
        if (entityType === "schedules") revalidatePath("/sekolah-sabat");
        if (entityType === "church_people" || entityType === "church_assignments") revalidatePath("/tentang-kami/pelayan-jemaat", "layout");
        if (
          entityType === "media" ||
          entityType === "media_assets" ||
          entityType === "media_albums"
        ) {
          revalidatePath("/media");
          revalidateTag("public-media");
          revalidateTag("media-assets");
          revalidateTag("media-albums");
        }
        if (entityType === "site_section_media") {
          revalidateTag("site-section-media");
          revalidatePath("/");
          revalidatePath("/sekolah-sabat");
          revalidatePath("/tentang-kami");
          revalidatePath("/staff");
        }
      } catch (innerErr) {
        console.warn("Revalidation warning:", innerErr);
      }
    }).catch(() => {
      // Ignored outside Next.js
    });
  } catch (err) {
    console.warn("triggerPublicRevalidation error:", err);
  }
}
