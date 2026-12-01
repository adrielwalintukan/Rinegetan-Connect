import assert from "node:assert/strict";
import test from "node:test";
import { FRAME_H, FRAME_W, clampOffset, minScale } from "../src/lib/church/photo-framing.mjs";

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} vs ${b}`);

// Corners of the frame, in the photo's own turned axes, must stay inside the photo.
const covers = (w, h, deg, zoom, ox, oy) => {
  const scale = minScale(w, h, deg) * zoom;
  const rad = (deg * Math.PI) / 180;
  const c = Math.cos(rad), s = Math.sin(rad);
  return [[-1, -1], [1, -1], [-1, 1], [1, 1]].every(([cx, cy]) => {
    const x = (cx * FRAME_W) / 2 - ox, y = (cy * FRAME_H) / 2 - oy;
    return Math.abs(x * c + y * s) <= (w * scale) / 2 + 1e-6 && Math.abs(-x * s + y * c) <= (h * scale) / 2 + 1e-6;
  });
};

test("a level photo only needs the scale that fills the frame", () => {
  near(minScale(1920, 2400, 0), 0.5);
  near(minScale(960, 1200, 0), 1);
  near(minScale(3000, 1200, 0), 1); // a wide photo is limited by its height
});

test("tilting needs more scale, and the frame stays covered at every tilt", () => {
  for (const deg of [-20, -7.5, 3, 12, 20, 90, 180]) {
    assert.ok(minScale(1600, 1200, deg) > 0);
    assert.ok(covers(1600, 1200, deg, 1, 0, 0), `uncovered at ${deg}`);
  }
  assert.ok(minScale(1600, 1200, 10) > minScale(1600, 1200, 0));
});

test("a quarter turn swaps the roles of width and height", () => {
  near(minScale(1200, 1600, 90), minScale(1600, 1200, 0)); // both 1.0: FRAME_H / 1200
});

test("moves that would open a gap are pulled back, others are kept", () => {
  const w = 2000, h = 2400;
  assert.deepEqual(clampOffset(w, h, 0, 1, 0, 0), { ox: 0, oy: 0 });
  const free = clampOffset(w, h, 0, 1.5, 40, -30);
  near(free.ox, 40); near(free.oy, -30);
  for (const [deg, zoom, ox, oy] of [[0, 1, 5000, 5000], [8, 1.2, -9000, 300], [-15, 2, 700, -700], [90, 1.1, 400, 400]]) {
    const out = clampOffset(w, h, deg, zoom, ox, oy);
    assert.ok(covers(w, h, deg, zoom, out.ox, out.oy), `gap left at ${deg}/${zoom}`);
  }
});

test("zooming in widens the room to move", () => {
  const tight = clampOffset(2000, 2400, 0, 1, 9999, 0);
  const wide = clampOffset(2000, 2400, 0, 2, 9999, 0);
  assert.ok(wide.ox > tight.ox);
});
