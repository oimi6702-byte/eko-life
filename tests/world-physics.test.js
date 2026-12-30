import test from "node:test";
import assert from "node:assert/strict";
import { moveWithCollisions } from "../world-physics.js";

const wall = [
  { minX: 1, maxX: 2, minZ: -2, maxZ: 2 }
];

test("player cannot walk through a wall", () => {
  const p = moveWithCollisions({x:0,z:0}, 3, 0, 0.4, wall);
  assert.ok(p.x <= 0.600001);
});

test("player slides around a wall without entering it", () => {
  const p = moveWithCollisions({x:0,z:0}, 2, 3, 0.4, wall);
  const closestX = Math.max(1, Math.min(2, p.x));
  const closestZ = Math.max(-2, Math.min(2, p.z));
  const distance = Math.hypot(p.x - closestX, p.z - closestZ);

  assert.ok(distance >= 0.399);
  assert.ok(p.z > 2);
});

test("player stays inside world bounds", () => {
  const p = moveWithCollisions({x:0,z:0}, -20, 20, 0.4, [], {
    minX:-6, maxX:6, minZ:-10, maxZ:10
  });
  assert.equal(p.x, -5.6);
  assert.equal(p.z, 9.6);
});

test("free movement works without obstacles", () => {
  const p = moveWithCollisions({x:1,z:2}, 2, -1, 0.4, []);
  assert.ok(Math.abs(p.x - 3) < 1e-9);
  assert.ok(Math.abs(p.z - 1) < 1e-9);
});
