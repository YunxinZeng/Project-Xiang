// Windows-only staging. Never move or delete the original public/ assets.
import fs from 'node:fs'
import path from 'node:path'
import { manage, digest } from './manager.mjs'
const dest = 'artifacts/packs/'
const saved = fs.existsSync('pack-library/installed.json')
  ? JSON.parse(fs.readFileSync('pack-library/installed.json'))
  : {}
const people = JSON.parse(fs.readFileSync('public/content/avatars.json'))
const delayed = []
function pack(id, title, bindings, requires = { 'core.base': '1.0.0' }) {
  const root = dest + id
  fs.mkdirSync(root, { recursive: true })
  const assets = Object.entries(bindings).map(([slot, value]) => {
    const file = typeof value === 'string' ? path.basename(value) : slot.replaceAll('.', '-') + '.json'
    const to = root + '/' + file
    if (typeof value !== 'string') fs.writeFileSync(to, JSON.stringify(value))
    else if (path.resolve(value) !== path.resolve(to)) fs.copyFileSync(value, to)
    const b = fs.readFileSync(to)
    return { slot, file, bytes: b.length, sha256: digest(b) }
  })
  fs.writeFileSync(
    root + '/manifest.json',
    JSON.stringify(
      {
        abi: 1,
        id,
        version: '1.0.0',
        title,
        license: 'Local project use. See THIRD_PARTY_NOTICES.md',
        credit: 'Project Xiang',
        requires,
        assets,
      },
      null,
      2,
    ),
  )
  if (!Object.hasOwn(saved, id)) {
    if (Object.keys(requires).some((key) => key !== 'core.base' && Object.hasOwn(saved, key))) {
      delayed.push([root, requires])
      return
    }
    manage(process.cwd(), 'install', root, true)
  }
}
pack(
  'xiang.people',
  '人物精细版 · 十套造型',
  Object.fromEntries(people.map(({ id }) => ['character.' + id + '.high', 'public/people/' + id + '.glb'])),
)
for (const n of [2, 4]) {
  const id = 'xiang.road' + n + 'k'
  if (fs.existsSync(dest + id + '/normal.webp'))
    pack(id, n + 'K · 道路 PBR', {
      'road.surface': dest + id + '/surface.webp',
      'road.normal': dest + id + '/normal.webp',
    })
}
pack('xiang.coupes', '跑车 · 精细曲面与车漆', {
  'vehicle.coachwork': { metal: 0.58, coat: 0.085, rough: 0.24, detail: 2 },
})
pack('xiang.glass', '街区 · 幕墙与行道树', {
  'city.trees': { girth: 0.151, spread: 1.07, fork: 0.47 },
  'city.facade': { metal: 0.34, rough: 0.217, glow: 0.62 },
})
if (fs.existsSync(dest + 'xiang.road4k/normal.webp'))
  pack(
    'xiang.ultra',
    '桌面极高 · 光照与反射',
    { 'renderer.quality': { reflection: 0.72, shadow: 4096, filter: 16 } },
    { 'xiang.people': '1.0.0', 'xiang.coupes': '1.0.0', 'xiang.glass': '1.0.0', 'xiang.road4k': '1.0.0' },
  )
const pending = Object.entries(saved).filter(([, v]) => v !== null)
while (pending.length) {
  const prev = pending.length
  for (const [id, ver] of [...pending]) {
    if (!/^[a-z][a-z0-9.-]+$/.test(id) || !/^\d+\.\d+\.\d+$/.test(ver)) throw Error('invalid local version')
    try {
      manage(process.cwd(), 'install', path.resolve('pack-library', id, ver), true)
      pending.splice(
        pending.findIndex((x) => x[0] === id),
        1,
      )
    } catch (e) {
      if (!String(e).includes('缺失依赖')) throw e
    }
  }
  if (pending.length === prev) throw Error('请检查本地包的依赖版本')
}
for (const [dir, requires] of delayed) {
  const installed = JSON.parse(fs.readFileSync('dist/packs/index.json')) ?? []
  if (
    Object.entries(requires).every(([id, version]) =>
      installed.some((p) => p.id === id && p.version === version),
    )
  )
    manage(process.cwd(), 'install', dir, true)
}
manage(process.cwd(), 'check')
for (const { id } of people) {
  const src = 'dist/people/' + id + '.glb',
    original = 'public/people/' + id + '.glb'
  if (fs.existsSync(src) && digest(fs.readFileSync(src)) === digest(fs.readFileSync(original)))
    fs.unlinkSync(src)
}
