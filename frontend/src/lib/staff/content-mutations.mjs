/**
 * Server-side mutation and validation rules for staff CMS operations.
 */
import { slugify } from "../content/slug.mjs";
import { UserFacingError } from "../api/errors.mjs";
import { normalizeWorshipForm } from "../worship/services.mjs";

export const SUPPORTED_ENTITIES = [
  "announcements",
  "events",
  "departments",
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
 * Asserts that the caller has authority to mutate content (Editor or Admin).
 * @param {string} role
 */
export function assertCanMutateStatus(role) {
  if (role !== "editor" && role !== "admin") {
    const error = new Error("not_staff: Hanya staff aktif (Editor atau Admin) yang dapat mengelola konten");
    /** @type {any} */ (error).code = "not_staff";
    throw error;
  }
}

/**
 * Asserts that the caller is an Admin for permanent deletion.
 * @param {string} role
 */
export function assertCanDeletePermanently(role) {
  if (role !== "admin") {
    const error = new Error("not_admin: Hanya Admin yang berwenang melakukan penghapusan permanen");
    /** @type {any} */ (error).code = "not_admin";
    throw error;
  }
}

/**
 * Whitelist of allowed database columns per entity type to prevent invalid column errors.
 */
export const ALLOWED_FIELDS = {
  announcements: [
    "title",
    "slug",
    "summary",
    "body",
    "department_id",
    "cover_asset_id",
    "status",
    "published_at",
  ],
  events: [
    "title",
    "slug",
    "summary",
    "body",
    "starts_at",
    "ends_at",
    "all_day",
    "timezone",
    "venue",
    "department_id",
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
  departments: [
    "name",
    "slug",
    "description",
    "status",
  ],
  worship_services: [
    "service_type",
    "service_date",
    "start_time",
    "end_time",
    "location",
    "host_family",
    "notes",
    "roles",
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
  if (result.department_id === "") {
    result.department_id = null;
  }

  return result;
}


/** DB length limits per table, minus room for a "-20" suffix. */
const SLUG_MAX = { announcements: 216, events: 216, schedules: 216, departments: 116 };
const MAX_SLUG_ATTEMPTS = 20;

/**
 * Sanitizes a save payload and owns the slug: generated from the title/name on create, never changed on edit.
 * @param {string} entityType
 * @param {Record<string, unknown>} rawData
 * @param {boolean} isUpdate
 */
export function prepareSavePayload(entityType, rawData, isUpdate) {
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
