/**
 * EKO LIFE collision system.
 * Circle-vs-box collision on the X/Z ground plane.
 */
export function moveWithCollisions(position, dx, dz, radius, boxes = [], bounds = null) {
  let x = position.x;
  let z = position.z;

  const distance = Math.hypot(dx, dz);
  const stepSize = Math.max(0.05, radius * 0.4);
  const steps = Math.max(1, Math.ceil(distance / stepSize));
  const stepX = dx / steps;
  const stepZ = dz / steps;

  for (let i = 0; i < steps; i++) {
    x = resolve(x + stepX, z, radius, boxes, "x");
    z = resolve(x, z + stepZ, radius, boxes, "z");

    if (bounds) {
      x = clamp(x, bounds.minX + radius, bounds.maxX - radius);
      z = clamp(z, bounds.minZ + radius, bounds.maxZ - radius);
    }
  }

  return { x, z };
}

function resolve(x, z, radius, boxes, axis) {
  for (let pass = 0; pass < 4; pass++) {
    let changed = false;

    for (const box of boxes) {
      const closestX = clamp(x, box.minX, box.maxX);
      const closestZ = clamp(z, box.minZ, box.maxZ);

      const dx = x - closestX;
      const dz = z - closestZ;
      const distanceSq = dx * dx + dz * dz;

      if (distanceSq >= radius * radius) continue;

      if (distanceSq > 1e-10) {
        const distance = Math.sqrt(distanceSq);
        const push = radius - distance;

        if (axis === "x") x += (dx / distance) * push;
        else z += (dz / distance) * push;
      } else if (axis === "x") {
        x = Math.abs(x - box.minX) < Math.abs(box.maxX - x)
          ? box.minX - radius
          : box.maxX + radius;
      } else {
        z = Math.abs(z - box.minZ) < Math.abs(box.maxZ - z)
          ? box.minZ - radius
          : box.maxZ + radius;
      }

      changed = true;
    }

    if (!changed) break;
  }

  return axis === "x" ? x : z;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}
