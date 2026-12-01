// Assembles the diorama: ground, the six scenes, the shared fleet, planting, people and cars.
// Scene builders receive { kit, fleet, forest, people, cars } and push placements into the shared lists;
// they return { group, update?(time, u) }.
import * as THREE from 'three';
import { PALETTE as P } from './config.js';
import { Geo, rng, smoothstep, xf } from './util.js';
import { Fleet } from './fleet.js';
import { buildDepot } from './scene-depot.js';
import { buildWarehouse } from './scene-warehouse.js';
import { buildMountain } from './scene-mountain.js';
import { buildPort, buildRail, buildHQ } from './scene-stubs.js';

const CELL = 420; // planting is bucketed so off-screen groves are frustum-culled

function plant(kit, forest) {
  const group = new THREE.Group(), buckets = new Map(), rnd = rng(5150);
  const geos = [...kit.geo.trees, kit.geo.bush];
  for (const t of forest) {
    const key = `${t.v}|${Math.floor(t.x / CELL)}|${Math.floor(t.z / CELL)}`;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(t);
  }
  for (const [key, list] of buckets) {
    const mesh = kit.instanced(geos[+key.split('|')[0]], list.length);
    list.forEach((t, i) => { const s = t.s || 1; kit.place(mesh, i, t.x, t.y || 0, t.z, rnd() * 6.283, s, s * (0.9 + rnd() * 0.22), s); });
    mesh.computeBoundingSphere();
    group.add(mesh);
  }
  return group;
}

function crowd(kit, geometry, list) {
  const mesh = kit.instanced(geometry, Math.max(1, list.length));
  mesh.count = list.length;
  list.forEach((p, i) => kit.place(mesh, i, p.x, p.y || 0, p.z, p.ry || 0));
  mesh.frustumCulled = false;
  return mesh;
}

export function createWorld({ scene, kit }) {
  const fleet = new Fleet(kit, 64);
  const ctx = { kit, fleet, forest: [], people: [], cars: [] };

  const ground = kit.mesh(new Geo().add(new THREE.PlaneGeometry(5600, 5600), P.clay, xf(-150, 0, -420, -Math.PI / 2, 0, 0)), { cast: false });
  const depot = buildDepot(ctx), warehouse = buildWarehouse(ctx), mountain = buildMountain(ctx);
  const later = [buildPort(ctx), buildRail(ctx), buildHQ(ctx)];
  scene.add(ground, depot.group, warehouse.group, mountain.group, ...later.map((s) => s.group));
  scene.add(fleet.tractors, fleet.trailers, plant(kit, ctx.forest), crowd(kit, kit.geo.person, ctx.people), crowd(kit, kit.geo.car, ctx.cars));

  /** Advance the world. u is the rail position (0..5). */
  function update(time, u) {
    const cut = smoothstep(0.1, 0.74, u);
    depot.setCut(cut);
    const inside = cut > 0.002 && u < 2.6;
    warehouse.group.visible = inside;
    if (inside) warehouse.update(time);
    fleet.update(time);
    for (let k = 0; k < later.length; k++) later[k].update(time, u);
  }

  return { update, groundY: (x, z) => Math.max(0, mountain.heightAt(x, z)) };
}
