import * as T from 'three/webgpu'
import type { Pt } from '../geo/geo'
export type V = [number, number, number]
const c = new T.Color()
export class Batch {
  p: number[] = []
  u: number[] = []
  colors: number[] = []
  index: number[] = []
  push(a: V, u: number, v: number, tint: number) {
    this.p.push(...a)
    this.u.push(u, v)
    c.setHex(tint)
    this.colors.push(c.r, c.g, c.b)
  }
  quad(a: V, b: V, d: V, e: V, tint = 0xffffff, u = 1, v = 1, x = 0, y = 0) {
    const i = this.p.length / 3
    this.push(a, x, y, tint)
    this.push(b, x + u, y, tint)
    this.push(d, x + u, y + v, tint)
    this.push(e, x, y + v, tint)
    this.index.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }
  top(p: Pt[], h: number, tint: number) {
    const i = this.p.length / 3
    const faces = T.ShapeUtils.triangulateShape(
      p.map(([x, z]) => new T.Vector2(x, z)),
      [],
    )
    for (const [x, z] of p) this.push([x, h, z], x / 6, z / 6, tint)
    for (const [a, b, c] of faces) this.index.push(i + c, i + b, i + a)
  }
  strip(x: number, z: number, dx: number, dz: number, w: number, l: number, h: number, tint: number) {
    const a = dx * l * 0.5,
      b = dz * l * 0.5,
      u = -dz * w * 0.5,
      v = dx * w * 0.5
    this.quad(
      [x - a - u, h, z - b - v],
      [x - a + u, h, z - b + v],
      [x + a + u, h, z + b + v],
      [x + a - u, h, z + b - v],
      tint,
      w / 4,
      l / 4,
    )
  }
  mesh(mat: T.Material, cast = true, receive = true) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(this.u, 2))
    g.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    g.setIndex(this.index)
    g.computeVertexNormals()
    const m = new T.Mesh(g, mat)
    m.castShadow = cast
    m.receiveShadow = receive
    return m
  }
}
const transform = new T.Object3D()
export class Instances {
  a: { matrix: T.Matrix4; tint: number }[] = []
  add(x: number, y: number, z: number, w: number, h: number, d: number, tint: number, angle = 0, roll = 0) {
    transform.position.set(x, y, z)
    transform.scale.set(w, h, d)
    transform.rotation.set(0, angle, roll, 'YXZ')
    transform.updateMatrix()
    this.a.push({ matrix: transform.matrix.clone(), tint })
  }
  mesh(mat: T.Material, geo: T.BufferGeometry, shadow = true) {
    const m = new T.InstancedMesh(geo, mat, this.a.length)
    this.a.forEach(({ matrix, tint }, i) => {
      m.setMatrixAt(i, matrix)
      m.setColorAt(i, c.setHex(tint))
    })
    m.castShadow = shadow
    m.receiveShadow = shadow
    return m
  }
}
