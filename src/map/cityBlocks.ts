import type { Feature } from 'geojson';
import polygonClipping, { type Polygon } from 'polygon-clipping';
import { anchorOf, pointInRing, ringBounds } from './geo';

type Id = string | number;
interface Footprint {
  id: Id;
  polygon: number[][][];
  bounds: ReturnType<typeof ringBounds>;
  area: number;
  h: number;
  base: number;
}

// CARTO may encode a wing as another whole building. Only discard a solid
// when every loaded fragment fits inside the same ground-level shell.
function covers(outer: Footprint, inner: Footprint) {
  if (outer.id === inner.id || outer.base !== 0 || outer.h < inner.h || outer.area < inner.area) return false;
  const [w, s, e, n] = outer.bounds;
  const [x, y, r, t] = inner.bounds;
  if (x < w || y < s || r > e || t > n) return false;
  // Coincident copies need a stable winner independent of tile order.
  if (outer.area === inner.area && outer.h === inner.h && String(outer.id) > String(inner.id)) return false;
  try {
    return polygonClipping.difference(inner.polygon as Polygon, outer.polygon as Polygon).length === 0;
  } catch {
    return false; // Keep malformed tile geometry visible.
  }
}
export interface BlockGeometry {
  id: Id;
  h: number;
  shape: Id;
  members: Id[];
}

/** Associate CARTO's tower parts with their smallest containing building.
 * Index polygon fragments by neighbourhood cell so tile seams and courtyards
 * are handled without a whole-city polygon scan for each part. */
export function cityBlocks(features: readonly Feature[], shells?: Map<Id, Id>, roofOverlaps?: Map<Id, Id>) {
  const blocks = new Map<Id, BlockGeometry>();
  const cells = new Map<string, Footprint[]>();
  const fragments: Footprint[] = [];
  const parts = new Map<Id, { lng: number; lat: number; h: number; base: number }>();
  const cell = (n: number) => Math.floor(n * 500);
  for (const f of features) {
    if (f.id == null || (f.geometry.type !== 'Polygon' && f.geometry.type !== 'MultiPolygon')) continue;
    const p = f.properties ?? {};
    const h = Number(p.render_height ?? p.height ?? 8);
    const part = p.kind === 'building_part';
    const base = Number(p.render_min_height ?? p.min_height ?? 0);
    if (part) {
      const at = anchorOf(f.geometry);
      if (at && !parts.has(f.id)) parts.set(f.id, { lng: at[0], lat: at[1], h, base });
    } else if (!blocks.has(f.id)) blocks.set(f.id, { id: f.id, shape: f.id, h, members: [f.id] });
    const polygons = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    for (const polygon of polygons) {
      if (!polygon[0]?.length) continue;
      const bounds = ringBounds(polygon[0]);
      const [west, south, east, north] = bounds;
      const entry = { id: f.id, polygon, bounds, h, base, area: (east - west) * (north - south) };
      if (shells) fragments.push(entry);
      if (part) continue;
      for (let x = cell(west); x <= cell(east); x++) for (let y = cell(south); y <= cell(north); y++) {
        const key = x + ',' + y;
        const bucket = cells.get(key);
        if (bucket) bucket.push(entry);
        else cells.set(key, [entry]);
      }
    }
  }
  if (shells) {
    shells.clear();
    roofOverlaps?.clear();
    const exposed = new Set<Id>();
    for (const fragment of fragments) {
      const { id, bounds: [x, y, r, t] } = fragment;
      if (exposed.has(id)) continue;
      const previous = shells.get(id);
      const outer = cells.get(cell(x) + ',' + cell(y))?.find(candidate =>
        (previous === undefined || candidate.id === previous) && covers(candidate, fragment));
      if (outer) shells.set(id, outer.id);
      else {
        shells.delete(id);
        exposed.add(id);
        // A wing may project just beyond the main roof. Keep its walls
        // and exposed roof, separating only coincident roof elevations.
        if (!roofOverlaps) continue;
        const cx = (x + r) / 2;
        const cy = (y + t) / 2;
        const roof = cells.get(cell(cx) + ',' + cell(cy))?.find(candidate =>
          candidate.id !== id && candidate.area > fragment.area && candidate.h === fragment.h &&
          pointInRing(cx, cy, candidate.polygon[0]) &&
          !candidate.polygon.slice(1).some(hole => pointInRing(cx, cy, hole)));
        if (roof) roofOverlaps.set(id, roof.id);
      }
    }
  }
  for (const [id, p] of parts) {
    if (blocks.has(id)) continue;
    const nearby = cells.get(cell(p.lng) + ',' + cell(p.lat)) ?? [];
    let parent: Id | undefined;
    let area = Infinity;
    for (const entry of nearby) {
      if (entry.area >= area || !pointInRing(p.lng, p.lat, entry.polygon[0])) continue;
      if (entry.polygon.slice(1).some(hole => pointInRing(p.lng, p.lat, hole))) continue;
      parent = entry.id;
      area = entry.area;
    }
    if (parent === undefined) {
      if (p.base === 0) blocks.set(id, { id, shape: id, h: p.h, members: [id] });
      continue;
    }
    const block = blocks.get(parent)!;
    block.members.push(id);
    if (p.h > block.h) {
      block.h = p.h;
      block.shape = id;
    }
  }
  return [...blocks.values()];
}
