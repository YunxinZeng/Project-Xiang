// Asset budget. Object counts cover only the new shell and all four rims, excluding
// the shared suspension, interior, light sources, shadow plane and the city.
import { coachwork, forged } from '../src/vehicles/coachwork.ts'
import * as T from 'three/webgpu'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
const catalog = (name) => JSON.parse(fs.readFileSync('public/content/' + name + '.json', 'utf8'))
const heroes = catalog('avatars').map(({ id, name, gender }) => {
  const data = fs.readFileSync('public/people/' + id + '.glb')
  const gltf = JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)).toString())
  const parts = gltf.meshes.flatMap((m) => m.primitives)
  const png = gltf.bufferViews[gltf.images[0].bufferView]
  const offset = 28 + data.readUInt32LE(12) + (png.byteOffset || 0)
  const row = {
    id,
    name,
    gender,
    bytes: data.length,
    triangles: parts.reduce((n, p) => n + gltf.accessors[p.indices].count / 3, 0),
    vertices: parts.reduce((n, p) => n + gltf.accessors[p.attributes.POSITION].count, 0),
    bones: gltf.skins[0].joints.length,
    face: [data.readUInt32BE(offset + 16), data.readUInt32BE(offset + 20)],
    sha256: createHash('sha256').update(data).digest('hex'),
  }
  assert.deepEqual(row.face, [4096, 4096])
  assert.ok(parts.length >= 8 && row.triangles > 100000 && row.triangles <= 200000)
  row.atlas = row.face
  delete row.face
  row.clips = gltf.animations.map((a) => a.name)
  row.materials = gltf.materials.map((m) => m.name)
  return row
})
const vehicles = catalog('vehicles')
  .filter((c) => c.profile)
  .map(({ id, name, profile }) => {
    const mat = () => new T.MeshStandardMaterial()
    const accent = mat()
    const shell = coachwork(profile, mat(), accent, mat(), mat(), mat())
    const parts = [shell, forged(profile.kit, -1, accent), forged(profile.kit, 1, accent)]
    const hash = createHash('sha256')
    let triangles = 0,
      meshes = 0
    for (const group of parts)
      group.traverse((m) => {
        if (!m.isMesh) return
        const w = group === shell ? 1 : 2
        meshes += w
        const p = m.geometry.getAttribute('position')
        hash.update(Buffer.from(p.array.buffer, p.array.byteOffset, p.array.byteLength))
        triangles += (w * (m.geometry.index?.count ?? p.count)) / 3
      })
    return { id, name, kit: profile.kit, triangles, meshes, sha256: hash.digest('hex') }
  })
for (const group of [heroes, vehicles]) {
  assert.equal(group.length, 10)
  assert.equal(new Set(group.map((e) => e.sha256)).size, 10)
  console.log(
    group.length,
    Math.min(...group.map((e) => e.triangles)),
    Math.max(...group.map((e) => e.triangles)),
  )
}
fs.mkdirSync('artifacts/audit', { recursive: true })
fs.writeFileSync('artifacts/audit/models.json', JSON.stringify({ heroes, vehicles }, null, 2))
