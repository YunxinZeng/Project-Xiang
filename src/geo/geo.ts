export type Pt = [number, number]
export type Shape = { id: number; n: string; p: Pt[]; source?: string; confidence?: string; modified?: boolean }
export type Building = Shape & {
  h: number
  k: string
  measured: boolean
  levels?: number
  style?: string
  color?: string
  shop?: string
  model?: string
  modelYaw?: number
  stationExit?: boolean
}
export type Road = Shape & {
  k: string
  w: number
  one: boolean
  walk: boolean
  lanes?: number
  sidewalk?: number | null
}
export type Facility = Shape & { k: string; angle?: number }
export type City = {
  facilities?: Facility[]
  buildings: Building[]
  parks: (Shape & { water?: boolean })[]
  roads: Road[]
  origin: Pt
  east: number
  north: number
}
export type Segment = { a: Pt; b: Pt; l: number; dx: number; dz: number; r: Road }
export type Tile = { x: number; z: number; blocks: Building[]; lines: Segment[] }
export const clamp = (a: number, min = 0, max = 1) => Math.max(min, Math.min(max, a))
export function rng(seed: number) {
  let n = seed | 0
  return () => ((n = (Math.imul(n, 1664525) + 1013904223) | 0) >>> 0) / 4294967296
}
export const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1])
export function area(p: Pt[]) {
  return (
    p.reduce((s, a, i) => {
      const b = p[(i + 1) % p.length]
      return s + a[0] * b[1] - a[1] * b[0]
    }, 0) / 2
  )
}
export function center(p: Pt[]): Pt {
  return [0, 1].map((i) => p.reduce((v, a) => v + a[i], 0) / p.length) as Pt
}
export function project(q: Pt, s: Segment): Pt {
  const t = clamp((q[0] - s.a[0]) * s.dx + (q[1] - s.a[1]) * s.dz, 0, s.l)
  return [s.a[0] + s.dx * t, s.a[1] + s.dz * t]
}
export function partition(city: City, desktopScene = false) {
  const entry =
    desktopScene && city.facilities?.find((f) => f.id === 12987075915 && f.k === 'metro' && !f.modified)
  const tiles: Record<string, Tile> = {},
    lines: Segment[] = []
  const tile = ([x, z]: Pt) => {
    x = Math.round(x / 180) * 180
    z = Math.round(z / 180) * 180
    return (tiles[x + ':' + z] ??= { x, z, blocks: [], lines: [] })
  }
  for (const b of city.buildings) {
    const a = area(b.p)
    if (a < 0) b.p.reverse()
    // Two anonymous 420 m records near Furong Square are unverified. Preserve raw JSON.
    if (!b.modified && [543405242, 543405244].includes(b.id)) {
      b.h = 0
      b.source = 'disputed'
    }
    const [x, z] = center(b.p),
      s = Math.abs(a)
    const heritage =
      ((Math.abs(x + 568) < 39 && z < 26 && z > -369) || (z > 170 && z < 283 && x < -280)) && s < 1100
    b.style ??= heritage
      ? 'historic'
      : b.k === 'office'
        ? 'office'
        : b.k === 'retail' || b.k === 'commercial'
          ? 'commercial'
          : b.k === 'apartments' || b.k === 'residential'
            ? 'residential'
            : 'unknown'
    if (!b.modified && b.id === 640440238) {
      b.h = 16
      b.confidence = '中山亭 · 基底已定位，钟楼高度估算'
    }
    // The exit POI lies inside this transportation footprint. Avoid the four-storey generic fallback.
    if (
      entry &&
      !b.modified &&
      !b.h &&
      b.id === 1182862291 &&
      b.k === 'transportation' &&
      dist(entry.p[0], [x, z]) < 1
    ) {
      b.h = 4.2
      b.stationExit = true
      b.confidence = '黄兴广场站 1 口 · 建筑范围来自底图，高度与外观估算'
    }
    if (!b.h) {
      b.h = +(
        3.4 *
        (heritage
          ? s < 125
            ? 2
            : 3
          : s < 85
            ? 2
            : s < 450
              ? 4
              : s < 1200
                ? 6
                : b.k === 'retail'
                  ? 8
                  : Math.min(16, Math.round(6 + Math.sqrt(s) / 10)))
      ).toFixed(2)
      b.confidence = '估算 · 用途/面积'
    }
    b.confidence ??= b.measured ? 'OSM 高度 · 待复核' : '楼层推高 · 估算'
    if (!b.modified && [527545451, 527545453].includes(b.id)) b.confidence = '高度已核对 · 立面估算'
    if (!b.modified && b.id === 527545435) b.confidence = '高度 OSM · 商场六层，地上层数存在差异'
    if (Math.abs(a) > 5) tile(center(b.p)).blocks.push(b)
  }
  for (const r of city.roads) {
    for (let i = 1; i < r.p.length; i++) {
      const a = r.p[i - 1],
        b = r.p[i],
        l = dist(a, b)
      if (l < 0.1) continue
      const s = { a, b, l, r, dx: (b[0] - a[0]) / l, dz: (b[1] - a[1]) / l }
      tile(center([a, b])).lines.push(s)
      lines.push(s)
    }
  }
  return { tiles: Object.values(tiles), lines }
}
export const stops: { name: string; p: Pt; at: Pt; yaw: number }[] = [
  { name: '长沙国金中心', p: [-111, 0], at: [-110, -78], yaw: -0.025 },
  { name: '五一广场', p: [-108, -387], at: [-108, -312], yaw: 0 },
  { name: '解放西路', p: [-390, 37], at: [-323, 44], yaw: -1.665 },
  { name: '坡子街', p: [-269, 221], at: [-131, 239], yaw: -1.68 },
  { name: '黄兴路步行街', p: [-121, 130], at: [-121, 100], yaw: Math.PI },
  { name: '太平街', p: [-570, -100], at: [-577.5, 12], yaw: 0.08 },
]
