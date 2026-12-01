// frontend/src/lib/church/servant-photo.mjs
// Photo upload for the Pelayan Jemaat form. It reuses /api/staff/media/upload (EXIF cleanup, quota, consent record).

export const PHOTO_ENDPOINT = "/api/staff/media/upload";
export const PHOTO_ACCEPT = "image/jpeg,image/png,image/webp";
/** Vercel rejects request bodies above ~4.5 MB, so photos are shrunk in the browser first. */
export const PHOTO_MAX_SIDE = 1600;
export const PHOTO_MAX_INPUT_BYTES = 15 * 1024 * 1024;

/**
 * The form fields that file the upload as an approved, published portrait. Approved means the person agreed
 * (the dialog makes ticking that box mandatory); the "pelayan" category keeps it out of the public gallery.
 * @param {string} fullName
 */
export function photoFields(fullName) {
  return {
    alt_text: `Foto ${String(fullName).replace(/\s+/g, " ").trim()}`.slice(0, 300),
    category: "pelayan",
    subject_age_group: "general",
    consent_status: "approved",
    auto_publish: "true",
  };
}

/** Largest size that fits in a square of `max`, never enlarging. @param {number} width @param {number} height @param {number} [max] */
export function scaleToFit(width, height, max = PHOTO_MAX_SIDE) {
  if (!(width > 0) || !(height > 0)) return { width: 0, height: 0 };
  const ratio = Math.min(1, max / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * ratio)), height: Math.max(1, Math.round(height * ratio)) };
}

/** Why a chosen file cannot be uploaded, or null. @param {{ type: string, size: number }} file */
export function photoProblem(file) {
  if (!PHOTO_ACCEPT.split(",").includes(file.type)) return "Pilih foto berformat JPG, PNG, atau WebP.";
  if (file.size > PHOTO_MAX_INPUT_BYTES) return "Ukuran foto maksimal 15 MB.";
  return null;
}
