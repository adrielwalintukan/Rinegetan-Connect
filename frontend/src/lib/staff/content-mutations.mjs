/**
 * Server-side mutation and validation rules for staff CMS operations.
 */
import { slugify } from "../content/slug.mjs";
import { UserFacingError } from "../api/errors.mjs";
import { normalizeWorshipForm } from "../worship/services.mjs";
import { assertCan, ENTITY_MODULE } from "./permissions.mjs";

export const SUPPORTED_ENTITIES = [
  "announcements",
  "events",
  "schedules",
  "media_assets",
  "worship_services",
  "church_people",
  "church_assignments",
];

export const VALID_STATUSES = ["draft", "published", "archived"];

/**
 * Validates if the target status is a valid lifecycle status.
 * @param {string | null | undefined} currentStatus
 * @param {string | null | undefined} newStatus
 * @returns {boolean}
 */
export function validateStatusTransition(currentStatus, newStatus) {
  if (!newStatus || typeof newStatus !== "string") {
    return false;
  }
  return VALID_STATUSES.includes(newStatus);
}

/**
 * Validates that permanent deletion includes a meaningful explanation.
 * @param {unknown} reason
 * @returns {{ valid: boolean; reason?: string; message?: string }}
 */
export function validateDeletePayload(reason) {
  if (typeof reason !== "string") {
    return { valid: false, message: "Alasan penghapusan wajib diisi berupa teks" };
  }
  const trimmed = reason.trim();
  if (trimmed.length < 5) {
    return { valid: false, message: "Alasan penghapusan minimal 5 karakter" };
  }
  return { valid: true, reason: trimmed };
}

/**
 * Asserts the caller may add, change or publish this entity (the module's kelola right).
 * @param {string[]} permissions @param {string} entityType
 */
export function assertCanMutateStatus(permissions, entityType) {
  assertCan(permissions, `${ENTITY_MODULE[/** @type {keyof typeof ENTITY_MODULE} */ (entityType)]}.kelola`);
}

/**
 * Asserts the caller may permanently delete this entity (the module's hapus right).
 * @param {string[]} permissions @param {string} entityType
 */
export function assertCanDeletePermanently(permissions, entityType) {
  assertCan(permissions, `${ENTITY_MODULE[/** @type {keyof typeof ENTITY_MODULE} */ (entityType)]}.hapus`, "Peran Anda tidak memiliki hak menghapus permanen.");
}

/**
 * Whitelist of allowed database columns per entity type to prevent invalid column errors.
 */
export const ALLOWED_FIELDS = {
  announcements: [
    "visible_until",
    "title",
    "slug",
    "summary",
    "body",
    "cover_asset_id",
    "status",
    "published_at",
  ],
  events: [
    "announce",
    "auto_reminder",
    "title",
    "slug",
    "summary",
    "body",
    "starts_at",
    "ends_at",
    "all_day",
    "timezone",
    "venue",
    "cover_asset_id",
    "status",
    "published_at",
  ],
  schedules: [
    "name",
    "slug",
    "day_of_week",
    "start_time",
    "end_time",
    "location",
    "category",
    "status",
  ],
  worship_services: [
    "service_type",
    "service_date",
    "start_time",
    "end_time",
    "location",
    "host_family",
    "small_group",
    "flyer_asset_id",
    "notes",
    "roles",
    "announce",
    "auto_reminder",
    "status",
  ],
  church_people: ["full_name", "honorific", "photo_asset_id"],
  church_assignments: ["term_year", "person_id", "category", "unit", "role", "position", "status"],
  media_assets: [
    "hidden_at",
    "hidden_reason",
    "status",
    "alt_text",
    "caption",
    "category",
    "public_download_enabled",
    "show_in_gallery",
  ],
};

/**
 * Appends +08:00 offset to local YYYY-MM-DDTHH:mm if no offset/Z is present.
 * @param {string} dt
 * @returns {string}
 */
export function normalizeWitaDateTime(dt) {
  const trimmed = dt.trim();
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/.test(trimmed)) {
    const withSecs = trimmed.length === 16 ? `${trimmed}:00` : trimmed;
    return `${withSecs}+08:00`;
  }
  return trimmed;
}

/**
 * Trims every text of a church_people / church_assignments payload; blank optional values become null.
 * Length and enum limits stay with the database checks.
 * @param {Record<string, unknown>} form
 */
