import { pc } from '../platform/runtime'
import { promenade } from './promenade'
import { foliage, crown, streetTree, bark } from './trees'
import * as T from 'three/webgpu'
import { texture, positionWorld, vec3 } from 'three/tsl'
import type { Simulation } from '../physics/physics'
import { scene, grainMap, roadMat, opt, clock } from '../render/render'
import { Batch, Instances } from '../render/batch'
import { facades, signMat } from '../render/atlas'
import { rng, dist, center, project, type City, type Tile, type Pt, type Segment } from '../geo/geo'
const paint = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.65 })
const metal = new T.MeshStandardMaterial({ metalness: 0.32, roughness: 0.44 })
const light = new T.MeshBasicMaterial({ color: new T.Color(2.5, 2.5, 2.5) })
const stone = new T.MeshStandardNodeMaterial({ roughness: 0.85, vertexColors: true })
const paving = positionWorld.xz.mul(1.42).fract()
stone.colorNode = vec3(texture(grainMap, positionWorld.xz.div(5)).r.mul(0.54).add(0.71)).mul(
  paving.x.min(paving.y).smoothstep(0, 0.024).mul(0.26).add(0.74),
)
const sharedBox = new T.BoxGeometry()
export function sign(
  batch: Batch,
  id: number,
  x: number,
  y: number,
  z: number,
  dx: number,
  dz: number,
  w: number,
  h: number,
) {
  const a = (w * dx) / 2,
    b = (w * dz) / 2
  batch.quad(
    [x - a, y, z - b],
    [x + a, y, z + b],
    [x + a, y + h, z + b],
    [x - a, y + h, z - b],
    0xffffff,
    0.247,
    0.122,
    (id % 4) * 0.25 + 0.0015,
    1 - (Math.floor(id / 4) + 1) * 0.125 + 0.0015,
  )
}
function mass(tile: Tile) {
  const group = new T.Group(),
    roof = new Batch(),
    walls = facades.map(() => new Batch()),
    ifs = new Instances(),
    neon = new Instances()
  for (const b of tile.blocks) {
    if (b.stationExit || b.model || (b.id === 640440238 && !b.modified)) continue
    const { p, h } = b,
      tower = b.n.includes('IFS Tower'),
      mall = b.n === '长沙IFS'
    const [cx, cz] = center(p),
      kind = tower
        ? 2
        : mall || ['office', 'commercial'].includes(b.style!) || (h > 55 && b.style === 'unknown')
          ? 1
          : 0
    const tint = b.color
      ? parseInt(b.color.slice(1), 16)
      : b.style === 'historic'
        ? 0xada195
        : mall
          ? 0xffedda
          : tower
            ? 0xc4e5fa
            : [0xd4cabd, 0xe3e7eb, 0xc4c4c4, 0xfff1e3, 0xb3c4cc][(p.length + Math.floor(h)) % 5]
    const levels =
      tower && h > 400
        ? [
            [0, h - 53, 1],
            [h - 53, h - 32, 0.92],
            [h - 32, h - 15, 0.83],
            [h - 15, h, 0.71],
          ]
        : [[0, h, 1]]
    for (const [y, top, f] of levels) {
      const ring: Pt[] = p.map(([x, z]) => [cx + (x - cx) * f, cz + (z - cz) * f])
      roof.top(ring, top, 0x827e7c)
      ring.forEach(([x, z], i) => {
        const [u, v] = ring[(i + 1) % ring.length],
          l = Math.hypot(x - u, z - v)
        if (l < 0.02) return
        walls[kind].quad(
          [u, y, v],
          [x, y, z],
          [x, top, z],
          [u, top, v],
          tint,
          Math.max(1, Math.round(l / (tower ? 1.8 : 3.3))) / (tower ? 16 : 8),
          Math.max(
            1,
            Math.round(
              mall && !b.modified
                ? 6
                : b.levels
                  ? ((top - y) * b.levels) / h
                  : (top - y) / (tower ? 4.55 : 3.45),
            ),
          ) / 8,
          (i % 4) * 0.125,
          (p.length % 5) * 0.125,
        )
        if (tower || mall) {
          const dx = (u - x) / l,
            dz = (v - z) / l,
            a = -Math.atan2(dz, dx)
          const rail = (yy: number, w: number, col: number, batch: Instances) =>
            batch.add((u + x) / 2 + dz * 0.32, yy, (z + v) / 2 - dx * 0.32, l, w, 0.67, col, a)
          rail(top - 0.4, 0.65, 0xffd7a3, neon)
          if (tower) {
            for (let j = 0; j < l - 0.1; j += 2.65)
              ifs.add(
                x + dx * j + dz * 0.36,
                (top + y) / 2,
                z + dz * j - dx * 0.36,
                0.28,
                top - y,
                0.7,
                0xb9c7d2,
                a,
              )
            for (let yy = 78; yy < top && yy > y; yy += 69) {
              rail(yy, 3, 0x1d2b37, ifs)
              rail(yy + 1.5, 0.33, 0xffe5bd, neon)
            }
          } else {
            for (let j = 0; j < l; j += 4.6) {
              const height = top * (0.6 + 0.13 * Math.sin((x + j) * 0.067 + z * 0.057))
              ifs.add(
                x + dx * j + dz * 0.6,
                top - height / 2,
                z + dz * j - dx * 0.6,
                0.31,
                height,
                1.2,
                0xae9277,
                a,
              )
            }
            for (let yy = top / 6; yy < top - 0.1; yy += top / 6) {
              rail(yy, 1.75, 0xb0a49b, ifs)
              rail(yy - 0.89, 0.16, 0xffdfae, neon)
            }
          }
        }
      })
    }
  }
  if (roof.p.length) group.add(roof.mesh(paint, false))
  walls.forEach((w, i) => {
    if (w.p.length) group.add(w.mesh(facades[i]))
  })
  if (ifs.a.length) group.add(ifs.mesh(metal, sharedBox), neon.mesh(light, sharedBox, false))
  return group
}
function detail(tile: Tile, lines: Segment[], obstacle: Simulation['obstacle'], station: boolean) {
  const release: (() => void)[] = []
  const g = new T.Group(),
    board = new Batch(),
    props = new Instances(),
    lamps = new Instances(),
    trunks = new Instances(),
    leaves = new Instances()
  const near = lines.filter(
    (s) =>
      Math.abs(s.a[0] - tile.x) < 290 &&
      Math.abs(s.a[1] - tile.z) < 290 &&
      (!s.r.walk || s.r.k === 'pedestrian'),
  )
  // Keep generic roadside props out of the clock tower's entrance and the station envelope.
  const reserved = (x: number, z: number) =>
    (station && Math.abs(x + 112.67) < 5.8 && Math.abs(z - 237.31) < 10.4) ||
    (Math.abs(x + 145) < 6.6 && z > -913 && z < -870) ||
    (Math.abs(x + 139.2) < 5.3 && Math.abs(z + 181.2) < 6.6)
  function tree(x: number, z: number, random: () => number) {
    release.push(obstacle(x, z, 0.42, 0.42, 0, 4.5))
    const h = 5 + random() * 3.3
    if (streetTree) {
      const scale = 0.93 + 0.11 * Math.sin(2.18 * x + z * 0.73)
      trunks.add(x, 0, z, scale, h / 6.5, scale, 0xc6b5a4, x * 0.28 + z)
    } else {
      props.add(x, h * 0.36, z, 0.31, h * 0.72, 0.29, 0x49382b)
      for (const a of [0, 2.1, 4.2])
        props.add(
          x + Math.cos(a) * 0.54,
          h * 0.6,
          z - Math.sin(a) * 0.54,
          0.15,
          h * 0.42,
          0.14,
          0x493932,
          a,
          -0.55,
        )
    }
    for (let j = 0; j < 12; j++) {
      const a = j * 2.4 + (pc ? x * 0.28 + z : 0),
        d = random() * (pc ? 1.5 : 2.12) + (pc ? 0.54 : 0),
        y = random() * 2.3 - d * 0.58
      leaves.add(
        x + Math.cos(a) * d,
        h + y,
        z + Math.sin(a) * d,
        (pc ? 1.24 : 1) + random() * 0.64,
        (pc ? 0.78 : 0.87) + random() * 0.71,
        1.14,
        pc
          ? [0x629148, 0x87a94d, 0x496f3a, 0x9ab64e, 0x72954a][
              Math.floor(Math.abs(Math.sin(x + z * 0.11)) * 4.99)
            ]
          : [0x487a41, 0x7ea454, 0x375c3b, 0xabb953, 0x71974a][j % 5],
        a,
        random() - 0.5,
      )
    }
  }
  for (const b of tile.blocks) {
    if (b.stationExit || b.model || (b.id === 640440238 && !b.modified)) continue
    const { p, h } = b
    if (b.n.includes('IFS Tower')) continue
    const mall = b.n === '长沙IFS',
      name = mall
        ? 16
        : b.n.startsWith('王府井百货')
          ? 17
          : b.n.includes('平和堂')
            ? 18
            : b.n === '春天百货'
              ? 19
              : -1
    const [cx, cz] = center(p)
    if (h > 9) props.add(cx, h + 0.9, cz, 4.4, 1.8, 3.8, 0x8d9392)
    p.forEach((a, i) => {
      const b2 = p[(i + 1) % p.length],
        l = dist(a, b2)
      if (l < 4) return
      const dx = (b2[0] - a[0]) / l,
        dz = (b2[1] - a[1]) / l,
        rot = -Math.atan2(dz, dx),
        [x, z] = center([a, b2])
      const bar = (
        t: number,
        y: number,
        o: number,
        w: number,
        height: number,
        d: number,
        col: number,
        batch = props,
      ) => batch.add(x + dx * t + dz * o, y, z + dz * t - dx * o, w, height, d, col, rot)
      const logo = (t: number, y: number, o: number, w: number, height: number, id: number) =>
        sign(board, id, x + dx * t + dz * o, y, z + dz * t - dx * o, -dx, -dz, w, height)
      bar(0, h, 0.07, l, 0.68, 0.3, 0x9d9791)
      if (h < 5 || !near.some((s) => dist(project([x, z], s), [x, z]) < (name >= 0 ? 85 : 32))) return
      const old = b.style === 'historic'
      if (old) {
        for (const level of [3.55, h - 0.25]) {
          for (let j = 0; j < 5; j++) bar(0, level + j * 0.15, 0.95 - j * 0.18, l + 0.4, 0.18, 0.31, 0x343539)
          bar(0, level - 0.18, 1.03, l + 0.55, 0.18, 0.24, 0x532d1e)
        }
        for (let t = -l * 0.5; t < l * 0.5; t += 2.7) bar(t, h * 0.5, 0.27, 0.22, h, 0.34, 0x532e23)
      }
      if (b.style === 'residential') {
        for (let y = 3.35; y < h - 1; y += 3.35) {
          bar(0, y, 0.35, l, 0.26, 1.1, 0xbdb5a5)
          bar(0, y + 0.94, 0.83, l, 0.08, 0.06, 0x464846)
        }
        return
      }
      const count = Math.max(1, Math.round(l / (mall ? 13 : old ? 4.7 : 8.8))),
        w = l / count
      bar(0, 2, 0.11, l, 3.97, 0.24, 0x1c2731)
      for (let j = 0; j < count; j++) {
        const t = (j + 0.5) * w - l * 0.5,
          id = (i + j + p.length) % 4
        // The west lift has its own real clearance, glazing and signage.
        if (b.id === 527545435 && !b.modified && x + dx * t < -74 && Math.abs(z + dz * t + 44) < 10.5 + w / 2)
          continue
        bar(
          t,
          4.64,
          0.26,
          w - 0.07,
          1.96,
          0.45,
          old ? 0x54281d : mall ? 0xaca094 : [0x353534, 0x464948, 0xbbb09e, 0x594337][id],
        )
        if (mall || old)
          for (const side of [-1, 1])
            bar(t + side * (w * 0.5 - 0.3), 2.87, 0.5, 0.37, 5.72, 0.58, old ? 0x64261b : 0xdbc3a2)
        bar(t, 5.66, 0.32, w, 0.23, 0.72, 0x25262b)
        bar(t, 3.55, 0.56, w, 0.14, 1.21, 0x29262a)
        bar(t, 3.46, 1.09, w * 0.92, 0.07, 0.09, 0xffd599, lamps)
        for (let k = 0; k < 4; k++) {
          bar(t + (k / 4 - 0.5) * w, 1.84, 0.33, 0.14, 3.6, 0.26, 0x857c70)
          bar(
            t + ((k + 0.5) / 4 - 0.5) * w,
            2.9,
            0.244,
            w * 0.23,
            0.52,
            0.045,
            j % 2 === 0 ? 0xeba361 : 0xa2bcd3,
            lamps,
          )
        }
        bar(t, 0.24, 0.36, w, 0.34, 0.27, 0x5e5852)
        for (let k = 0; k < 8; k++) {
          const v = t + (k / 8 - 0.44) * w
          bar(v, 1.03, 0.25, 0.41, 1.33, 0.06, [0x563530, 0x825745, 0x5b594f, 0x79695b][(k + id) % 4])
          bar(v, 2.06, 0.25, w * 0.09, 0.086, 0.06, 0xdbac76, lamps)
        }
        if (old && id === 0) {
          for (let k = 0; k < 12; k++)
            bar(t + (k / 12 - 0.46) * w, 3.32, 1.07, w / 12, 0.29, 1.2, k % 2 === 0 ? 0xb44e3a : 0xe8c790)
        }
      }
      if (l > 19 && name >= 0 && h > 11) {
        const high = Math.min(h - 6, mall ? 38 : 23)
        bar(0, high + 2, 0.86, l * 0.84, 6, 0.91, 0x202730)
        logo(0, high - 1, 1.37, Math.min(38, l * 0.8), 6, name)
        if (mall && l > 35)
          for (let j = 0; j < 11; j++) {
            const off = l * (j / 11 - 0.45),
              height = high - 8 + Math.sin(j * 0.7) * 2.1
            bar(off, height / 2 + 6, 0.76, l / 11 - 0.15, height, 0.47, j % 4 === 0 ? 0x917659 : 0x25384a)
            bar(off, height + 6, 1.02, l / 11 - 0.1, 0.18, 0.08, 0xffcd98, lamps)
          }
      }
    })
  }
  for (const s of tile.lines) {
    const { a, dx, dz, l, r } = s
    if (r.id === 445814171) {
      for (let t = 4; t < l; t += 11)
        for (const side of [-1, 1]) {
          const x = a[0] + dx * t - dz * side * 3.06,
            z = a[1] + dz * t + dx * side * 3.06
          props.add(x, 1.6, z, 0.12, 3.2, 0.12, 0x402d26)
          lamps.add(x, 3.2, z, 0.38, 0.54, 0.38, 0xffaf5f)
          for (const h of [2.91, 3.49]) props.add(x, h, z, 0.53, 0.08, 0.53, 0x252522)
          release.push(obstacle(x, z, 0.18, 0.18, 0, 3.5))
        }
      continue
    }
    if (l < 6 || r.w < 5 || (r.walk && r.k !== 'pedestrian')) continue
    const rand = rng(r.id + Math.round(a[0] * 46 + a[1])),
      rot = -Math.atan2(dz, dx)
    for (const side of r.one ? [1] : [-1, 1]) {
      const point = (t: number, o = 1): Pt => [
        a[0] + dx * t - dz * (r.w / 2 + o) * side,
        a[1] + dz * t + dx * (r.w / 2 + o) * side,
      ]
      for (let t = 6; t < l; t += 16) {
        const [x, z] = point(t, 2.15)
        if (
          !reserved(x, z) &&
          !near.some((q) => q.r.id !== r.id && dist([x, z], project([x, z], q)) < q.r.w * 0.5 + 1.78)
        ) {
          tree(x, z, rand)
          release.push(obstacle(x, z, 2.85, 1.85, rot, 0.58))
          props.add(x, 0.17, z, 2.85, 0.34, 1.85, 0x968c80, rot)
          props.add(x, 0.43, z, 2.64, 0.3, 1.69, 0x375436, rot)
          for (let v = 0; v < 7; v++)
            leaves.add(
              x + dx * (v - 3) * 0.35,
              0.57,
              z + dz * (v - 3) * 0.35,
              0.44,
              0.28,
              0.39,
              0x709340,
              rot + v * 0.7,
            )
        }
      }
      for (let t = 13; t < l; t += 32) {
        const [x, z] = point(t, 0.58)
        if (
          reserved(x, z) ||
          near.some((q) => q.r.id !== r.id && dist([x, z], project([x, z], q)) < q.r.w * 0.5)
        )
          continue
        release.push(obstacle(x, z, 0.28, 0.28, 0, 8.4))
        props.add(x, 4.2, z, 0.16, 8.4, 0.16, 0x354251, rot)
        props.add(x, 0.62, z, 0.34, 1.24, 0.34, 0x485255, rot)
        const [u, v] = point(t, -0.72)
        props.add(u, 8.34, v, 0.19, 0.19, 2.92, 0x53616c, rot)
        const [m, n] = point(t, -1.93)
        lamps.add(m, 8.21, n, 0.47, 0.13, 1.21, 0xffddb3, rot)
        if (r.n && rand() < 0.65) {
          const id = ['解放西路', '黄兴中路', '五一大道', '坡子街'].indexOf(r.n)
          if (id >= 0) {
            sign(board, 20 + id, x + dx * 0.16, 4, z + dz * 0.16, dz, -dx, 3.2, 1.32)
            sign(board, 20 + id, x - dx * 0.16, 4, z - dz * 0.16, -dz, dx, 3.2, 1.32)
          }
        }
      }
    }
  }
  if (board.p.length) g.add(board.mesh(signMat, false, false))
  if (props.a.length) g.add(props.mesh(metal, sharedBox))
  if (lamps.a.length) g.add(lamps.mesh(light, sharedBox, false))
  if (streetTree && trunks.a.length) g.add(trunks.mesh(bark, streetTree))
  if (leaves.a.length) g.add(leaves.mesh(foliage, crown, false))
  g.userData.release = () => release.forEach((fn) => fn())
  return g
}
export function cityScene(city: City, lines: Segment[], tiles: Tile[], obstacle: Simulation['obstacle']) {
  promenade(city)
  const road = new Batch(),
    mark = new Batch(),
    slab = new Batch()
  slab.strip(0, 0, 1, 0, 3900, 3900, -0.035, 0x998f85)
  const river = new Batch(),
    riverMat = new T.MeshStandardNodeMaterial({ metalness: 0.48, roughness: 0.24 })
  riverMat.colorNode = vec3(0.046, 0.167, 0.224).mul(
    texture(grainMap, positionWorld.xz.mul(0.05).add(clock.mul(0.002))).b.add(0.53),
  )
  for (const b of city.parks) {
    if (b.water) {
      river.top(b.p, -0.012, 0xffffff)
      if (b.n === '湘江')
        for (let i = 1; i < b.p.length - 2; i++) {
          const a = b.p[i - 1],
            c = b.p[i],
            l = dist(a, c),
            rot = -Math.atan2(c[1] - a[1], c[0] - a[0])
          const n = Math.max(1, Math.ceil(l / 8))
          for (let k = 0; k < n; k++) {
            const t = (k + 0.5) / n,
              x = a[0] + (c[0] - a[0]) * t,
              z = a[1] + (c[1] - a[1]) * t
            if (Math.abs(z + 390) > 15) obstacle(x, z, l / n + 0.03, 0.8, rot)
          }
        }
      continue
    }
    slab.top(b.p, -0.016, b.n === '黄兴路步行街' ? 0x9e8773 : 0x526943)
  }
  scene.add(river.mesh(riverMat, false))
  for (const s of lines) {
    const { dx, dz, l, r } = s,
      [x, z] = center([s.a, s.b]),
      w = r.w
    if (r.id === 445814171) {
      for (let j = 0; j < l; j += 0.55)
        slab.strip(
          s.a[0] + dx * (j + 0.275),
          s.a[1] + dz * (j + 0.275),
          dx,
          dz,
          w,
          0.544,
          0.016,
          Math.floor(j / 0.55) % 2 === 0 ? 0x8c8983 : 0x9c9a92,
        )
      continue
    }
    if (r.walk) {
      slab.strip(
        x,
        z,
        dx,
        dz,
        w,
        l + 0.18,
        r.k === 'pedestrian' ? 0.003 : -0.007,
        r.k === 'pedestrian' ? 0xb39583 : 0xaba599,
      )
      continue
    }
    if (r.sidewalk !== 0)
      slab.strip(x, z, dx, dz, w + 2 * (r.sidewalk ?? (w > 9 ? 3.7 : 1.8)), l, 0.009, 0xa8a499)
    road.strip(x, z, dx, dz, w + 0.65, l + 0.8, 0.024, 0xffffff)
    if (w < 5) continue
    const line = (t: number, o: number, len: number, width = 0.12, col = 0xe2e2db) =>
      mark.strip(x + dx * t - dz * o, z + dz * t + dx * o, dx, dz, width, len, 0.046, col)
    line(0, w / 2 - 0.16, l)
    line(0, -w / 2 + 0.16, l, 0.15, r.one ? 0xf5b649 : 0xeae4d8)
    if (!r.one) line(0, 0, l, 0.14, 0xeaaa39)
    const lanes = r.lanes || Math.round(w / 3.35)
    for (let k = 1; k < lanes; k++)
      for (let j = 1; j < l - 1; j += 7.5) {
        line(j - l * 0.5, w * (k / lanes - 0.5), Math.min(l - j, 3.3))
      }
  }
  for (const [x, z, w, d] of [
    [-120, 41, 29, 0],
    [-120, -320, 24, 0],
    [-96, 69, 15, 1],
    [-147, 65, 15, 1],
    [-329, 45, 15, 1],
  ]) {
    if (pc && z === 41) {
      mark.strip(x, z, 1, 0, 5.66, w, 0.051, 0xb25469)
      for (const side of [-1, 1]) mark.strip(x, z + 3.04 * side, 1, 0, 0.185, w, 0.051, 0xce6275)
    }
    for (let i = -w / 2; i < w / 2; i += 1.03)
      mark.strip(x + (d ? 0 : i), z + (d ? i : 0), d, 1 - d, 0.49, 5, 0.055, 0xf3efe5)
  }
  scene.add(slab.mesh(stone, false), road.mesh(roadMat, false), mark.mesh(paint, false))
  const station = city.buildings.some((b) => b.stationExit)
  const chunks = tiles.map((tile) => ({
    tall: tile.blocks.some((b) => b.h > 95),
    core: tile.blocks.some((b) => b.id === 527545435),
    tile,
    base: mass(tile),
    extra: null as T.Group | null,
  }))
  for (const c of chunks) scene.add(c.base)
  return (x: number, z: number, initial = false) => {
    let loaded = 0,
      active = 0
    for (const c of chunks) {
      const { tile, base } = c,
        d = Math.hypot(tile.x - x, tile.z - z)
      base.visible = d < opt.distance * 2.2 + 180 || c.tall
      if ((d < opt.distance || c.core) && !c.extra && (initial || !loaded)) {
        c.extra = detail(tile, lines, obstacle, station)
        scene.add(c.extra)
        loaded++
      }
      if (c.extra) {
        active++
        c.extra.visible = d < opt.distance + 32 || c.core
        if (d > opt.distance + 220 && !c.extra.visible) {
          c.extra.userData.release()
          c.extra.traverse((obj) => {
            if (obj instanceof T.InstancedMesh) obj.dispose()
            else if (obj instanceof T.Mesh) {
              // Three r187 retains the RenderObject until Object3D.dispose, even after geometry disposal.
              obj.dispose()
              obj.geometry.dispose()
            }
          })
          c.extra.userData = {}
          c.extra.clear()
          c.extra.dispose()
          scene.remove(c.extra)
          c.extra = null
        }
      }
    }
    return active
  }
}
