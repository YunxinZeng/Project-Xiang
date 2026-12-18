// Gamepad standard positions 0..15, not XInput bitmasks. Choosing the Xbox legend
// labels the standardized positions, it does not assert a third party device's brand.
const xbox = 'A B X Y LB RB LT RT View Menu LS RS ↑ ↓ ← →'.split(' ')
const styles: Record<string, string[]> = {
  xbox,
  ps: '× ○ □ △ L1 R1 L2 R2 Create Options L3 R3 ↑ ↓ ← →'.split(' '),
  switch: 'B A Y X L R ZL ZR − + LS RS ↑ ↓ ← →'.split(' '),
}
export function detectLegend(pad: Pick<Gamepad, 'mapping' | 'id'>) {
  if (pad.mapping !== 'standard' && !/XInput STANDARD GAMEPAD/i.test(pad.id)) return 'numbers'
  if (/DualSense|DualShock|Sony Interactive Entertainment Wireless Controller|Vendor: 054c/i.test(pad.id))
    return 'ps'
  if (/Nintendo|Vendor: 057e/i.test(pad.id)) return 'switch'
  return 'xbox'
}
export function buttonName(i: number, style: string) {
  return (Object.hasOwn(styles, style) ? styles[style][i] : undefined) || '键 ' + (i + 1)
}
const buttonTitles = [
  'A · 下方',
  'B · 右侧',
  'X · 左侧',
  'Y · 上方',
  'LB · 左肩键',
  'RB · 右肩键',
  'LT · 左扳机',
  'RT · 右扳机',
  'View · 视图键',
  'Menu · 菜单键',
  'LS · 按下左摇杆',
  'RS · 按下右摇杆',
  '方向键上',
  '方向键下',
  '方向键左',
  '方向键右',
]
const shapes = [
  'a',
  'b',
  'x',
  'y',
  'lb',
  'rb',
  'lt',
  'rt',
  'view',
  'menu',
  'stick',
  'stick',
  'dir',
  'dir',
  'dir',
  'dir',
]
export function keycap(i: number, style: string) {
  if (!Number.isInteger(i) || i < 0 || i > 63) return ''
  const name = buttonName(i, style)
  const standard = style === 'xbox' && i < 16
  const title = standard ? buttonTitles[i] : name
  const kind = standard ? shapes[i] : 'generic'
  return (
    '<kbd class="padKey pk-' +
    kind +
    '" data-button="' +
    i +
    '" title="' +
    title +
    '" aria-label="' +
    title +
    '">' +
    name +
    '</kbd>'
  )
}
