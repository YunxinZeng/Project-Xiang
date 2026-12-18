import * as T from 'three/webgpu'
import { canvas, map } from '../render/atlas'
import { scene } from '../render/render'
import { rng, dist, type City, type Pt } from '../geo/geo'

// Measured street width varies. Use a nominal 24 m surface on the existing pedestrian axis.
// The tile layout, borders, drainage and guiding strips are a visual interpretation.
function stonework() {
  const g = canvas(2048, 512),
    random = rng(15988592)
  g.fillStyle = '#655f5b'
  g.fillRect(0, 0, 2048, 512)
  for (let i = 0; i < 16; i++)
    for (let j = -1; j < 32; j++) {
      const x = 64 * j + 32 * (i % 2),
        y = i * 32
      const d = Math.abs(x + 32 - 1024)
      const tint = d > 820 ? [158, 149, 141] : d > 676 ? [134, 129, 123] : [185, 180, 172]
      const v = Math.floor(15 * random() - 7)
      g.fillStyle = 'rgb(' + tint.map((c) => c + v).join(',') + ')'
      g.fillRect(x + 1, y + 1, 63, 31)
      g.fillStyle = '#ffffff28'
      g.fillRect(x + 1, y + 1, 63, 1)
      g.fillRect(x + 1, y + 1, 1, 31)
    }
  for (let s = 0; s < 2; s++) {
    g.save()
    if (s) {
      g.translate(2048, 0)
      g.scale(-1, 1)
    }
    for (const x of [168, 338]) {
      g.fillStyle = '#5a5654'
      g.fillRect(x, 0, 19, 512)
      g.fillStyle = '#c5aa79'
      g.fillRect(x + 8, 0, 3, 512)
    }
    g.fillStyle = '#3f4241'
    g.fillRect(198, 0, 21, 512)
    g.fillStyle = '#918d86'
    for (let i = 0; i < 512; i += 4) g.fillRect(199, i, 19, i % 64 ? 2 : 4)
    for (let y = 0; y < 512; y += 32) {
      g.fillStyle = '#c7ae76'
      g.fillRect(294, y, 29, 31)
      for (let x = 298; x < 323; x += 6) {
        g.fillStyle = '#9c8157'
        g.fillRect(x, y + 3, 3, 26)
        g.fillStyle = '#e7cf97'
        g.fillRect(x, y + 3, 1, 25)
      }
    }
    g.restore()
  }
  const image = g.getImageData(0, 0, 2048, 512),
    a = image.data
  for (let i = 0; i < a.length; i += 4) {
    const v = (random() - 0.5) * (random() < 0.08 ? 100 : 24)
    a[i] += v
    a[i + 1] += v
    a[i + 2] += v
  }
  g.putImageData(image, 0, 0)
  return map(g, true)
}
export function promenade(city: City) {
  const road = city.roads.find((r) => r.id === 15988592 && r.walk && !r.modified)
  if (!road || road.p.length < 2) return
  const v: number[] = [],
    uv: number[] = [],
    indices: number[] = []
  const normal = (a: Pt, b: Pt) => {
    const len = dist(a, b)
    return new T.Vector2((b[1] - a[1]) / len, (a[0] - b[0]) / len)
  }
  let along = 0
  const p = road.p
  for (let i = 0; i < p.length; i++) {
    if (i) along += dist(p[i - 1], p[i])
    const n = normal(p[Math.max(0, i - 1)], p[Math.max(1, i)])
    const next = i === p.length - 1 ? n.clone() : normal(p[i], p[i + 1])
    const bisector = next.add(n).normalize()
    const width = 12 / Math.max(0.8, bisector.dot(n))
    for (const side of [-1, 1]) {
      v.push(p[i][0] + side * bisector.x * width, 0.017, p[i][1] + side * bisector.y * width)
      uv.push(side > 0 ? 1 : 0, along / 6)
    }
    const j = i * 2
    if (i) indices.push(j - 2, j, j - 1, j - 1, j, j + 1)
  }
  const geo = new T.BufferGeometry()
  geo.setIndex(indices)
  geo.setAttribute('position', new T.Float32BufferAttribute(v, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.computeVertexNormals()
  const mesh = new T.Mesh(geo, new T.MeshStandardMaterial({ map: stonework(), roughness: 0.77 }))
  mesh.name = '黄兴路步行街铺装'
  mesh.receiveShadow = true
  scene.add(mesh)
}
