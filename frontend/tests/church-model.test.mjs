import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("church exterior ships as a self-contained, optimized real GLB", () => {
  const glb = readFileSync(new URL("../public/models/rinegetan-church.glb", import.meta.url));
  assert.equal(glb.toString("ascii", 0, 4), "glTF");
  assert.equal(glb.readUInt32LE(4), 2);
  assert.equal(glb.readUInt32LE(8), glb.length);
  const jsonLength = glb.readUInt32LE(12);
  const model = JSON.parse(glb.toString("utf8", 20, 20 + jsonLength));
  assert.ok(model.meshes.length > 1, "separate geometry, not a flat image");
  assert.ok(model.images.length >= 8, "photo-derived materials");
  assert.ok(model.materials.some((material) => material.name === "front" && material.extensions?.KHR_materials_unlit !== undefined), "front photo retains source color");
  assert.ok(model.materials.some((material) => material.name === "side-right" && material.pbrMetallicRoughness?.baseColorTexture), "side photo texture");
  assert.ok(model.images.every((image) => image.bufferView !== undefined && !image.uri));
  assert.ok(glb.length < 3 * 1024 * 1024, "mobile-friendly asset budget");
});
