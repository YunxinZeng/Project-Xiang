import { platform } from '../platform/runtime'
type Choice = 'portrait' | 'wallpaper'
const key = (kind: Choice) => 'xiang.local.' + kind
function apply(kind: Choice, value: string) {
  const present = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(value)
  document.documentElement.style.setProperty('--user-' + kind, present ? 'url("' + value + '")' : 'none')
  document.documentElement.classList.toggle('user-' + kind, present)
}
await Promise.all(
  (['portrait', 'wallpaper'] as const).map(async (k) => apply(k, await platform.load<string>(key(k), ''))),
)
export function customize(kind: Choice, clear: boolean, notify: (text: string) => void) {
  const store = async (value: string) => {
    if (!(await platform.save(key(kind), value))) {
      notify('本地空间不足，原图已保留')
      return
    }
    apply(kind, value)
    notify((kind === 'portrait' ? '头像' : '壁纸') + (value ? '已更新' : '已恢复默认'))
  }
  if (clear) {
    void store('')
    return
  }
  const file = document.createElement('input')
  file.type = 'file'
  file.accept = 'image/jpeg,image/png,image/webp'
  file.onchange = async () => {
    const f = file.files?.[0]
    if (!f) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type) || f.size > 16 * 1024 * 1024) {
      notify('请选择 16 MB 以内的 PNG、JPEG 或 WebP')
      return
    }
    const url = URL.createObjectURL(f)
    try {
      const pic = new Image()
      pic.src = url
      await pic.decode()
      const c = document.createElement('canvas')
      c.width = kind === 'portrait' ? 288 : 720
      c.height = kind === 'portrait' ? 288 : 1440
      const r = Math.max(c.width / pic.width, c.height / pic.height)
      const g = c.getContext('2d')!
      g.fillStyle = '#162331'
      g.fillRect(0, 0, c.width, c.height)
      g.drawImage(
        pic,
        (c.width - r * pic.width) / 2,
        (c.height - r * pic.height) / 2,
        pic.width * r,
        pic.height * r,
      )
      await store(c.toDataURL('image/jpeg', 0.86))
    } catch {
      notify('图片解码失败，请重选')
    } finally {
      URL.revokeObjectURL(url)
    }
  }
  file.click()
}
