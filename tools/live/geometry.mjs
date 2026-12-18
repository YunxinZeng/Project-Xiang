import { apply } from '../../src/geo/contributions.ts'
import { partition } from '../../src/geo/geo.ts'
// Build a DXR proxy from the same authored footprints and heights as the city.
// No random infill. Three.js only needs to be installed on the build machine.
import { ShapeUtils, Vector2 } from 'three'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
const map = JSON.parse(readFileSync('dist/xiang.json', 'utf8'))
apply(map, JSON.parse(readFileSync('dist/content/district.json', 'utf8')))
partition(map, true)
const vertices = []
function tri(a, b, c, rgb) {
  vertices.push(...a, rgb[0], ...b, rgb[1], ...c, rgb[2])
}
const pavement = [0.125, 0.14, 0.15]
tri([-4000, 0, -4000], [-4000, 0, 4000], [4000, 0, 4000], pavement)
tri([-4000, 0, -4000], [4000, 0, 4000], [4000, 0, -4000], pavement)
for (const b of map.buildings) {
  const pts = b.p.map((p) => new Vector2(...p))
  if (!(b.h > 0) || pts.length < 3) continue
  const color = b.k === 'commercial' || b.h > 80 ? [0.185, 0.225, 0.28] : [0.42, 0.39, 0.35]
  const flat = (v, h) => [v.x, h, v.y]
  const top = pts.map((p) => flat(p, b.h))
  const low = pts.map((p) => flat(p, 0))
  const faces = ShapeUtils.triangulateShape(pts, [])
  for (const [i, j, k] of faces) tri(top[i], top[j], top[k], color)
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length
    tri(low[i], low[j], top[j], color)
    tri(low[i], top[j], top[i], color)
  }
}
if (!vertices.every(Number.isFinite) || vertices.length % 12) throw Error('Bad mesh')
writeFileSync(join(process.argv[2], 'city.tri'), Buffer.from(new Float32Array(vertices).buffer))
console.log('DXR geometry', map.buildings.length, 'footprints', vertices.length / 12, 'triangles')