export function normalizeChurchForm(form) {
  const result = { ...form };
  for (const key of ["full_name", "honorific", "unit", "role", "category", "person_id", "photo_asset_id"]) {
    if (typeof result[key] === "string") result[key] = result[key].replace(/\s+/g, " ").trim();
  }
  for (const key of ["honorific", "photo_asset_id"]) if (result[key] === "") result[key] = null;
  for (const key of ["term_year", "position"]) {
    if (typeof result[key] === "string" && result[key] !== "") result[key] = Number(result[key]);
  }
  return result;
}

/**
 * Sanitizes and normalizes payload for saving an entity.
 * Strips unknown fields (e.g. invalid category on events) and ensures valid timestamps.
 * @param {string} entityType
 * @param {Record<string, unknown>} rawData
 * @returns {Record<string, unknown>}
 */
export function sanitizeSavePayload(entityType, rawData) {
  const allowed = ALLOWED_FIELDS[entityType];
  if (!allowed || !rawData || typeof rawData !== "object") return rawData;

  const result = {};
  for (const key of allowed) {
    if (key in rawData && rawData[key] !== undefined) {
      result[key] = rawData[key];
    }
  }

  if ("announce" in result && typeof result.announce !== "boolean") {
    throw new UserFacingError("Pilihan pengumuman tidak valid.");
  }
  if ("auto_reminder" in result && typeof result.auto_reminder !== "boolean") {
    throw new UserFacingError("Pilihan pengingat otomatis tidak valid.");
  }
  if ("visible_until" in result) {
    if (result.visible_until === "") result.visible_until = null;
    const date = result.visible_until;
    if (date !== null && (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)
      || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date)) {
      throw new UserFacingError("Tanggal tampil sampai tidak valid.");
    }
  }

  // Format events starts_at and ends_at for WITA (UTC+8) and handle summary fallback
  if (entityType === "events") {
    if (!result.summary && rawData.description) {
      result.summary = String(rawData.description).slice(0, 500);
    }
    if (typeof result.starts_at === "string" && result.starts_at) {
      result.starts_at = normalizeWitaDateTime(result.starts_at);
    }
    if (typeof result.ends_at === "string" && result.ends_at) {
      result.ends_at = normalizeWitaDateTime(result.ends_at);
    }
    if (!result.venue) {
      result.venue = "GMAHK Rinegetan";
    }
    if (!result.timezone) {
      result.timezone = "Asia/Makassar";
    }
  }

  if (entityType === "announcements") {
    if (!result.summary && rawData.description) {
      result.summary = String(rawData.description).slice(0, 500);
    }
  }

  // Trust boundary: trim every text and drop blank names; the DB check validates the rest.
  if (entityType === "worship_services") return normalizeWorshipForm(result);
  if (entityType === "church_people" || entityType === "church_assignments") return normalizeChurchForm(result);

  if (result.cover_asset_id === "") {
    result.cover_asset_id = null;
  }

  return result;
}


/** DB length limits per table, minus room for a "-20" suffix. */
const SLUG_MAX = { announcements: 216, events: 216, schedules: 216 };
const MAX_SLUG_ATTEMPTS = 20;

/**
 * Sanitizes a save payload and owns the slug: generated from the title/name on create, never changed on edit.
 * @param {string} entityType
 * @param {Record<string, unknown>} rawData
 * @param {boolean} isUpdate
 */
export function prepareSavePayload(entityType, rawData, isUpdate) {
  // A linked announcement toggles one column. Full form defaults would overwrite the venue or roster.
  if (isUpdate && (entityType === "events" || entityType === "worship_services")
    && Object.keys(rawData).length === 1 && typeof rawData.announce === "boolean") {
    return { announce: rawData.announce };
  }
  const payload = sanitizeSavePayload(entityType, rawData);
  if (!(entityType in SLUG_MAX)) return payload;
  if (isUpdate) {
    delete payload.slug;
  } else {
    payload.slug = slugify(payload.title ?? payload.name, SLUG_MAX[/** @type {keyof typeof SLUG_MAX} */ (entityType)]);
  }
  return payload;
}

/**
 * Inserts, adding -2, -3, ... to the slug while it collides with an existing row.
 * @param {(payload: Record<string, unknown>) => PromiseLike<{ data: any, error: any }>} insert
 * @param {Record<string, unknown>} payload
 */
export async function insertWithUniqueSlug(insert, payload) {
  const base = String(payload.slug);
  for (let attempt = 1; attempt <= MAX_SLUG_ATTEMPTS; attempt += 1) {
    const slug = attempt === 1 ? base : `${base}-${attempt}`;
    const { data, error } = await insert({ ...payload, slug });
    if (!error) return data;
    if (error.code !== "23505") throw error;
  }
  throw new UserFacingError("Sudah ada terlalu banyak konten dengan judul ini. Gunakan judul lain.");
}
