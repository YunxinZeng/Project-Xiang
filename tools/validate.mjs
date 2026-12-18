import { createHash } from 'node:crypto'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import { apply, validate } from '../src/geo/contributions.ts'
import { partition } from '../src/geo/geo.ts'
import { route } from '../src/geo/navigation.ts'
const load = (file) => JSON.parse(fs.readFileSync(file, 'utf8'))
const d = validate(
  load(process.argv.slice(2).find((a) => !a.startsWith('--')) || 'public/content/district.json'),
)
if (d.changes.length)
  assert.ok(
    !['本地绘制', '仅本地预览'].some((v) => [d.license, d.source].includes(v)),
    '贡献需要注明来源和许可',
  )
const city = apply(load('public/xiang.json'), d)
const { tiles, lines } = partition(city)
for (const layer of ['buildings', 'facilities', 'roads']) {
  const list = city[layer]
  assert.equal(list.length, new Set(list.map((b) => b.id)).size, layer)
}
const read = (name) => load('public/content/' + name + '.json')
for (const name of ['missions', 'vehicles']) {
  const list = read(name)
  assert.equal(list.length, new Set(list.map((b) => b.id)).size)
  for (const a of list) {
    assert.ok(
      a.name &&
        typeof a.name === 'string' &&
        a.name.length < 50 &&
        !/[<>]/.test(a.name) &&
        /^[a-z0-9_-]+$/i.test(a.id),
    )
    if (name === 'missions') {
      assert.ok(a.steps.length > 1 && a.reward > 0 && Number.isInteger(a.reward))
      let p = [-125.9, -129]
      for (const [x, z, task] of a.steps) {
        assert.ok(task && Number.isFinite(x) && Number.isFinite(z) && route(p, [x, z], lines, false).length)
        p = [x, z]
      }
    } else assert.ok(a.accel > 0 && a.top > 1 && /^#[a-f0-9]{6}$/i.test(a.paint))
  }
}
assert.ok(read('vehicles').some((v) => v.taxi))
for (const car of read('vehicles')) {
  if (car.requires)
    assert.ok(
      read('missions').some((j) => j.id === car.requires && j.seconds > 0 && Number.isFinite(j.parkingYaw)),
    )
}
const stats = {
  buildings: city.buildings.length,
  roads: city.roads.length,
  facilities: city.facilities.length,
  tiles: tiles.length,
  osmHeight: city.buildings.filter((b) => b.measured).length,
  levelsOnly: city.buildings.filter((b) => !b.measured && b.levels).length,
  width: city.roads.filter((r) => r.source === 'osm-width').length,
  lanes: city.roads.filter((r) => r.lanes).length,
  sidewalk: city.roads.filter((r) => r.sidewalk != null).length,
}
console.log(stats)
fs.mkdirSync('artifacts', { recursive: true })
fs.writeFileSync('artifacts/coverage.json', JSON.stringify(stats, null, 2))
const landmarks = read('landmarks')
assert.equal(landmarks.version, 1)
assert.equal(new Set(landmarks.features.map((a) => a.id)).size, landmarks.features.length)
for (const a of landmarks.features) {
  assert.ok(a.confidence && a.source)
  if (a.road) assert.ok(city.roads.some((r) => r.id === a.road))
  if (a.facility) assert.ok(city.facilities.some((f) => f.id === a.facility))
  if (a.osm) assert.ok(city.buildings.some((b) => b.id === a.osm && (!a.height || b.h === a.height)))
  if (a.art) {
    const art = a.art
    assert.ok(art.height > 0 && Number.isFinite(art.yaw) && art.source)
    if (!art.file) {
      assert.equal(art.rights, 'reference')
      continue
    }
    assert.match(art.file, /^art\/[a-z0-9.-]+\.glb$/)
    assert.ok(['development', 'release'].includes(art.rights) && art.evidence?.trim())
    if (process.argv.includes('--release')) assert.equal(art.rights, 'release', 'development asset in release')
    const data = fs.readFileSync('public/' + art.file)
    assert.equal(createHash('sha256').update(data).digest('hex'), art.sha256)
    assert.equal(data.readUInt32LE(0), 0x46546c67)
    assert.equal(data.readUInt32LE(8), data.length)
    const json = JSON.parse(data.toString('utf8', 20, 20 + data.readUInt32LE(12)))
    assert.ok(json.buffers.every((b) => !b.uri) && !json.images?.some((i) => i.uri))
  }
}
for (const name of ['male', 'female']) {
  const file = fs.readFileSync('public/people/' + name + '.glb')
  assert.equal(file.readUInt32LE(0), 0x46546c67)
  assert.equal(file.readUInt32LE(8), file.length)
  const gltf = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12)))
  assert.ok(gltf.buffers.every((b) => !b.uri) && !gltf.images?.some((a) => a.uri))
  assert.ok(gltf.skins[0].joints.length >= 60)
  const primitive = gltf.meshes[0].primitives[0]
  for (const key of ['POSITION', 'NORMAL', 'WEIGHTS_0', 'JOINTS_0', 'COLOR_0'])
    assert.ok(gltf.accessors[primitive.attributes[key]].count > 10000)
}
const statue = fs.readFileSync('public/people/huangxing.glb')
const bronze = JSON.parse(statue.toString('utf8', 20, 20 + statue.readUInt32LE(12)))
assert.equal(bronze.nodes[0].name, 'HuangXing')
assert.equal(bronze.skins, undefined)
assert.ok(bronze.accessors[0].count > 10000 && Math.abs(bronze.accessors[0].max[1] - 5.7) < 0.001)
const grain = fs.readFileSync('public/grain.ktx2')
assert.equal(grain.readUInt32LE(40), 11)
assert.ok(fs.existsSync('public/basis/LICENSE') && fs.existsSync('public/people/CC0.md'))

if (fs.existsSync('public/art')) {
  for (const file of fs.readdirSync('public/art'))
    assert.ok(
      landmarks.features.some((a) => a.art?.file === 'art/' + file),
      'unregistered art asset ' + file,
    )
}
