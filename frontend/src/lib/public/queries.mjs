import { createClient } from "@supabase/supabase-js";
import { resolveWeeklyOccurrences } from "../schedule-wita.mjs";
import { getMediaPublicUrl } from "../media/url.mjs";
import { latestTerm } from "../church/servants-public.mjs";
import { upcomingServices } from "../worship/services.mjs";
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

/**
 * Formats event timestamps into readable WITA date and time string.
 * @param {string | null | undefined} startsAt
 * @param {string | null | undefined} endsAt
 * @returns {{ date: string; time: string }}
 */
export function formatEventWita(startsAt, endsAt) {
  if (!startsAt) return { date: "", time: "WITA" };
  try {
    const start = new Date(startsAt);
    if (isNaN(start.getTime())) return { date: "", time: "WITA" };
    const df = new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Makassar",
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
    });
    const tf = new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Makassar",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    const dateStr = df.format(start);
    const startTime = tf.format(start).replace(":", ".");
    if (!endsAt) {
      return { date: dateStr, time: `${startTime} WITA` };
    }
    const end = new Date(endsAt);
    if (isNaN(end.getTime())) {
      return { date: dateStr, time: `${startTime} WITA` };
    }
    const endTime = tf.format(end).replace(":", ".");
    return { date: dateStr, time: `${startTime} – ${endTime} WITA` };
  } catch {
    return { date: "", time: "WITA" };
  }
}

export async function getPublishedEvents() {
  const client = getPublicClient();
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

    const rawEvents = await attachCoverUrls(client, data || []);

    return rawEvents.map((event) => {
      const dt = formatEventWita(event.starts_at, event.ends_at);
      return {
        ...event,
        image_url: event.image_url || event.image || null,
        start_date: dt.date,
        date: dt.date,
        start_time: dt.time,
        time: dt.time,
        location: event.venue || event.location || "Gereja GMAHK Rinegetan",
        venue: event.venue || event.location || "Gereja GMAHK Rinegetan",
      };
    });
  } catch (err) {
    console.error("Failed to query events:", err);
    return [];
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

/** Published duty rosters from today (WITA) through 14 days ahead. RLS already hides drafts from anon. */
export async function getUpcomingWorshipServices() {
  const client = getPublicClient();
  if (!client) return [];
  try {
    const today = witaToday();
    const { data, error } = await client
      .from("worship_services")
      .select("*")
      .eq("status", "published")
      .gte("service_date", today)
      .order("service_date", { ascending: true })
      .order("start_time", { ascending: true })
      .limit(40);
    if (error) {
      console.error("Error fetching worship services:", error.code ?? "unknown");
      return [];
    }
    return upcomingServices(data || [], today, 14);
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

export async function getPublishedDepartments() {
  const client = getPublicClient();
  if (!client) return [];
  try {
    const { data, error } = await client
      .from("departments")
      .select("*")
      .eq("status", "published")
      .order("name", { ascending: true });
    if (error) {
      console.error("Error fetching published departments:", error);
      return [];
    }
    return data || [];
  } catch (err) {
    console.error("Failed to query departments:", err);
    return [];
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
      if (entityType === "events" || entityType === "worship_services") hooks.revalidatePath("/kegiatan");
      if (entityType === "schedules") hooks.revalidatePath("/sekolah-sabat");
      if (entityType === "departments") hooks.revalidatePath("/pelayanan");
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
        if (entityType === "events" || entityType === "worship_services") revalidatePath("/kegiatan");
        if (entityType === "schedules") revalidatePath("/sekolah-sabat");
        if (entityType === "departments") revalidatePath("/pelayanan");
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
