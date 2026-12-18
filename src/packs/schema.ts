// Pure data contract. Both the desktop installer and the game use these checks.
export type Binding = { slot: string; file: string; sha256: string; bytes: number }
export type Pack = {
  id: string
  version: string
  title: string
  credit: string
  license: string
  abi: 1
  requires: Record<string, string>
  assets: Binding[]
}
const id = /^[a-z][a-z0-9-]{0,26}(\.[a-z][a-z0-9-]{0,26}){1,3}$/
const version = /^(0|[1-9]\d{0,3})\.(0|[1-9]\d{0,3})\.(0|[1-9]\d{0,3})$/
const reserved = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])\./i
function keyOk(key: unknown) {
  return typeof key === 'string' && id.test(key) && !reserved.test(key)
}
function versionOk(value: unknown) {
  return typeof value === 'string' && version.test(value)
}
const allowed =
  /^(character\.cs(0[1-9]|10)\.(high|compact)|road\.(surface|normal)|vehicle\.coachwork|city\.(facade|trees)|renderer\.quality)$/
function check(test: unknown, msg: string): asserts test {
  if (!test) throw Error(msg)
}
export function validate(p: Pack) {
  check(
    p && p.abi === 1 && keyOk(p.id) && versionOk(p.version) && p.id !== 'core.base',
    '包标识、版本或 ABI 不匹配',
  )
  check(
    [p.credit, p.license, p.title].every((v) => typeof v === 'string' && v.trim() && v.length <= 180),
    '缺少署名或许可',
  )
  check(p.requires && typeof p.requires === 'object' && !Array.isArray(p.requires), '依赖表错误')
  for (const [key, v] of Object.entries(p.requires))
    check(keyOk(key) && versionOk(v) && p.id !== key, '依赖标识错误')
  check(Array.isArray(p.assets) && p.assets.length > 0 && p.assets.length <= 40, '资产数量错误')
  const slots = new Set<string>(),
    names = new Set<string>()
  let sum = 0
  for (const a of p.assets) {
    check(typeof a.slot === 'string' && allowed.test(a.slot) && !slots.has(a.slot), '未知或重复槽位 ' + a.slot)
    const ext = a.slot.startsWith('character.') ? 'glb' : a.slot.startsWith('road.') ? 'webp' : 'json'
    check(
      typeof a.file === 'string' &&
        !reserved.test(a.file) &&
        a.file !== 'manifest.json' &&
        /^[a-z0-9][a-z0-9_-]{0,50}\.[a-z0-9]+$/.test(a.file) &&
        !names.has(a.file) &&
        a.file.endsWith('.' + ext),
      '文件名或类型错误',
    )
    check(
      typeof a.sha256 === 'string' &&
        /^[0-9a-f]{64}$/.test(a.sha256) &&
        Number.isSafeInteger(a.bytes) &&
        a.bytes > 0 &&
        a.bytes <= 67108864,
      '文件长度或摘要错误',
    )
    slots.add(a.slot)
    names.add(a.file)
    sum += a.bytes
  }
  check(sum <= 536870912, '单包不超过 512 MiB')
  check(slots.has('road.surface') === slots.has('road.normal'), '路面贴图需成对提供')
  return p
}
export function resolve(list: Pack[], ids: string[]) {
  const all = new Map(list.map((p) => [validate(p).id, p]))
  check(all.size === list.length, '同一个 ID 同时只能启用一个版本')
  const active = new Set<string>(),
    todo = new Set<string>()
  const slots = new Map<string, Binding & { owner: Pack }>()
  function use(key: string, required?: string) {
    if (key === 'core.base') {
      check(!required || required === '1.0.0', '核心版本不兼容')
      return
    }
    const p = all.get(key)
    check(p && (!required || p.version === required), '缺失依赖或版本不符 ' + key)
    check(!todo.has(key), '循环依赖 ' + key)
    if (active.has(key)) return
    todo.add(key)
    for (const [k, v] of Object.entries(p.requires)) use(k, v)
    todo.delete(key)
    for (const a of p.assets) {
      check(!slots.has(a.slot), '同一槽位冲突 ' + a.slot)
      slots.set(a.slot, { ...a, owner: p })
    }
    active.add(key)
  }
  for (const key of ids) use(key)
  return { active: [...active], slots }
}
export const limits = {
  'vehicle.coachwork': { metal: [0.15, 0.78], coat: [0.04, 0.38], rough: [0.18, 0.48], detail: [1, 2] },
  'city.trees': { girth: [0.105, 0.195], spread: [0.75, 1.35], fork: [0.42, 0.62] },
  'city.facade': { metal: [0.1, 0.7], rough: [0.13, 0.55], glow: [0.2, 1.15] },
  'renderer.quality': { reflection: [0.25, 0.9], shadow: [2048, 4096], filter: [4, 16] },
}
export type Profile = keyof typeof limits
export function profile(slot: Profile, obj: Record<string, number>) {
  check(Object.hasOwn(limits, slot), '未注册参数')
  check(
    obj &&
      typeof obj === 'object' &&
      !Array.isArray(obj) &&
      Object.keys(obj).every((k) => Object.hasOwn(limits[slot], k)),
    '参数名称错误',
  )
  for (const [k, [min, max]] of Object.entries(limits[slot])) {
    check(Number.isFinite(obj[k]) && obj[k] >= min && obj[k] <= max, '参数越界 ' + k)
    if (['detail', 'shadow', 'filter'].includes(k))
      check(Number.isInteger(obj[k]) && !(obj[k] & (obj[k] - 1)), '档位错误')
  }
  return obj
}
