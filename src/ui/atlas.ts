import { clamp, dist, stops, type Pt } from '../geo/geo'
// In-game metres. The globe is a locator centred on the project's origin, not a playable world map.
export function atlas() {
  const canvas = document.getElementById('full') as HTMLCanvasElement
  const frame = document.createElement('div')
  frame.id = 'atlas'
  canvas.replaceWith(frame)
  frame.append(canvas)
  frame.insertAdjacentHTML(
    'beforeend',
    '<div id="mapZoom"><button data-zoom="1.4">＋</button><button data-zoom="0.714">−</button><button id="centreMap">定位</button></div><div id="mapLevels">' +
      ['Earth', 'World', 'Local']
        .map((n, i) => '<button data-tab data-level="' + i + '">' + n + '</button>')
        .join('') +
      '</div><div id="mapCaption"></div>',
  )
  const touches = new Map<number, Pt>()
  let scale = 1.33,
    x = 0,
    z = 0,
    player: Pt = [0, 0],
    pending = true,
    selected = -1,
    prev = '',
    start: Pt | undefined
  const level = () => (scale < 0.23 ? 0 : scale < 0.79 ? 1 : 2)
  function centre() {
    x = player[0]
    z = player[1]
  }
  function update() {
    const l = level()
    const name = ['地球定位 · 仅长沙已加载', '长沙 · 城市路网 / 边界外未建设', '长沙 · 当前街区'][l]
    const caption = name + '　' + (l === 0 ? '' : Math.round(canvas.width / scale) + ' m')
    if (caption === prev) return
    frame.dataset.level = String(l)
    document.getElementById('mapCaption')!.textContent = caption
    prev = caption
    for (const tab of frame.querySelectorAll<HTMLElement>('[data-level]')) {
      if (Number(tab.dataset.level) === l) tab.setAttribute('aria-current', 'page')
      else tab.removeAttribute('aria-current')
    }
  }
  function pan(dx: number, dz: number, zoom: number) {
    const before = level()
    scale = clamp(scale * zoom, 0.13, 4.8)
    if (before === 0 && level() > 0) centre()
    x = clamp(x + dx / scale, -1050, 1050)
    z = clamp(z + dz / scale, -1050, 1050)
    update()
  }
  frame.onclick = (e) => {
    const b = (e.target as HTMLElement).closest('button')
    if (!b) return
    if (b.dataset.zoom) pan(0, 0, +b.dataset.zoom)
    if (b.id === 'centreMap') {
      scale = 1.33
      centre()
    }
    if (b.dataset.level) {
      scale = [0.16, 0.235, 1.33][+b.dataset.level]
      if (level() === 1) {
        x = -90
        z = -50
      } else centre()
    }
    update()
  }
  function local(e: PointerEvent): Pt {
    const r = canvas.getBoundingClientRect()
    return [((e.clientX - r.left) * canvas.width) / r.width, ((e.clientY - r.top) * canvas.height) / r.height]
  }
  canvas.onpointerdown = (e) => {
    if (touches.size === 2) return
    const p = local(e)
    start = touches.size ? undefined : p
    touches.set(e.pointerId, p)
    canvas.setPointerCapture(e.pointerId)
  }
  canvas.onpointermove = (e) => {
    const a = touches.get(e.pointerId)
    if (!a) return
    const b = local(e),
      other = Array.from(touches.entries()).find(([id]) => id !== e.pointerId)?.[1]
    if (start && dist(start, b) > 9) start = undefined
    touches.set(e.pointerId, b)
    if (other) pan((a[0] - b[0]) / 2, (a[1] - b[1]) / 2, dist(b, other) / Math.max(1, dist(a, other)))
    else pan(a[0] - b[0], a[1] - b[1], 1)
  }
  function clear(e: PointerEvent) {
    touches.delete(e.pointerId)
    start = undefined
  }
  canvas.onpointercancel = canvas.onlostpointercapture = clear
  canvas.onpointerup = (e) => {
    if (start && level()) {
      const [u, v] = local(e)
      let best = 44
      for (const [i, a] of stops.entries()) {
        const distance = Math.hypot(
          u - canvas.width / 2 - (a.p[0] - x) * scale,
          v - canvas.height / 2 - (a.p[1] - z) * scale,
        )
        if (distance < best) {
          selected = i
          best = distance
        }
      }
      if (best < 44) document.querySelector<HTMLElement>('#places [data-k="go' + selected + '"]')?.focus()
    }
    clear(e)
  }
  canvas.onwheel = (e) => {
    e.preventDefault()
    pan(0, 0, Math.exp(-e.deltaY * 0.002))
  }
  window.addEventListener('atlas-input', (e) => {
    const [dx, dz, q] = (e as CustomEvent).detail
    if (dx || dz || q) pan(dx, dz, Math.exp(q))
  })
  document.getElementById('places')!.addEventListener('focusin', (e) => {
    const k = (e.target as HTMLElement).dataset.k
    if (!k?.startsWith('go')) return
    selected = +k.slice(2)
    ;[x, z] = stops[selected].p
    scale = Math.max(0.85, scale)
    update()
  })
  function globe(c: CanvasRenderingContext2D) {
    c.save()
    c.translate(420, 243)
    const bg = c.createRadialGradient(-70, -95, 25, 0, 0, 181)
    bg.addColorStop(0, '#246582')
    bg.addColorStop(1, '#102639')
    c.fillStyle = bg
    c.beginPath()
    c.arc(0, 0, 180, 0, Math.PI * 2)
    c.fill()
    c.strokeStyle = '#94d3db70'
    c.lineWidth = 1.6
    for (let i = -3; i < 4; i++) {
      c.beginPath()
      c.ellipse(0, 0, Math.abs(180 * Math.sin(i * 0.4)) + 0.001, 180, 0, 0, Math.PI * 2)
      c.stroke()
      const row = i * 42,
        half = Math.sqrt(180 ** 2 - row ** 2)
      c.beginPath()
      c.moveTo(-half, row)
      c.lineTo(half, row)
      c.stroke()
    }
    c.fillStyle = '#fadb90'
    c.beginPath()
    c.arc(0, -85, 8, 0, 7)
    c.fill()
    c.font = 'bold 22px sans-serif'
    c.fillText('长沙　28°11′ N　112°58′ E', 16, -86)
    c.fillStyle = '#ccdcde'
    c.font = '17px sans-serif'
    c.fillText('定位示意　/　其他区域未建设', -110, 66)
    c.restore()
  }
  return {
    reset() {
      pending = true
      touches.clear()
      start = undefined
    },
    view(p: Pt) {
      player = p
      if (pending) {
        pending = false
        centre()
        update()
      }
      return { x, z, scale, earth: level() === 0, selected }
    },
    globe,
  }
}
