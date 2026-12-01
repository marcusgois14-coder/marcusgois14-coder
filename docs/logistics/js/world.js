// Assembles the diorama: ground, the six scenes, the shared fleet, planting, people and cars.
// Scene builders receive { kit, fleet, forest, people, cars } and push placements into the shared lists
// (cars take an optional `color` tint and scale `s`);
// they return { group, update?(time, u) }.
import * as THREE from 'three';
import { PALETTE as P, COAST_Z } from './config.js';
import { Geo, rng, smoothstep, xf } from './util.js';
import { Fleet } from './fleet.js';
import { buildDepot } from './scene-depot.js';
import { buildWarehouse } from './scene-warehouse.js';
import { buildMountain } from './scene-mountain.js';
import { buildPort } from './scene-port.js';
import { buildRail } from './scene-rail.js';
import { buildHQ } from './scene-hq.js';

const CELL = 420;
const WINDOW = [[2.1, 4.15], [3.2, 9], [3.7, 9]]; // rail range in which the port, rail terminal and HQ are drawn // planting is bucketed so off-screen groves are frustum-culled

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
  const tinted = list.some((p) => p.color), mesh = kit.instanced(geometry, Math.max(1, list.length), { color: tinted }), tint = new THREE.Color();
  mesh.count = list.length;
  list.forEach((p, i) => {
    kit.place(mesh, i, p.x, p.y || 0, p.z, p.ry || 0, p.s || 1);
    if (tinted) mesh.setColorAt(i, tint.set(p.color || '#ffffff'));
  });
  mesh.frustumCulled = false;
  return mesh;
}

export function createWorld({ scene, kit }) {
  const fleet = new Fleet(kit, 96);
  const ctx = { kit, fleet, forest: [], people: [], cars: [] };

  const SOUTH = 2380; // the land stops at the coast; the port scene owns the sea and what juts into it
  const ground = kit.mesh(new Geo().add(new THREE.PlaneGeometry(5600, SOUTH - COAST_Z), P.clay, xf(-150, 0, (SOUTH + COAST_Z) / 2, -Math.PI / 2, 0, 0)), { cast: false });
  const depot = buildDepot(ctx), warehouse = buildWarehouse(ctx), mountain = buildMountain(ctx);
  const later = [buildPort(ctx), buildRail(ctx), buildHQ(ctx)];
  scene.add(ground, depot.group, warehouse.group, mountain.group, ...later.map((s) => s.group));
  scene.add(fleet.tractors, fleet.trailers, plant(kit, ctx.forest), crowd(kit, kit.geo.person, ctx.people), crowd(kit, kit.geo.car, ctx.cars));

  /** Advance the world. u is the rail position (0..5). Scenes far outside the view are switched off. */
  function update(time, u) {
    const cut = smoothstep(0.1, 0.74, u);
    depot.group.visible = u < 2.7;
    depot.setCut(cut);
    const inside = cut > 0.002 && u < 2.6;
    warehouse.group.visible = inside;
    if (inside) warehouse.update(time);
    fleet.update(time);
    for (let k = 0; k < later.length; k++) {
      const on = u > WINDOW[k][0] && u < WINDOW[k][1];
      later[k].group.visible = on;
      if (on) later[k].update(time);
    }
  }

  return { update, groundY: (x, z) => Math.max(0, mountain.heightAt(x, z)) };
}
