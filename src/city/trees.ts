import { pc } from '../platform/runtime'
import { treeProfile } from '../packs/runtime'
import * as T from 'three/webgpu'
import { canvas, map } from '../render/atlas'
import { rng } from '../geo/geo'
const r = rng(572),
  g = canvas(512, 512)
if (pc) {
  // Branchlets and asymmetric leaf sprays. Gaps at the tips preserve the sky through each crown.
  for (let j = 0; j < 57; j++) {
    const a = j * 2.39996,
      d = 196 * Math.sqrt(r()),
      x = 256 + Math.cos(a) * d,
      y = 255 + Math.sin(a) * d * 0.91
    g.lineWidth = 1.1
    for (let k = 0; k < 6; k++) {
      const b = a + (r() - 0.5) * 3,
        l = 24 + 34 * r(),
        u = x + Math.cos(b) * l,
        v = y + Math.sin(b) * l
      g.strokeStyle = '#6c704c'
      g.beginPath()
      g.moveTo(x, y)
      g.lineTo(u, v)
      g.stroke()
      for (let n = 0; n < 21; n++) {
        const t = r(),
          px = x + (u - x) * t + 26 * r() - 13,
          py = y + (v - y) * t + 26 * r() - 13
        const value = 95 + Math.floor(75 * (1 - py / 512) + r() * 80)
        g.fillStyle = 'rgb(' + value + ',' + value + ',' + Math.round(value * (0.81 + 0.19 * r())) + ')'
        g.beginPath()
        g.ellipse(px, py, 5 + 6 * r(), 2.6 + 2.2 * r(), b + Math.sin(n * 4.2) * 0.96, 0, Math.PI * 2)
        g.fill()
      }
    }
  }
} else
  for (let j = 0; j < 98; j++) {
    const a = r() * 6.28,
      d = Math.sqrt(r()) * 196,
      x = 256 + Math.cos(a) * d,
      y = 249 + Math.sin(a) * d * 0.9
    g.fillStyle = 'rgba(33,41,32,.57)'
    g.beginPath()
    g.ellipse(x, y, 31, 27, a, 0, 6.29)
    g.fill()
    for (let i = 0; i < 185; i++) {
      const theta = r() * 6.28,
        radius = Math.sqrt(r()) * 56
      const px = x + Math.cos(theta) * radius,
        py = y + Math.sin(theta) * radius
      const v = 65 + Math.floor((1 - py / 512) * 92 + r() * 95)
      g.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'
      g.beginPath()
      g.ellipse(px, py, 3 + r() * 4, 2.1 + r() * 3, theta, 0, Math.PI * 2)
      g.fill()
    }
  }
export const foliage = new T.MeshStandardMaterial({
  map: map(g),
  alphaTest: 0.44,
  side: T.DoubleSide,
  roughness: 1,
})
export const crown = new T.PlaneGeometry(2.8, 2.7, pc ? 4 : 1, pc ? 3 : 1)
if (pc) {
  const pos = crown.attributes.position
  for (let i = 0; i < pos.count; i++)
    pos.setZ(i, 0.45 - 0.215 * pos.getX(i) ** 2 - 0.13 * pos.getY(i) ** 2 + 0.15 * Math.sin(i * 7.4))
  crown.computeVertexNormals()
}
// One shared, tapered trunk mesh for a streamed block. Preserve the original placement,
// random sequence, root collision and canopy height. No extra draw per tree.
export const bark = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.91 })
export const streetTree = treeProfile
  ? branching(treeProfile)
  : pc
    ? branching({ girth: 0.156, spread: 1.04, fork: 0.445 })
    : undefined
function branching({ girth, spread, fork }: Record<string, number>) {
  const pos: number[] = [],
    tints: number[] = [],
    indices: number[] = []
  const f = fork * 6.5
  function limb(points: T.Vector3[], radii: number[], sides: number) {
    let u = new T.Vector3(1, 0, 0)
    for (let i = 0; i < points.length; i++) {
      const t = points[Math.min(points.length - 1, i + 1)]
        .clone()
        .sub(points[Math.max(0, i - 1)])
        .normalize()
      u = u.clone().addScaledVector(t, -u.dot(t)).normalize()
      const v = t.clone().cross(u)
      const first = pos.length / 3
      for (let j = 0; j < sides; j++) {
        const a = (j * 2 * Math.PI) / sides
        const r = radii[i] * (1 + 0.066 * Math.sin(5 * a + 0.46 * i) + 0.035 * Math.cos(7 * a + i * 0.23))
        const p = points[i]
          .clone()
          .addScaledVector(u, r * Math.cos(a))
          .addScaledVector(v, r * Math.sin(a))
        pos.push(p.x, p.y, p.z)
        const light = 0.76 + 0.21 * Math.cos(j * 4.3 + i * 0.31) + 0.09 * Math.sin(i * 0.87)
        tints.push(0.24 * light, 0.18 * light, 0.13 * light)
        if (i) {
          const l = first + j,
            n = first + ((j + 1) % sides)
          indices.push(l - sides, n - sides, l, l, n - sides, n)
        }
      }
    }
  }
  limb(
    [
      [-0.012, -0.04, 0],
      [0.018, 0.17, 0],
      [0.025, 0.45, 0.013],
      [0, 1.43, 0.025],
      [-0.063, 2.23, 0.011],
      [0, f, 0],
      [0.09, f + 0.54, 0.07],
      [0.16, 5.4, -0.03],
      [0.31, 6.7, 0.11],
    ].map(([x, y, z]) => new T.Vector3(x, y, z)),
    [1.72, 1.29, 1.1, 1, 0.93, 0.95, 0.75, 0.39, 0.1].map((v) => v * girth),
    12,
  )
  for (let j = 0; j < 6; j++) {
    const a = j * 2.399
    const offset = (s: number, h: number, v = 0) =>
      new T.Vector3(Math.cos(a) * s - Math.sin(a) * v, h, Math.sin(a) * s + Math.cos(a) * v)
    const rise = f + 0.265 * j
    const len = (1.65 + 0.28 * Math.cos(5 * j)) * spread
    const tip = offset(len, 6.43 + Math.sin(j) * 0.43, 0.34)
    const elbow = offset(len * 0.67, rise + (6.3 - rise) * 0.56, -0.1)
    limb(
      [offset(0.015, rise), offset(len * 0.31, rise + 0.55, 0.08), elbow, tip],
      [0.69, 0.59, 0.35, 0.055].map((v) => girth * v),
      7,
    )
    limb(
      [
        elbow,
        elbow
          .clone()
          .lerp(tip, 0.53)
          .add(offset(0.09, 0.1, -0.42)),
        tip.clone().add(offset(-0.19, 0.17, -1.1)),
      ],
      [0.042, 0.025, 0.005],
      5,
    )
    if (pc)
      for (let k = 0; k < 4; k++) {
        const base = elbow.clone().lerp(tip, 0.22 * k)
        const end = base
          .clone()
          .add(offset(0.39 + Math.cos(k + j) * 0.31, 0.66 + 0.23 * Math.sin(k + j), k % 2 ? 0.74 : -0.76))
        limb([base, base.clone().lerp(end, 0.56).add(offset(0.08, 0.13)), end], [0.031, 0.019, 0.004], 4)
      }
    limb([offset(0, 0.39), offset(0.19, 0.117), offset(0.46, -0.01)], [0.094, 0.078, 0.016], 6)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(tints, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}
