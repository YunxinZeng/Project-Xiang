import type { Progress } from './jobs.ts'
export type Life = {
  story: number
  jacket: boolean
  tea: number
  clockShots?: number
  photos: string[]
  favorites: number[]
  messages: string[]
  log: [string, number][]
}
export function life(p: Progress): Life {
  return (p.life ??= {
    story: 0,
    jacket: false,
    tea: 0,
    photos: [],
    favorites: [],
    messages: ['阿沅 · L7 的晚霞特别好看，一起去拍一张？'],
    log: [],
  })
}
// Progress in v0.3 recorded the old L7 display name. Keep the original photo and ledger intact.
export function migrateLife(p: Progress) {
  const state = p.life
  if (state?.messages) state.messages = state.messages.map((t) => t.replaceAll('湘币', '元'))
  if (!state || !state.photos.includes('湘水双环')) return
  state.photos = [...new Set(state.photos.map((name) => (name === '湘水双环' ? '国金观景台' : name)))]
  state.messages = state.messages.map((line) => line.replaceAll('湘水双环', '国金观景台'))
}
export function account(p: Progress, label: string, amount: number) {
  if (p.coins + amount < 0 || !Number.isInteger(amount)) return false
  p.coins += amount
  const history = life(p).log
  history.unshift([label, amount])
  history.splice(60)
  return true
}
export function photograph(p: Progress, name: string) {
  const state = life(p)
  if (name === '国金观景台' && state.story === 1) {
    state.story = 2
    state.messages.unshift('阿沅 · 收到你的照片了！坐电梯下楼，来一杯桂花茶吧。')
    account(p, 'L7 摄影委托', 65)
  }
  if (name === '长沙街头' || state.photos.includes(name)) return
  state.photos.push(name)
  account(p, name + ' · 首拍', 15)
}
// Only a successfully stored rear-camera shot can advance this collection.
export function clockPhoto(p: Progress, hour: number) {
  const l = life(p)
  const period = hour >= 6 && hour < 12 ? 1 : hour >= 17 && hour < 22 ? 2 : 0
  const before = l.clockShots ?? 0
  if (!period || before & period) return false
  l.clockShots = before | period
  if (l.clockShots === 3) {
    account(p, '钟楼朝暮 · 摄影组照', 90)
    l.messages.unshift('阿沅 · 同一座钟楼，两种光线。组照收到了，稿酬已入账。')
    l.messages.splice(30)
    return true
  }
  return false
}
export function tea(p: Progress, street: boolean) {
  const state = life(p)
  if (!account(p, '桂花茶', -12)) return false
  state.tea++
  if (state.story === 2 && street) {
    state.story = 3
    state.jacket = true
    state.messages.unshift('阿沅 · 送你一件夜游外套。去背包换上吧。')
    account(p, '初到星城 · 成就', 80)
  }
  return true
}
