import { area, dist, type Pt, type City, type Building, type Road, type Facility } from './geo.ts'
export type Entity = Building | Road | Facility
export type Change = { layer: 'buildings' | 'roads' | 'facilities'; entity: Entity }
export type District = {
  version: 1
  revision: number
  source: string
  license: string
  block: string
  changes: Change[]
}
export const draftKey = 'xiang.district.1'
export function key(c: Change) {
  return c.layer + ':' + c.entity.id
}
export function checkModel(url: string) {
  if (
    !/^data:(model\/gltf\+json|model\/gltf-binary|application\/octet-stream);base64,[A-Za-z0-9+/=]+$/.test(
      url,
    ) ||
    url.length > 3500000
  )
    throw Error('需要小于 2.5 MiB 的内嵌 GLB / glTF')
  const bytes = Uint8Array.from(atob(url.split(',')[1]), (c) => c.charCodeAt(0)),
    view = new DataView(bytes.buffer)
  const binary = view.getUint32(0, true) === 0x46546c67
  const doc = JSON.parse(
    new TextDecoder().decode(binary ? bytes.slice(20, 20 + view.getUint32(12, true)) : bytes),
  )
  if (doc.asset?.version !== '2.0' || !doc.meshes?.length) throw Error('需要 glTF 2.0 网格')
  for (const a of [...(doc.buffers || []), ...(doc.images || [])])
    if (a.uri && !/^data:(application\/(octet-stream|gltf-buffer)|image\/(png|jpeg|webp));base64,/.test(a.uri))
      throw Error('请打包外部纹理及缓冲区')
  return bytes.buffer
}
const finite = (n: number, l: number, h: number) => Number.isFinite(n) && n >= l && n <= h
function crosses(p: Pt[]) {
  const side = ([x, z]: Pt, [u, v]: Pt, [a, b]: Pt) => (u - x) * (b - z) - (v - z) * (a - x)
  for (let i = 0; i < p.length; i++)
    for (let j = i + 2; j < p.length; j++) {
      const a = p[i],
        b = p[i + 1],
        c = p[j],
        d = p[(j + 1) % p.length]
      if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) return true
    }
  return false
}
export function validate(d: District) {
  if (
    d?.version !== 1 ||
    !Number.isSafeInteger(d.revision) ||
    d.revision < 1 ||
    ![d.source, d.license, d.block].every(
      (v) => typeof v === 'string' && v.trim().length > 0 && v.length <= 300,
    ) ||
    !Array.isArray(d.changes) ||
    d.changes.length > 500
  )
    throw Error('区块版本、来源、许可或数量无效')
  const seen = new Set<string>()
  for (const c of d.changes) {
    const k = key(c),
      e = c.entity,
      p = e.p,
      err = () => {
        throw Error('无效实体或重复 ID · ' + k)
      }
    if (
      !Number.isSafeInteger(e.id) ||
      !e.id ||
      seen.has(k) ||
      typeof e.n !== 'string' ||
      e.n.length > 90 ||
      typeof e.k !== 'string' ||
      !Array.isArray(p) ||
      p.length > 512 ||
      p.some(
        (a, i) =>
          !Array.isArray(a) ||
          a.length !== 2 ||
          !a.every((n) => finite(n, -1500, 1500)) ||
          (i > 0 && dist(a, p[i - 1]) < 0.01),
      )
    )
      err()
    seen.add(k)
    if (c.layer === 'buildings') {
      const b = e as Building
      if (
        p.length < 3 ||
        Math.abs(area(p)) < 5 ||
        crosses(p) ||
        !finite(b.h, 2, 600) ||
        !Number.isInteger(b.levels ?? 0) ||
        !finite(b.levels ?? 0, 0, 150) ||
        (b.color && !/^#[0-9a-f]{6}$/i.test(b.color)) ||
        !finite(b.modelYaw ?? 0, -3600, 3600) ||
        typeof (b.shop ?? '') !== 'string'
      )
        err()
      if (b.model) checkModel(b.model)
    } else if (c.layer === 'roads') {
      const r = e as Road
      if (
        p.length < 2 ||
        !finite(r.w, 1, 70) ||
        !finite(r.sidewalk ?? 0, 0, 20) ||
        !Number.isInteger(r.lanes ?? 0) ||
        !finite(r.lanes ?? 0, 0, 16) ||
        typeof r.one !== 'boolean' ||
        typeof r.walk !== 'boolean'
      )
        err()
    } else if (
      c.layer !== 'facilities' ||
      p.length !== 1 ||
      !['tree', 'shop', 'metro', 'bus', 'signal', 'barrier'].includes(e.k) ||
      !finite((e as Facility).angle ?? 0, -3600, 3600)
    )
      err()
  }
  return d
}
export function apply(city: City, d: District) {
  city.facilities ??= []
  for (const { layer, entity } of validate(d).changes) {
    const a: Entity[] = city[layer]!,
      i = a.findIndex((q) => q.id === entity.id)
    const next = { ...structuredClone(entity), modified: true, source: d.source, confidence: '贡献 · 待审核' }
    if (i < 0) a.push(next)
    else a[i] = next
  }
  return city
}
