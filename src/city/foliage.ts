import * as T from 'three/webgpu'
import { rng } from '../geo/geo'

// One indexed canopy per batch. Ridges and petals share vertices along the midrib,
// and receive different irradiance as the camera moves past each planting bed.
export function canopy(flowers: boolean) {
  const random = rng(flowers ? 238 : 913)
  const p: number[] = [],
    c: number[] = [],
    idx: number[] = []
  function blade(
    x: number,
    y: number,
    z: number,
    theta: number,
    length: number,
    rise: number,
    width: number,
    bend: number,
    value: number,
  ) {
    const start = p.length / 3
    const dx = Math.cos(theta),
      dz = Math.sin(theta)
    function v(t: number, side: number, h: number, shade: number) {
      p.push(x + length * t * dx - side * width * dz, y + t * rise + h, z + length * t * dz + side * width * dx)
      c.push(shade * value, shade * value * (flowers ? 0.87 : 0.99), shade * value * (flowers ? 0.86 : 0.91))
    }
    v(0, 0, 0, 0.37)
    v(0.54, -1, bend, 0.94)
    v(0.59, 0, bend + width * 0.29, 1.2)
    v(0.54, 1, bend, 0.83)
    v(1, 0, 0, flowers ? 1.24 : 1.05)
    for (const i of [0, 1, 2, 0, 2, 3, 1, 4, 2, 2, 4, 3]) idx.push(start + i)
  }
  if (flowers) {
    for (let b = 0; b < 4; b++) {
      const a = b * 2.4,
        r = b ? 0.68 : 0
      const x = r * Math.cos(a),
        z = r * Math.sin(a),
        y = b ? random() * 0.33 : 0.47
      for (let i = 0; i < 7; i++)
        blade(
          x,
          y,
          z,
          a + (i * Math.PI * 2) / 7,
          0.41,
          0.24 + random() * 0.23,
          0.174,
          -0.036,
          0.74 + random() * 0.52,
        )
      for (let i = 0; i < 3; i++) blade(x, y + 0.12, z, a + i * 2.094, 0.166, 0.38, 0.1, 0.01, 1.65)
    }
  } else {
    for (let i = 0; i < 57; i++) {
      const a = 2.39996 * i,
        r = Math.sqrt((i + 0.25) / 57),
        v = Math.sqrt(1 - r * r)
      const h = v * 0.75 + random() * 0.15
      blade(
        0.71 * r * Math.cos(a),
        h - 0.18,
        0.71 * r * Math.sin(a),
        a + random() * 0.86 - 0.43,
        0.27 + random() * 0.2,
        0.13 + v * 0.19 + random() * 0.14,
        0.09 + random() * 0.055,
        0.086,
        0.48 + 0.45 * v + random() * 0.39,
      )
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}
