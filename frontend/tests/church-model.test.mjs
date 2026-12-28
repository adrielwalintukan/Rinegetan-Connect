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

test("front canopy has a level eave and symmetric gable; main roof has matching eave heights", () => {
  const glb = readFileSync(new URL("../public/models/rinegetan-church.glb", import.meta.url));
  const jsonLength = glb.readUInt32LE(12);
  const model = JSON.parse(glb.toString("utf8", 20, 20 + jsonLength));
  const binStart = 28 + jsonLength;
  const vertices = (name) => {
    const mesh = model.meshes.find((m) => m.name === name);
    assert.ok(mesh, name);
    const result = [];
    for (const primitive of mesh.primitives) {
      const accessor = model.accessors[primitive.attributes.POSITION];
      const view = model.bufferViews[accessor.bufferView];
      assert.equal(accessor.componentType, 5126);
      assert.equal(accessor.type, "VEC3");
      const start = binStart + (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
      for (let i = 0; i < accessor.count; i++) {
        const offset = start + i * (view.byteStride ?? 12);
        result.push([glb.readFloatLE(offset), glb.readFloatLE(offset + 4), glb.readFloatLE(offset + 8)]);
      }
    }
    return result;
  };
  const canopy = vertices("porch-roof").filter(([, , z]) => z > 8.3);
  assert.ok(canopy.length >= 5);
  const low = Math.min(...canopy.map(([, y]) => y));
  const high = Math.max(...canopy.map(([, y]) => y));
  const eaves = canopy.filter(([, y]) => Math.abs(y - low) < 0.001);
  assert.ok(eaves.length >= 4, "all front horizontal fascia corners share one height");
  const peak = canopy.find(([, y]) => Math.abs(y - high) < 0.001);
  assert.ok(peak && high > low);
  const left = eaves.filter(([x]) => x < peak[0]).sort((a, b) => b[0] - a[0])[0];
  const right = eaves.filter(([x]) => x > peak[0]).sort((a, b) => a[0] - b[0])[0];
  assert.ok(left && right);
  assert.ok(Math.abs((peak[0] - left[0]) - (right[0] - peak[0])) < 0.002, "gable slopes are symmetric around the centered apex");
  const roof = vertices("roof-blue");
  const ridgeHeight = Math.max(...roof.map(([, y]) => y));
  const ridgeXs = roof.filter(([, y]) => Math.abs(y - ridgeHeight) < 0.001).map(([x]) => x);
  const ridgeCenter = (Math.min(...ridgeXs) + Math.max(...ridgeXs)) / 2;
  assert.ok(Math.abs(peak[0] - ridgeCenter) < 0.025, "porch apex must align with the main roof ridge");
  const leftEave = roof.filter(([x]) => x < -5);
  const rightEave = roof.filter(([x]) => x > 5);
  assert.ok(leftEave.length && rightEave.length);
  assert.ok(Math.abs(Math.min(...leftEave.map(([, y]) => y)) - Math.min(...rightEave.map(([, y]) => y))) < 0.025, "both main roof eaves align");
});
