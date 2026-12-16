// Pure gesture rules for the C12 photo viewer, kept apart from the component so they can be tested.

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 5;
export const DOUBLE_TAP_ZOOM = 2.4;

/** @param {number} scale */
export const clampZoom = (scale) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(scale * 100) / 100));

/** Double tap or double click: zoom in to 2.4×, or back to 1× when already zoomed. @param {number} scale */
export const toggleZoom = (scale) => (scale > MIN_ZOOM ? MIN_ZOOM : DOUBLE_TAP_ZOOM);

/**
 * What a finished one-finger drag means when the photo is not zoomed.
 * @param {number} dx horizontal travel in px (negative = left) @param {number} dy vertical travel in px (positive = down)
 * @returns {"next" | "prev" | "close" | null}
 */
export function swipeAction(dx, dy) {
  if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.2) return dx < 0 ? "next" : "prev";
  if (dy > 90 && dy > Math.abs(dx) * 1.2) return "close";
  return null;
}

/**
 * Keeps a pan offset inside the area the zoomed photo can move in.
 * @param {number} offset @param {number} scale @param {number} size box width or height in px
 */
export const clampPan = (offset, scale, size) => {
  const limit = ((scale - 1) * size) / 2;
  return Math.max(-limit, Math.min(limit, offset)) + 0; // + 0 turns -0 into 0
};

/**
 * A new zoom level with the pan pulled back inside that level's limits; at 1× the view resets.
 * @param {{ scale: number, x: number, y: number }} view @param {number} scale @param {number} width @param {number} height
 */
export const rescale = (view, scale, width, height) => {
  const next = clampZoom(scale);
  if (next === MIN_ZOOM) return { scale: MIN_ZOOM, x: 0, y: 0 };
  return { scale: next, x: clampPan(view.x, next, width), y: clampPan(view.y, next, height) };
};

/**
 * One finger left a pinch: the remaining finger pans from its own position and the zoom the pinch reached.
 * `pinch` stays set so the last lift is never read as a swipe or tap.
 * @template {{ startX: number, startY: number, view: { scale: number, x: number, y: number } }} G
 * @param {G} gesture @param {{ x: number, y: number }} point @param {{ scale: number, x: number, y: number }} view
 * @returns {G}
 */
export const afterLift = (gesture, point, view) => ({ ...gesture, startX: point.x, startY: point.y, view });
