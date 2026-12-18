import { coach } from '../packs/runtime'
import * as T from 'three/webgpu'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Profile } from './car'
type XYZ = [number, number, number]
// [nose crown, front axle, cowl, glass start, roof start, roof end, roof height, tail glass, deck height, hip, cabin width]
// Negative Z points to the nose. All cars stay in the same wheelbase / collision class.
const forms = [
  [0.58, 0.71, 0.78, -1.06, -0.2, 0.46, 1.32, 1.58, 0.84, 0.99, 0.78],
  [0.49, 0.675, 0.74, -1.28, -0.51, 0.24, 1.26, 1.26, 0.89, 1.02, 0.765],
  [0.54, 0.72, 0.8, -1.16, -0.35, 0.36, 1.315, 1.03, 0.9, 1.036, 0.798],
  [0.65, 0.8, 0.86, -0.91, -0.24, 0.74, 1.39, 1.87, 0.94, 0.989, 0.828],
  [0.55, 0.732, 0.78, -0.87, -0.07, 0.51, 1.31, 1.79, 0.85, 0.991, 0.755],
  [0.62, 0.77, 0.834, -0.85, -0.06, 0.79, 1.402, 1.53, 0.98, 1.025, 0.834],
  [0.515, 0.666, 0.744, -1.37, -0.57, 0.13, 1.294, 1.08, 0.94, 1.054, 0.742],
  [0.51, 0.69, 0.78, -1.18, -0.41, 0.61, 1.324, 1.84, 0.93, 1.042, 0.81],
  [0.58, 0.75, 0.81, -0.95, -0.13, 0.44, 1.345, 1.33, 0.867, 0.98, 0.781],
  [0.498, 0.65, 0.73, -1.31, -0.49, 0.31, 1.27, 1.38, 0.867, 1.063, 0.748],
]
const satin = new T.MeshStandardMaterial({
  color: 0x1e2332,
  roughness: 0.37,
  metalness: 0.59,
  side: T.DoubleSide,
})
// Separate, outward-facing roof skin. The interior must not see the outside trim through the windscreen.
const roofSkin = satin.clone()
roofSkin.side = T.FrontSide
const carbon = new T.MeshStandardMaterial({
  color: 0x090b14,
  roughness: 0.46,
  metalness: 0.31,
  side: T.DoubleSide,
})
const shade = new T.MeshBasicMaterial({ color: 0x03040a, side: T.DoubleSide })
const silver = new T.MeshStandardMaterial({
  color: 0xb9cddc,
  metalness: 0.72,
  roughness: 0.24,
  side: T.DoubleSide,
})
const ceramic = new T.MeshStandardMaterial({ color: 0x343945, metalness: 0.62, roughness: 0.43 })
const glazing = new T.MeshPhysicalMaterial({
  color: 0x0c1a2e,
  roughness: 0.14,
  metalness: 0.66,
  clearcoat: 0.9,
})
const signal = new T.MeshBasicMaterial({ color: 0xff8515 })
const caliper = new T.MeshStandardMaterial({ color: 0xff4319 })
const rubber = new T.MeshStandardMaterial({ color: 0x111219, roughness: 0.86 })
const lerp = T.MathUtils.lerp,
  ss = T.MathUtils.smoothstep
