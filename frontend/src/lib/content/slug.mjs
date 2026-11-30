// frontend/src/lib/content/slug.mjs
// Slugs are an internal unique key (and the URL for courses); staff never type them.

/**
 * Lowercase ASCII words joined by "-", matching the DB check ^[a-z0-9]+(?:-[a-z0-9]+)*$.
 * @param {unknown} text
 * @param {number} [maxLength]
 * @returns {string}
 */
export function slugify(text, maxLength = 200) {
  const slug = String(text ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, maxLength)
    .replace(/^-+|-+$/g, "");
  return slug || "konten";
}
