import { glassProfile } from '../packs/runtime'
import * as T from 'three/webgpu'
import { texture, uv } from 'three/tsl'
import { rng } from '../geo/geo'
import { night } from './render'
export function canvas(w: number, h: number) {
  const el = document.createElement('canvas')
  el.width = w
  el.height = h
  return el.getContext('2d')!
}
export function map(ctx: CanvasRenderingContext2D, repeat = false) {
  const t = new T.CanvasTexture(ctx.canvas)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 8
  if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping
  return t
}
const rng1 = rng(375)
function facade(style: number) {
  const g = canvas(1024, 1024),
    e = canvas(1024, 1024),
    glass = style > 0
  function rect(x: number, y: number, w: number, h: number, c: string) {
    g.fillStyle = c
    g.fillRect(x, y, w, h)
  }
  rect(0, 0, 1024, 1024, glass ? '#4d6375' : '#b8ae9f')
  e.fillStyle = '#000'
  e.fillRect(0, 0, 1024, 1024)
  const w = style === 2 ? 64 : 128,
    h = 128
  for (let y = 0; y < 1024; y += h)
    for (let x = 0; x < 1024; x += w) {
      if (!glass) {
        rect(x, y, w, 4, '#716861')
        rect(x, y + 4, w, 3, '#e4dcd1')
        rect(x, y + 7, 2, h, '#988e80')
        rect(x + 12, y + 22, 101, 75, '#5b504b')
        rect(x + 11, y + 94, 105, 6, '#eee4cf')
        rect(x + 11, y + 100, 106, 4, '#776c5f')
      } else {
        rect(x, y, w, h, '#3d5063')
        rect(x, y, w, 5, '#233648')
        rect(x, y + 4, w, 2, '#9da7ad')
        rect(x, y + 104, w, 2, '#132431')
      }
      const a = x + (glass ? 3 : 16),
        b = y + (glass ? 8 : 26),
        ww = w - (glass ? 5 : 19 * 2),
        hh = glass ? 94 : 65
      const t = rng1()
      const grad = g.createLinearGradient(a, b, a + ww * 0.18, b + hh)
      grad.addColorStop(0, t < 0.25 ? '#233444' : glass ? '#52697f' : '#35404e')
      grad.addColorStop(1, t > 0.65 ? '#8a9da7' : '#223342')
      g.fillStyle = grad
      g.fillRect(a, b, ww, hh)
      if (t > (style === 2 ? 0.65 : 0.61)) {
        const light = ['#ffce89', '#ffedcf', '#9bbadd', '#ffe1b2'][Math.floor(rng1() * 4)]
        e.fillStyle = light
        e.globalAlpha = 0.24 + rng1() * 0.7
        e.fillRect(a, b, ww, hh)
        e.globalAlpha = 1
        e.fillStyle = '#262436'
        e.fillRect(a + ww * 0.28, b + hh * 0.55, ww * 0.14, hh * 0.45)
        e.fillRect(a, b + hh * 0.78, ww * 0.53, hh * 0.22)
        e.fillStyle = '#fff3e0'
        e.fillRect(a + ww * 0.23, b + 6, ww * 0.56, 3)
      }
      const bars = glass ? 1 : 3
      for (let k = 1; k < bars; k++) {
        rect(a + (k * ww) / bars, b, 4, hh, '#444a50')
        e.fillStyle = '#181819'
        e.fillRect(a + (k * ww) / bars, b, 4, hh)
      }
      if (glass) {
        rect(x, y, 3, h, '#203344')
        rect(x + 3, y, 2, h, '#a0acb3')
        if (style === 2 && x % 256 === 0) rect(x, y, 7, h, '#ccd2d4')
      } else {
        rect(a, b + 16, ww, 3, '#44474a')
        if (t < 0.46) {
          rect(a + 48, b + 74, 39, 25, '#71655a')
          rect(a + 50, b + 72, 38, 24, '#d8d2c8')
          g.fillStyle = '#6a6b70'
          g.beginPath()
          g.arc(a + 74, b + 84, 10, 0, Math.PI * 2)
          g.fill()
          for (let j = 0; j < 6; j++) rect(a + 54, b + 75 + j * 3, 8, 1, '#95928d')
        }
      }
    }
  const m = new T.MeshStandardNodeMaterial({
    vertexColors: true,
    roughness: glass ? (glassProfile?.rough ?? 0.29) : 0.76,
    metalness: glass ? (glassProfile?.metal ?? 0.44) : 0.04,
  })
  m.colorNode = texture(map(g, true)).rgb
  m.emissiveNode = texture(map(e, true)).rgb.mul(
    night.mul(glass ? (glassProfile?.glow ?? 0.76) : 0.62).add(0.009),
  )
  return m
}
export const facades = [facade(0), facade(1), facade(2)]
export const shops = [
  '湘 江 里',
  '茶 研 社',
  '长沙米粉',
  '星城百货',
  '小炒黄牛肉',
  '书亦书店',
  '湘绣工坊',
  '老街糖油粑粑',
  '湘菜馆',
  '栖  木',
  '山间咖啡',
  '湘 颂',
  '本味粉馆',
  '甜 酒 铺',
  '时 光 里',
  '橘洲果茶',
  'IFS  长沙国金中心',
  '王 府 井',
  '平 和 堂',
  '春 天 百 货',
  '解 放 西 路',
  '黄 兴 中 路',
  '五 一 大 道',
  '坡 子 街',
  '长沙欢迎你',
  'IFS',
  '星城夜游',
  '湘江之畔',
  '芙 蓉',
  '橘 子 洲',
  '长沙地铁',
  'CHANGSHA',
]
const english = [
  'XIANG RIVER',
  'TEA LAB',
  'RICE NOODLES',
  'DEPARTMENT STORE',
  'HUNAN CUISINE',
  'BOOKS & MORE',
  'XIANG EMBROIDERY',
  'SINCE 1986',
  'HUNAN KITCHEN',
  'WOODLAND',
  'MOUNTAIN COFFEE',
  'SONG',
  'LOCAL FOOD',
  'SWEET RICE',
  'TIMELESS',
  'JUICE & TEA',
  'CHANGSHA IFS',
  'WANGFUJING',
  'HEIWADO',
  'SPRING',
  'JIEFANG WEST RD',
  'HUANGXING MIDDLE RD',
  'WUYI AVENUE',
  'POZI ST',
  'CHANGSHA',
  'INTERNATIONAL FINANCE SQUARE',
  'NIGHT WALK',
  'RIVERSIDE',
  'HIBISCUS',
  'ORANGE ISLAND',
  'CHANGSHA METRO',
  'H U N A N',
]
const signs = canvas(2048, 2048)
for (let i = 0; i < 32; i++) {
  const g = signs
  g.save()
  g.translate((i % 4) * 512, Math.floor(i / 4) * 256)
  const colors = ['#a6231d', '#145956', '#812e22', '#203a4b', '#c54728', '#22232f', '#464035', '#ae6230']
  const bg =
    i >= 20 && i < 24 ? '#15579b' : i >= 16 && i < 20 ? '#191a23' : i === 25 ? '#10151b' : colors[i % 8]
  g.fillStyle = bg
  g.fillRect(0, 0, 512, 256)
  if (i >= 24 && i !== 25) {
    const grad = g.createLinearGradient(0, 0, 470, 256)
    grad.addColorStop(0, ['#d03324', '#ff9531', '#4957ab', '#027582'][i % 4])
    grad.addColorStop(1, '#240f35')
    g.fillStyle = grad
    g.fillRect(0, 0, 512, 256)
    g.fillStyle = '#ffcca1'
    g.beginPath()
    g.arc(391, 88, 53, 0, 7)
    g.fill()
    for (let j = 0; j < 8; j++) {
      g.beginPath()
      g.moveTo(0, 255)
      for (let x = 0; x <= 512; x += 4)
        g.lineTo(x, 165 + 12 * j + 25 * Math.sin(x / 63 + j * 0.7) + 13 * Math.sin(x / 24 + j * 0.78))
      g.lineTo(512, 255)
      g.fillStyle = 'rgba(7,21,48,.33)'
      g.fill()
    }
  } else {
    g.strokeStyle = '#ffe2a688'
    g.lineWidth = 2
    g.strokeRect(9, 10, 494, 236)
  }
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillStyle = i % 4 === 0 ? '#ffdf9c' : '#fffbec'
  g.font = 'bold ' + (i === 25 ? 152 : i >= 20 && i < 24 ? 93 : 83) + 'px "Microsoft YaHei",sans-serif'
  g.fillText(shops[i], 256, 110, 454)
  g.font = '600 23px Arial'
  g.letterSpacing = '3px'
  g.fillText(english[i], 256, 201, 448)
  g.restore()
}
export const signMat = new T.MeshBasicNodeMaterial({ side: T.FrontSide })
signMat.colorNode = texture(map(signs), uv()).rgb.mul(night.mul(1.58).add(0.96))
