import { profile, validate, resolve, type Pack, type Profile } from './schema'
import { platform } from '../platform/runtime'
const url = import.meta.env.BASE_URL + 'packs/'
const storageKey = 'xiang.visual.packs.v1'
export const desktop = platform.name === 'Windows Web'
export let installed: Pack[] = []
export let managed = false
export let notice = ''
let choices: string[] = []
if (desktop) {
  try {
    const index = await (await fetch(url + 'index.json', { cache: 'no-store' })).json()
    managed = index !== null
    if (managed) {
      installed = index.map(validate)
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? 'null')
      const desktopRTX = location.origin === 'https://xiang.localhost' && parent !== window
      const wanted = Array.isArray(saved)
        ? saved
        : desktopRTX
          ? ['xiang.people', 'xiang.ultra']
          : ['xiang.people']
      for (const id of wanted)
        if (installed.some((p) => p.id === id)) {
          try {
            choices = resolve(installed, [...choices, id]).active
          } catch (e) {
            notice = String(e)
          }
        }
    }
  } catch (e) {
    managed = true
    notice = '已回退标准资源 · ' + String(e)
    installed = []
    choices = []
  }
}
export const registry = resolve(installed, choices)
export function select(list: string[]) {
  localStorage.setItem(storageKey, JSON.stringify(resolve(installed, list).active))
}
export async function payload(slot: string) {
  const a = registry.slots.get(slot)
  if (!a) throw Error('未启用资源 ' + slot)
  const r = await fetch(url + a.owner.id + '/' + a.owner.version + '/' + a.file, { redirect: 'error' })
  if (!r.ok) throw Error('读取失败 ' + slot)
  const data = await r.arrayBuffer()
  const sum = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', data)))
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('')
  if (sum !== a.sha256 || data.byteLength !== a.bytes) throw Error('校验失败 ' + slot)
  return data
}
async function read(key: Profile) {
  if (!registry.slots.has(key)) return
  try {
    return profile(key, JSON.parse(new TextDecoder().decode(await payload(key))))
  } catch (e) {
    notice = String(e)
    return
  }
}
export const [coach, glassProfile, ultra, treeProfile] = await Promise.all([
  read('vehicle.coachwork'),
  read('city.facade'),
  read('renderer.quality'),
  read('city.trees'),
])
export function change(list: string[], id: string) {
  const enabled = resolve(installed, list)
  function depends(p: string, target: string): boolean {
    return (
      p === target ||
      Object.keys(installed.find((x) => x.id === p)?.requires ?? {}).some((k) => depends(k, target))
    )
  }
  if (enabled.active.includes(id)) return enabled.active.filter((k) => !depends(k, id))
  const add = resolve(installed, [id])
  const replaced = new Set<string>()
  for (const slot of add.slots.keys()) {
    const prior = enabled.slots.get(slot)
    if (prior && !add.active.includes(prior.owner.id)) replaced.add(prior.owner.id)
  }
  return resolve(installed, [...enabled.active.filter((k) => ![...replaced].some((v) => depends(k, v))), id])
    .active
}