function point(p: XYZ) {
  return new T.Vector3(...p)
}
function assembler() {
  const groups = new Map<T.Material, T.BufferGeometry[]>()
  function piece(m: T.Material, g: T.BufferGeometry) {
    const b = g.index ? g.toNonIndexed() : g
    if (!b.attributes.uv)
      b.setAttribute('uv', new T.BufferAttribute(new Float32Array(b.attributes.position.count * 2), 2))
    if (!groups.has(m)) groups.set(m, [])
    groups.get(m)!.push(b)
  }
  function block(m: T.Material, p: XYZ, size: XYZ, r = 0.01, rot: XYZ = [0, 0, 0]) {
    const b = new RoundedBoxGeometry(...size, 1, r)
    b.rotateX(rot[0])
    b.rotateY(rot[1])
    b.rotateZ(rot[2])
    b.translate(...p)
    piece(m, b)
  }
  function path(m: T.Material, pts: XYZ[], r: number) {
    if (pts.length === 2) pts = [pts[0], point(pts[0]).lerp(point(pts[1]), 0.5).toArray(), pts[1]]
    const line = new T.CatmullRomCurve3(pts.map(point))
    piece(m, new T.TubeGeometry(line, Math.max(6, pts.length * 2), r, 6))
  }
  function sheet(m: T.Material, rows: XYZ[][], s = 1) {
    const pos: number[] = [],
      idx: number[] = []
    for (const [i, row] of rows.entries())
      for (const [j, p] of row.entries()) {
        const a = pos.length / 3,
          b = a - row.length
        pos.push(...p)
        if (i && j) idx.push(...(s > 0 ? [b - 1, a - 1, b, b, a - 1, a] : [b - 1, b, a - 1, b, a, a - 1]))
      }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setIndex(idx)
    g.computeVertexNormals()
    piece(m, g)
  }
  function finish() {
    const group = new T.Group()
    for (const [m, parts] of groups) {
      const mesh = new T.Mesh(mergeGeometries(parts), m)
      mesh.castShadow = mesh.receiveShadow = true
      group.add(mesh)
    }
    return group
  }
  return { piece, path, block, sheet, finish }
}
export function coachwork(
  spec: Profile,
  paint: T.Material,
  accent: T.Material,
  white: T.Material,
  red: T.Material,
  plate: T.Material,
) {
  const k = spec.kit
  const [nose, hood, cowl, start, front, rear, height, end, deck, hip, cw] = forms[k]
  const { block, path, sheet, piece, finish } = assembler()
  const door = assembler()
  // Share the exact station coordinates with the flanks. Never duplicate a closed shell behind the door.
  const detail = coach?.detail ?? 1
  const hinge = -2.285 + (36 * 4.54) / 112
  const latch = -2.285 + (74 * 4.54) / 112
  const at = (n: number, fn: (t: number) => XYZ) => Array.from({ length: n + 1 }, (_, j) => fn(j / n))
  const classic = [3, 4, 8].includes(k),
    blade = [1, 6, 9].includes(k)
  const low = (z: number) =>
    z < start
      ? lerp(nose, hood, ss(z, -2.32, -1.37)) + (cowl - hood) * ss(z, -1.37, start + 0.25)
      : z < 0.44
        ? lerp(cowl, deck - 0.109, ss(z, start, 0.44))
        : lerp(deck - 0.109, deck, ss(z, 0.44, 1.91))
  const gauss = (x: number) => Math.exp(-x * x)
  const width = (z: number) =>
    0.962 +
    0.061 * gauss((z + 1.39) / 0.47) +
    (hip - 0.924) * gauss((z - 1.44) / 0.63) -
    (classic ? 0.097 : 0.082) * ss(-z, 1.91, 2.39) -
    0.088 * ss(z, 2, 2.34)
  const ridge = (z: number) =>
    Math.max(
      low(z) + 0.017,
      0.746 + 0.149 * gauss((z + 1.39) / 0.54) + 0.207 * gauss((z - 1.42) / 0.85) - 0.174 * ss(-z, 1.82, 2.3),
    )
  const lens = (z: number) => 0.395 + Math.sqrt(Math.max(0, 0.413 ** 2 - (z - (z > 0 ? 1.4 : -1.39)) ** 2))
  const surface = (z: number, u: number) =>
    lerp(low(z), ridge(z), ss(u, 0.33, 0.856)) +
    0.035 * gauss((u - 0.748) / 0.136) -
    0.018 * gauss((u - 0.46) / 0.087) -
    0.098 * ss(u, 0.897, 1)
  for (const s of [-1, 1]) {
    const top = (z: number, u: number, dy = 0): XYZ => [
      s * u * width(z),
      surface(z, u) + dy,
      z + (classic ? 0.089 : 0.04) * ss(-z, 1.92, 2.285) * u * u,
    ]
    const rows: XYZ[][] = []
    for (let i = 0; i <= 112 * detail; i++) {
      const z = -2.285 + (i * 4.54) / (112 * detail),
        w = width(z),
        y = surface(z, 1)
      const margin = Math.abs(z - (z > 0 ? 1.4 : -1.39))
      const sill = lerp(0.157, lens(z), 1 - ss(margin, 0.408, 0.451))
      const pinch = gauss((z - 0.42) / 0.44)
      const row = at(22, (u) => top(z, u))
      for (const [u, v] of [
        [0.024, 0.08],
        [0.026, 0.145],
        [0.012, 0.221],
        [-0.017, 0.55],
        [-0.032, 0.81],
        [-0.017, 0.944],
        [-0.008, 1],
      ]) {
        row.push([
          s * (w + u - 0.042 * pinch * Math.sin(v * Math.PI)),
          lerp(y, sill, v),
          z + ((classic ? 0.089 : 0.04) + 0.045 * v * v) * ss(-z, 1.92, 2.285),
        ])
      }
      rows.push(row)
    }
    if (s < 0) {
      sheet(paint, rows.slice(0, 36 * detail + 1), s)
      sheet(paint, rows.slice(74 * detail), s)
      const cut = rows.slice(36 * detail, 74 * detail + 1)
      // Open the cabin and keep the centre console and sill fixed.
      sheet(
        carbon,
        cut.map((row) => row.slice(0, 3)),
        s,
      )
      const outside = cut.map((row) => row.slice(19, 29))
      door.sheet(paint, outside, s)
      const inside = cut.map(
        (row) =>
          [
            row[19],
            [-0.828, row[19][1] - 0.042, row[19][2]],
            [-0.822, 0.42, row[19][2]],
            [-0.876, 0.226, row[19][2]],
            row[28],
          ] as XYZ[],
      )
      door.sheet(carbon, inside, -s)
      for (const j of [0, cut.length - 1]) {
        const lip = outside[j]
        door.sheet(satin, [lip, lip.map(([x, y, z]) => [Math.max(x, -0.828), y, z] as XYZ)], j === 0 ? 1 : -1)
      }
      door.block(carbon, [-0.813, 0.517, 0.11], [0.067, 0.077, 0.624], 0.027)
      door.block(silver, [-0.813, 0.63, -0.135], [0.026, 0.032, 0.169], 0.01)
      block(carbon, [-0.46, 0.192, -0.045], [0.925, 0.076, 1.61], 0.027)
      for (const z of [hinge, latch]) block(carbon, [-0.46, 0.46, z], [0.919, 0.535, 0.042], 0.018)
      sheet(
        carbon,
        cut.map((row) => row.slice(28)),
        s,
      )
    } else sheet(paint, rows, s)
    for (const [z, forward] of [
      [-2.285, 1],
      [2.255, -1],
    ]) {
      sheet(
        paint,
        [
          at(22, (u) => top(z, u)),
          at(22, (u) => [
            s * u * width(z),
            lerp(surface(z, u), 0.17, 0.15),
            z + (forward === 1 ? (classic ? 0.089 : 0.04) * u * u : 0),
          ]),
          at(22, (u) => [s * u * width(z), 0.17, z + (forward === 1 ? (classic ? 0.134 : 0.085) * u * u : 0)]),
        ],
        -s * forward,
      )
    }
    // Windscreen, roof and hatch are separate curved patches, stitched along a common shoulder.
    function roofline(z: number) {
      const k1 = (z - start) / (front - start),
        k2 = (z - rear) / (end - rear)
      if (z < front) return low(start) + (height - low(start)) * (1 - (1 - k1) ** 1.48)
      if (z > rear) return height - (height - low(end)) * k2 ** 1.35
      return height + 0.025 * Math.sin(((z - front) / (rear - front)) * Math.PI)
    }
    function roof(z: number, u: number): XYZ {
      const t = ss(roofline(z), 0.8, height)
      const a = lerp(0.85, cw, t)
      const x = a * u
      const y = Math.max(low(z) + 0.002, roofline(z) - (0.025 + 0.06 * t) * u ** 3)
      return [s * x, y, z]
    }
    for (const [a, b, mat] of [
      [start, front, glazing],
      [front, rear, k % 3 === 1 ? paint : roofSkin],
      [rear, end, glazing],
    ] as const) {
      const skin: XYZ[][] = [],
        side: XYZ[][] = []
      for (let j = 0; j <= 16; j++) {
        const z = lerp(a, b, j / 16)
        skin.push(at(9, (u) => roof(z, u)))
        const pt = roof(z, 1)
        side.push([
          pt,
          [s * (Math.abs(pt[0]) * 0.69 + 0.869 * 0.31 + 0.018), lerp(pt[1], ridge(z), 0.31), z],
          [s * 0.867, ridge(z) + 0.003, z],
          [s * 0.855, low(z) - 0.04, z],
        ])
      }
      sheet(mat, skin, s)
      if (s > 0 || b <= hinge || a >= latch) sheet(glazing, side, s)
      else {
        const splits = [a, ...[hinge, latch].filter((z) => z > a && z < b), b]
        for (let i = 1; i < splits.length; i++) {
          const lo = splits[i - 1],
            hi = splits[i]
          const windowRows = side.filter((row) => row[0][2] > lo && row[0][2] < hi)
          const edge = (z: number): XYZ[] => {
            const pt = roof(z, 1)
            return [
              pt,
              [s * (Math.abs(pt[0]) * 0.69 + 0.869 * 0.31 + 0.018), lerp(pt[1], ridge(z), 0.31), z],
              [s * 0.867, ridge(z) + 0.003, z],
              [s * 0.855, low(z) - 0.04, z],
            ]
          }
          const panel = lo >= hinge && hi <= latch ? door.sheet : sheet
          panel(glazing, [edge(lo), ...windowRows, edge(hi)], s)
        }
      }
      path(
        a === rear ? paint : carbon,
        at(10, (t) => roof(lerp(a, b, t), 1)),
        a === rear ? 0.043 : 0.022,
      )
    }
    for (const z of [front, rear]) {
      sheet(
        roofSkin,
        [z - 0.014, z + 0.014].map((edge) =>
          at(9, (u) => {
            const [x, y] = roof(edge, u)
            return [x, y + 0.003, edge]
          }),
        ),
        s,
      )
    }
    path(
      paint,
      at(12, (t) => roof(lerp(start, front, t), 1)),
      0.028,
    )
    for (const [lo, hi] of s < 0
      ? [
          [start, hinge],
          [hinge, latch],
          [latch, end],
        ]
      : [[start, end]]) {
      const trim = lo === hinge ? door.path : path
      trim(
        paint,
        at(16, (t) => [s * 0.868, ridge(lerp(lo, hi, t)) + 0.012, lerp(lo, hi, t)]),
        0.019,
      )
    }
    for (const z of [rear - 0.082]) {
      const rail = s < 0 && z < latch ? door.path : path
      rail(satin, [roof(z, 1), [s * 0.864, ridge(z), z + 0.08]], 0.027)
    }
    // Bonnet side vents, intake shadow lines and wheel arch returns.
    path(
      carbon,
      at(14, (t) => top(lerp(-2.23, start, t), 0.447 + 0.139 * t, 0.004)),
      0.0058,
    )
    if (!classic) {
      const ventEnd = Math.min(-1.36, start)
      sheet(
        carbon,
        Array.from({ length: 10 }, (_, j) => {
          const t = j / 9,
            z = lerp(-1.98, ventEnd, t)
          return at(4, (u) => top(z, 0.185 + 0.091 * t + u * (0.104 - 0.071 * t), 0.009))
        }),
        s,
      )
      for (let j = 0; j < 3; j++) {
        const z = ventEnd - 0.08 * j - 0.08
        path(
          satin,
          at(4, (t) => top(z, 0.247 + t * 0.05, 0.015)),
          0.007,
        )
      }
    }
    if (k === 1 || k === 5 || k === 9)
      for (const offset of [0.043, 0.18]) {
        sheet(
          k === 1 ? satin : accent,
          Array.from({ length: 21 }, (_, j) =>
            at(4, (t) => top(lerp(-2.274, start, j / 20), offset + t * (offset > 0.1 ? 0.018 : 0.104), 0.005)),
          ),
          s,
        )
      }
    for (const z of [-1.39, 1.4]) {
      const arch = at(38, (t) => {
        const alpha = lerp(-0.14, Math.PI + 0.14, t)
        const pos = z + 0.413 * Math.cos(alpha)
        return [s * (width(pos) + 0.017), 0.394 + 0.416 * Math.sin(alpha), pos]
      })
      path(carbon, arch, 0.018)
      sheet(
        carbon,
        arch.map(([x, y, w]) => [
          [x, y, w],
          [s * 0.76, y, w],
        ]),
        s,
      )
      piece(
        ceramic,
        new T.CylinderGeometry(0.222, 0.222, 0.02, 36).rotateZ(Math.PI / 2).translate(1.031 * s, 0.395, z),
      )
      block(caliper, [1.045 * s, 0.401, z + 0.163], [0.037, 0.19, 0.064], 0.024)
    }
    const rocker = (z: number, y: number, offset = 0): XYZ => [s * (width(z) + offset), y, z]
    const trim = s < 0 ? door : { path, sheet, block }
    trim.path(
      carbon,
      [
        rocker(-0.895, 0.73, 0.035),
        rocker(-0.81, 0.46, 0.002),
        rocker(-0.695, 0.233, -0.012),
        rocker(0.28, 0.226, -0.023),
        rocker(0.657, 0.369, -0.012),
        rocker(0.706, 0.771, 0.013),
        rocker(0.74, ridge(0.74), 0.004),
      ],
      0.007,
    )
    const intake = ([x, y, z]: XYZ): XYZ => [s * x, y, z]
    if (!classic) {
      trim.sheet(
        shade,
        [
          [
            [0.969, 0.285, 0.054],
            [0.959, 0.592, 0.484],
            [0.97, 0.768, 0.7],
          ],
          [
            [1.024, 0.273, 0.778],
            [1.035, 0.557, 0.845],
            [1.032, 0.78, 0.807],
          ],
        ].map((r) => r.map((v) => intake(v as XYZ))),
        s,
      )
      trim.path(
        paint,
        [
          [s * 0.973, 0.251, -0.85],
          [s * 1.022, 0.236, 0.339],
          [s * 1.046, 0.354, 0.724],
          [s * 1.055, 0.706, 0.791],
          [s * 1.034, 0.806, 0.838],
        ],
        0.03,
      )
    } else {
      for (let j = 0; j < 4; j++)
        trim.block(satin, [s * 0.99, 0.543, -0.68 + j * 0.071], [0.026, 0.227, 0.036], 0.009, [-0.265, 0, 0])
      trim.path(
        silver,
        at(12, (t) => [s * (width(lerp(-0.9, 0.91, t)) + 0.017), 0.67 + 0.065 * t, lerp(-0.9, 0.91, t)]),
        0.008,
      )
    }
    path(
      accent,
      [
        [s * 1.01, 0.192, -0.912],
        [s * 1.046, 0.168, 0.502],
        [s * 1.07, 0.247, 0.86],
      ],
      0.017,
    )
    block(carbon, [s * 0.988, 0.163, 0], [0.136, 0.065, 1.865], 0.018)
    trim.block(satin, [s * 0.967, 0.711, 0.238], [0.034, 0.028, 0.192], 0.012)
    trim.path(
      carbon,
      [
        [s * 0.845, 0.886, -0.664],
        [s * 0.982, 0.952, -0.623],
        [s * 1.042, 0.968, -0.608],
      ],
      0.022,
    )
    trim.block(paint, [s * 1.054, 0.996, -0.636], [0.227, 0.087, 0.139], 0.043, [0, s * 0.14, 0])
    trim.block(glazing, [s * 1.054, 0.997, -0.566], [0.181, 0.058, 0.016], 0.009)
    // Each family has its own lamp signature, front air curtains and light-catching blade.
    const a = 0.42 + 0.054 * (k % 4)
    const head = (u: number, dy: number): XYZ => [
      s * (0.429 + u * 0.451),
      nose - 0.102 + 0.057 * u + 0.031 * u * u + dy,
      -2.308 + u * u * 0.021,
    ]
    if (classic) {
      const x = 0.678 * s,
        y = nose - 0.063
      for (const [r, m, z] of [
        [0.144, carbon, -2.251],
        [0.121, satin, -2.305],
        [0.089, glazing, -2.328],
      ] as const)
        piece(m, new T.CylinderGeometry(r, r, 0.061, 36).rotateX(Math.PI / 2).translate(x, y, z))
      for (const [r, m, t] of [
        [0.139, silver, 0.009],
        [0.096, white, 0.011],
        [0.048, silver, 0.005],
      ] as const)
        piece(m, new T.TorusGeometry(r, t, 7, 38).translate(x, y, -2.351))
      piece(white, new T.SphereGeometry(0.033, 13, 10).translate(x, y, -2.356))
      path(
        signal,
        [
          [s * 0.793, y - 0.098, -2.317],
          [s * 0.853, y - 0.124, -2.299],
        ],
        0.009,
      )
    } else {
      path(
        carbon,
        at(8, (t) => head(t, 0)),
        0.053,
      )
      const drl = (u: number, d: number): XYZ => {
        const p = head(u, d)
        p[2] -= 0.057
        return p
      }
      path(
        white,
        at(8, (t) => drl(t, 0.024)),
        0.013,
      )
      if (blade) {
        path(white, [drl(0.06, 0.018), drl(0.31, -0.019), drl(0.84, -0.025)], 0.011)
        path(
          white,
          [
            [s * 0.824, nose - 0.039, -2.321],
            [s * 0.878, 0.389, -2.331],
            [s * 0.876, 0.246, -2.322],
          ],
          0.014,
        )
      } else if (k % 3 === 1) {
        for (let i = 0; i < 4; i++)
          path(white, [drl(0.26 + i * 0.16, 0.001), drl(0.17 + i * 0.16, -0.048)], 0.011)
      } else {
        for (let i = 0; i < 2; i++) block(white, drl(0.53 + i * 0.22, -0.011), [0.061, 0.032, 0.037], 0.014)
        path(
          white,
          [
            [s * 0.458, nose - 0.102, -2.313],
            [s * 0.369, 0.361, -2.31],
            [s * 0.263, 0.262, -2.323],
          ],
          0.012,
        )
      }
      path(signal, [drl(0.89, 0.012), drl(0.998, 0.003)], 0.011)
      if (blade) {
        path(
          white,
          at(12, (t) => top(lerp(-2.249, -1.813, t), 0.79 + 0.052 * t, 0.017)),
          0.009,
        )
        path(
          satin,
          at(12, (t) => top(lerp(-2.249, -1.818, t), 0.755 + 0.052 * t, 0.007)),
          0.018,
        )
      }
    }
    const grille: XYZ[][] = [
      [
        [0.011, 0.202, -2.314],
        [0.012, 0.414, -2.313],
      ],
      [
        [a + 0.038, 0.187, -2.317],
        [a - 0.131, 0.414, -2.312],
      ],
      [
        [a + 0.049, 0.203, -2.313],
        [a - 0.045, 0.341, -2.312],
      ],
    ]
    sheet(
      shade,
      grille.map((row) => row.map(intake)),
    )
    block(carbon, [s * 0.68, classic ? 0.267 : 0.309, -2.266], [0.386, classic ? 0.145 : 0.218, 0.108], 0.031)
    for (let j = 0; j < 3; j++)
      block(
        satin,
        [s * 0.688, (classic ? 0.223 : 0.252) + (classic ? 0.039 : 0.054) * j, -2.323],
        [0.277, 0.019, 0.029],
        0.007,
      )
    for (let j = 0; j < 8; j++)
      block(satin, [s * (0.034 + j * 0.041), 0.301, -2.323], [0.009, 0.206, 0.015], 0.003)
    path(
      paint,
      [
        [s * 0.41, 0.413, -2.333],
        [s * 0.485, 0.284, -2.352],
        [s * 0.547, 0.196, -2.331],
        [s * 0.905, 0.185, -2.222],
      ],
      0.034,
    )
    path(
      accent,
      [
        [0, 0.151, -2.344],
        [s * 0.503, 0.149, -2.353],
        [s * 0.906, 0.153, -2.286],
        [s * 0.984, 0.183, -2.071],
      ],
      0.013,
    )
    // Wrap the deck around the edges of the rear fascia and light recess.
    const lip = at(27, (t) => top(2.25, t * 0.978))
    sheet(
      paint,
      [
        lip,
        lip.map(([x, y, z], i) => [x, y - 0.005, z + 0.04 - 0.026 * (i / 27) ** 3]),
        lip.map(([x, y, z], i) => [x, y - 0.052, z + 0.057 - 0.032 * (i / 27) ** 3]),
      ],
      s,
    )
    path(
      satin,
      lip.map(([x, y, z], i) => [x, y - 0.056, z + 0.057 - 0.032 * (i / 27) ** 3]),
      0.006,
    )
    // Rear light bar, inset diffuser, heat guards and twin exits.
    path(
      carbon,
      [
        [0, deck - 0.122, 2.263],
        [s * 0.64, deck - 0.127, 2.27],
        [s * 0.961, deck - 0.15, 2.215],
      ],
      0.084,
    )
    for (let i = 0; i < 1 + (k % 2); i++)
      path(
        red,
        [
          [0, deck - 0.095 - i * 0.036, 2.352],
          [s * 0.681, deck - 0.106 - i * 0.046, 2.356],
          [s * 0.937, deck - 0.129 - i * 0.052, 2.294],
        ],
        0.011,
      )
    for (let j = 0; j < 4; j++)
      path(
        red,
        [
          [s * (0.652 + 0.066 * j), deck - 0.094, 2.351 - j * 0.014],
          [s * (0.62 + 0.066 * j), deck - 0.176, 2.354 - j * 0.014],
        ],
        0.009,
      )
    path(
      paint,
      [
        [s * 0.939, 0.61, 2.237],
        [s * 0.656, 0.615, 2.278],
        [s * 0.44, 0.618, 2.273],
      ],
      0.023,
    )
    block(carbon, [s * 0.714, 0.507, 2.269], [0.45, 0.109, 0.054], 0.018)
    for (let j = 0; j < 7; j++)
      block(satin, [s * (0.548 + j * 0.047), 0.51, 2.301], [0.018, 0.082, 0.018], 0.005, [0, 0, -0.24 * s])
    for (const y of [0.451, 0.563])
      path(
        ceramic,
        [
          [s * 0.496, y, 2.303],
          [s * 0.765, y, 2.305],
          [s * 0.904, y, 2.298],
        ],
        0.006,
      )
    path(
      satin,
      [
        [s * 0.256, 0.409, 2.283],
        [s * 0.441, 0.4, 2.29],
        [s * 0.558, 0.428, 2.294],
        [s * 0.906, 0.425, 2.29],
      ],
      0.013,
    )
    path(
      red,
      [
        [s * 0.745, 0.419, 2.3],
        [s * 0.887, 0.419, 2.297],
      ],
      0.009,
    )
    const exhaust = k % 3 === 1 ? 2 : 1
    for (let j = 0; j < exhaust; j++) {
      const x = s * (0.61 + j * 0.179)
      // Annular, recessed exhaust: no bright disc over the bore.
      const tube = (r: number, r2: number, d: number, z: number) =>
        new T.CylinderGeometry(r, r2, d, 32, 1, true).rotateX(Math.PI / 2).translate(x, 0.31, z)
      piece(ceramic, tube(0.09, 0.097, 0.158, 2.282))
      piece(silver, tube(0.078, 0.09, 0.014, 2.368))
      piece(carbon, tube(0.076, 0.058, 0.058, 2.345))
      piece(shade, new T.CircleGeometry(0.064, 32).translate(x, 0.31, 2.318))
      piece(silver, new T.TorusGeometry(0.079, 0.0038, 6, 32).translate(x, 0.31, 2.375))
    }
    for (let j = 0; j < 4; j++)
      block(satin, [s * (0.053 + 0.122 * j), 0.192, 2.171], [0.025, 0.178, 0.362], 0.007, [-0.23, 0, 0])
    if (blade) {
      for (let j = 0; j < 3; j++)
        path(
          accent,
          [
            [0.97 * s, 0.71 - j * 0.047, 0.978],
            [1.003 * s, 0.76 - j * 0.04, 1.045],
          ],
          0.011,
        )
      path(
        carbon,
        [
          [s * 0.863, ridge(rear), rear],
          [s * 0.907, deck + 0.159, 1.233],
          [s * 0.854, deck + 0.032, 1.97],
        ],
        0.063,
      )
    }
    if (spec.wing) {
      const w = spec.wing
      block(satin, [s * 0.56, deck + w * 0.48, 2.006], [0.043, w + 0.025, 0.146], 0.009, [0.24, 0, 0])
      block(accent, [s * 0.906, deck + w, 2.04], [0.03, 0.148, 0.343], 0.008, [-0.13, 0, 0])
    }
  }
  if (spec.wing)
    block(k % 3 ? carbon : paint, [0, deck + spec.wing, 2.018], [1.83, 0.051, 0.27], 0.018, [-0.13, 0, 0])
  if (end < 1.58)
    for (let j = 0; j < 5; j++)
      block(
        satin,
        [0, low(end + 0.069 + j * 0.077) + 0.011, end + 0.069 + j * 0.077],
        [1.14 - j * 0.041, 0.032, 0.055],
        0.01,
        [0.18, 0, 0],
      )
  block(carbon, [0, 0.271, 2.243], [1.861, 0.205, 0.144], 0.05)
  block(satin, [0, 0.155, -2.191], [1.851, 0.053, 0.332], 0.02)
  block(silver, [0, nose + 0.024, -2.183], [0.073, 0.023, 0.074], 0.009, [0, 0.775, 0])
  block(satin, [0, 0.506, 2.289], [0.512, 0.181, 0.038], 0.016)
  block(ceramic, [0, 0.506, 2.305], [0.478, 0.153, 0.011], 0.004)
  for (const side of [-1, 1]) {
    for (const y of [0.446, 0.566])
      piece(
        silver,
        new T.CylinderGeometry(0.006, 0.006, 0.005, 8).rotateX(Math.PI / 2).translate(0.197 * side, y, 2.314),
      )
    block(silver, [0.151 * side, 0.59, 2.31], [0.047, 0.006, 0.01], 0.002)
  }
  piece(plate, new T.PlaneGeometry(0.46, 0.143).translate(0, 0.506, 2.312))
  piece(plate, new T.PlaneGeometry(0.46, 0.141).rotateY(Math.PI).translate(0, 0.318, -2.35))
  const shell = finish(),
    pivot = new T.Group(),
    panel = door.finish()
  pivot.position.set(-0.931, 0, hinge)
  panel.position.copy(pivot.position).negate()
  pivot.add(panel)
  pivot.name = 'DriverDoor'
  shell.add(pivot)
  return Object.assign(shell, { door: pivot })
}
export function forged(k: number, s: number, accent: T.Material) {
  const { piece, path, finish } = assembler()
  const face = s * 0.147
  const ring = (m: T.Material, r: number, d: number, x: number) =>
    piece(m, new T.TorusGeometry(r, d, 7, 44).rotateY(Math.PI / 2).translate(x, 0, 0))
  piece(rubber, new T.CylinderGeometry(0.365, 0.365, 0.264, 48).rotateZ(Math.PI / 2))
  ring(rubber, 0.33, 0.039, s * 0.108)
  ring(satin, 0.284, 0.022, s * 0.134)
  ring(silver, 0.277, 0.009, face)
  ring(accent, 0.26, 0.003, face)
  piece(carbon, new T.CylinderGeometry(0.267, 0.267, 0.27, 42).rotateZ(Math.PI / 2))
  piece(
    ceramic,
    new T.CylinderGeometry(0.221, 0.221, 0.008, 36).rotateZ(Math.PI / 2).translate(s * 0.138, 0, 0),
  )
  const num = [5, 6, 7, 10, 5, 8, 5, 6, 7, 9][k]
  const rim = (a: number, r: number, x: number): XYZ => [s * x, r * Math.cos(a), r * Math.sin(a)]
  for (let j = 0; j < num; j++) {
    const a = (j * 2 * Math.PI) / num
    for (const dir of k % 3 === 1 ? [0] : [-1, 1]) {
      path(
        k % 3 === 0 ? silver : satin,
        [rim(a, 0.042, 0.158), rim(a + 0.094, 0.159, 0.155), rim(a + 0.17 + dir * 0.105, 0.278, 0.16)],
        dir ? 0.013 : 0.023,
      )
    }
    path(silver, [rim(a, 0.041, 0.162), rim(a + 0.086, 0.152, 0.165), rim(a + 0.203, 0.273, 0.176)], 0.005)
  }
  piece(satin, new T.CylinderGeometry(0.063, 0.063, 0.042, 18).rotateZ(Math.PI / 2).translate(s * 0.165, 0, 0))
  ring(accent, 0.043, 0.005, s * 0.188)
  for (let j = 0; j < 5; j++)
    piece(
      silver,
      new T.CylinderGeometry(0.007, 0.007, 0.015, 6)
        .rotateZ(Math.PI / 2)
        .translate(...rim(j * 1.25664, 0.052, 0.186)),
    )
  return finish()
}
