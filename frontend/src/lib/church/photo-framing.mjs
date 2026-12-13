// frontend/src/lib/church/photo-framing.mjs
// Framing maths for the portrait adjuster: a 4:5 frame over a photo that can be moved, zoomed and rotated.
// Everything is in output pixels; the frame is centred on (0, 0) and the photo centre sits at (ox, oy).

export const FRAME_W = 960;
export const FRAME_H = 1200;
export const MAX_ZOOM = 3;
/** Straighten range in degrees either side of level. */
export const MAX_TILT = 20;

const trig = (deg) => {
  const rad = (deg * Math.PI) / 180;
  return { c: Math.abs(Math.cos(rad)) < 1e-12 ? 0 : Math.cos(rad), s: Math.abs(Math.sin(rad)) < 1e-12 ? 0 : Math.sin(rad) };
};

/** Smallest scale at which a `width` x `height` photo turned by `deg` still covers the whole frame. */
export function minScale(width, height, deg, frameW = FRAME_W, frameH = FRAME_H) {
  const { c, s } = trig(deg);
  return Math.max((frameW * Math.abs(c) + frameH * Math.abs(s)) / width, (frameW * Math.abs(s) + frameH * Math.abs(c)) / height);
}

/** Scale used for drawing: the cover scale times the user's zoom (1 = just covers the frame). */
export const scaleFor = (width, height, deg, zoom) => minScale(width, height, deg) * Math.min(Math.max(zoom, 1), MAX_ZOOM);

/** Keeps the photo covering the frame: a move that would open a gap is pulled back, axis by axis in the photo's own turned axes. */
export function clampOffset(width, height, deg, zoom, ox, oy, frameW = FRAME_W, frameH = FRAME_H) {
  const { c, s } = trig(deg);
  const scale = scaleFor(width, height, deg, zoom);
  const limitU = Math.max(0, (width * scale - frameW * Math.abs(c) - frameH * Math.abs(s)) / 2);
  const limitV = Math.max(0, (height * scale - frameW * Math.abs(s) - frameH * Math.abs(c)) / 2);
  const u = Math.min(limitU, Math.max(-limitU, ox * c + oy * s));
  const v = Math.min(limitV, Math.max(-limitV, -ox * s + oy * c));
  return { ox: u * c - v * s, oy: u * s + v * c };
}

/** Draws the framed photo into a context whose origin is the top-left of a `frameW` x `frameH` frame. */
export function drawFraming(context, image, width, height, deg, zoom, ox, oy, frameW = FRAME_W, frameH = FRAME_H) {
  const ratio = frameW / FRAME_W;
  const scale = scaleFor(width, height, deg, zoom) * ratio;
  context.save();
  context.fillStyle = "#fff";
  context.fillRect(0, 0, frameW, frameH);
  context.translate(frameW / 2 + ox * ratio, frameH / 2 + oy * ratio);
  context.rotate((deg * Math.PI) / 180);
  context.scale(scale, scale);
  context.drawImage(image, -width / 2, -height / 2, width, height);
  context.restore();
}
