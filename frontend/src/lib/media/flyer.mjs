// frontend/src/lib/media/flyer.mjs
// Flyer upload from the Kegiatan and Jadwal Ibadah forms. It reuses /api/staff/media/upload (EXIF cleanup, quota, consent record).

/**
 * The form fields that file the upload as an approved, published flyer kept out of the gallery. Approved means the staff
 * member ticked that the image may be shown (the field makes ticking it mandatory).
 * @param {string} title the event or service the flyer belongs to
 */
export function flyerFields(title) {
  const name = String(title ?? "").replace(/\s+/g, " ").trim();
  return {
    alt_text: (name ? `Flyer ${name}` : "Flyer kegiatan jemaat").slice(0, 300),
    category: "umum",
    subject_age_group: "general",
    consent_status: "approved",
    auto_publish: "true",
    show_in_gallery: "false",
  };
}
