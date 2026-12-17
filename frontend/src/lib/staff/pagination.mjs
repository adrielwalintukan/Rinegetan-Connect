export const PAGE_SIZES = [10, 25, 50, 100];

/**
 * @param {number} total
 * @param {number} page requested 1-based page; clamped to the valid range
 * @param {number} size
 * @returns {{ page: number; pages: number; start: number; end: number }}
 */
export function pageSlice(total, page, size) {
  const pages = Math.max(1, Math.ceil(total / size));
  const current = Math.min(Math.max(1, page), pages);
  const start = (current - 1) * size;
  return { page: current, pages, start, end: Math.min(start + size, total) };
}
