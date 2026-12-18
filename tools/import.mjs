import fs from 'node:fs'
import { gzipSync, gunzipSync } from 'node:zlib'
import { XMLParser } from 'fast-xml-parser'
import { execFileSync } from 'node:child_process'

const origin = [112.972, 28.1955],
  rad = Math.PI / 180,
  lat = origin[1] * rad
const e2 = 0.00669437999,
  d = 1 - e2 * Math.sin(lat) ** 2
const east = (6378137 * rad * Math.cos(lat)) / Math.sqrt(d),
  north = (6378137 * rad * (1 - e2)) / d ** 1.5
const project = (lon, lat) => [+((lon - origin[0]) * east).toFixed(2), +((origin[1] - lat) * north).toFixed(2)]
const source = { map: '112.968,28.185,112.992,28.206', west: '112.959,28.185,112.9681,28.206' }
const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '',
  isArray: (n) => ['nd', 'tag', 'node', 'way'].includes(n),
})
const facilities = new Map(),
  nodes = new Map(),
  ways = new Map()
fs.mkdirSync('data', { recursive: true })
for (const [key, bbox] of Object.entries(source)) {
  const file = 'data/' + key + '.osm'
  if (process.argv.includes('--download'))
    execFileSync('curl', [
      '-fsSL',
      '--retry',
      '2',
      'https://api.openstreetmap.org/api/0.6/map?bbox=' + bbox,
      '-o',
      file,
    ])
  const raw = process.argv.includes('--download') || process.argv.includes('--raw')
  const snapshot = file + '.gz'
  if (process.argv.includes('--snapshot')) {
    // Minimal redistributable snapshot. Keep only geometry and the tags consumed by this importer.
    const xml = fs
      .readFileSync(file, 'utf8')
      .replace(/ <relation [\s\S]*?<\/relation>/g, '')
      .replace(/ (?:uid|user|timestamp|visible|changeset|version)="[^"]*"/g, '')
      .replace(
        /<tag k="(?!name"|railway"|ref"|sidewalk"|sidewalk:width"|shop"|amenity"|highway"|building"|building:levels"|building:min_level"|height"|width"|lanes"|tunnel"|layer"|location"|oneway"|motor_vehicle"|area"|indoor"|leisure"|landuse"|natural")[^"]*"[^>]*\/>/g,
        '',
      )
      .replace(/ +\n/g, '\n')
      .replace(/\n+/g, '\n')
    fs.writeFileSync(snapshot, gzipSync(xml, { level: 9 }))
  }
  const { osm } = parser.parse(
    raw ? fs.readFileSync(file, 'utf8') : gunzipSync(fs.readFileSync(snapshot)).toString('utf8'),
  )
  for (const { id, lon, lat, tag = [] } of osm.node) {
    const p = project(lon, lat)
    nodes.set(id, p)
    if (!tag.length || Math.max(...p.map(Math.abs)) > 1040) continue
    const t = Object.fromEntries(tag.map(({ k, v }) => [k, v]))
    const k =
      t.railway === 'subway_entrance'
        ? 'metro'
        : t.highway === 'bus_stop'
          ? 'bus'
          : t.highway === 'traffic_signals'
            ? 'signal'
            : t.natural === 'tree'
              ? 'tree'
              : (t.shop || ['restaurant', 'cafe', 'fast_food'].includes(t.amenity)) && t.name
                ? 'shop'
                : null
    if (k)
      facilities.set(id, {
        id: +id,
        k,
        n: (t.name || '') + (k === 'metro' && t.ref ? ' ' + t.ref : ''),
        p: [p],
        source: 'osm',
      })
  }
  for (const w of osm.way) ways.set(w.id, w)
}
const city = {
  copyright: '© OpenStreetMap contributors · ODbL 1.0 https://www.openstreetmap.org/copyright',
  origin,
  east,
  north,
  source,
  buildings: [],
  roads: [],
  parks: [],
  facilities: [...facilities.values()],
}
const widths = {
  trunk: 21,
  primary: 20,
  secondary: 16,
  tertiary: 12,
  residential: 7,
  living_street: 6,
  service: 4.5,
  unclassified: 8,
  pedestrian: 11,
  footway: 2.5,
  path: 2,
  cycleway: 2.4,
}
for (const [id, way] of ways) {
  const t = Object.fromEntries((way.tag || []).map(({ k, v }) => [k, v]))
  if (t.tunnel === 'yes' || t.layer < 0 || t.location === 'underground') continue
  const p = way.nd
    .map((n) => nodes.get(n.ref))
    .filter(Boolean)
    .filter((a, i, arr) => !i || a[0] !== arr[i - 1][0] || a[1] !== arr[i - 1][1])
  if (p.length < 2 || !p.some(([x, z]) => Math.max(Math.abs(x), Math.abs(z)) < 1130)) continue
  const n = t.name || '',
    rec = { id: +id, n, p },
    k = t.highway?.replace('_link', '')
  if (
    t.building &&
    t.building !== 'no' &&
    t.building !== 'roof' &&
    t['building:min_level'] == null &&
    p.length > 3 &&
    p[0] === p.at(-1)
  ) {
    p.pop()
    const levels = parseFloat(t['building:levels']) || 0
    const height = parseFloat(t.height) || 0
    city.buildings.push({
      ...rec,
      h: height || +(levels * 3.35).toFixed(2),
      k: t.building,
      measured: !!height,
      levels,
      source: height ? 'osm-height' : levels ? 'osm-levels' : 'missing',
    })
  } else if (widths[k] && t.area !== 'yes' && !t.indoor) {
    const one = ['yes', '1', '-1'].includes(t.oneway)
    if (t.oneway === '-1') p.reverse()
    const walk = ['footway', 'pedestrian', 'path', 'cycleway'].includes(k) || t.motor_vehicle === 'no'
    const w =
      parseFloat(t.width) || parseFloat(t.lanes) * 3.35 || widths[k] * (one && widths[k] > 10 ? 0.55 : 1)
    city.roads.push({
      ...rec,
      k,
      one,
      walk,
      lanes: parseInt(t.lanes) || 0,
      sidewalk: t.sidewalk === 'no' ? 0 : parseFloat(t['sidewalk:width']) || null,
      source:
        +id === 445814171 && !t.width
          ? 'reference-estimate'
          : t.width
            ? 'osm-width'
            : t.lanes
              ? 'osm-lanes'
              : 'estimated',
      w: +id === 445814171 && !t.width ? 7 : +Math.min(40, Math.max(w, 2)).toFixed(2),
    })
  } else if (
    (t.leisure === 'park' ||
      t.landuse === 'grass' ||
      t.natural === 'wood' ||
      t.leisure === 'garden' ||
      t.natural === 'water') &&
    p.length > 3 &&
    p[0] === p.at(-1)
  ) {
    p.pop()
    city.parks.push({ ...rec, water: t.natural === 'water' })
  }
}
// Xiangjiang east-bank member of relation 8727387. Close outside the playable area.
const bank = ways
  .get('1225449902')
  ?.nd.map((n) => nodes.get(n.ref))
  .filter(([x, z]) => x < -500 && x > -1240 && Math.abs(z) < 1350)
if (bank?.length) {
  if (bank[0][1] > bank.at(-1)[1]) bank.reverse()
  city.parks.push({
    id: 8727387,
    n: '湘江',
    water: true,
    p: [...bank, [-1800, bank.at(-1)[1]], [-1800, bank[0][1]]],
  })
}
const outer = [1182862298, 1182862299].map((id) => ways.get(String(id)).nd.map((n) => nodes.get(n.ref)))
if (outer[0].at(-1) !== outer[1][0]) outer[1].reverse()
const p = outer[0].concat(outer[1].slice(1, -1))
city.parks.push({ id: 15988592, n: '黄兴路步行街', p })
city.roads.push({
  id: 15988592,
  source: 'manual-axis',
  n: '黄兴路步行街',
  p: [
    [-111.85, 72.53],
    [-120, 112],
    [-124.58, 239.35],
    [-119, 401],
    [-119, 590],
    [-127, 817],
    [-128.22, 930.91],
  ],
  walk: true,
  w: 16,
  k: 'pedestrian',
  one: false,
})
fs.writeFileSync('public/xiang.json', JSON.stringify(city))
console.log(
  city.buildings.length,
  city.roads.length,
  city.parks.length,
  city.buildings.filter((b) => b.h).length,
)
