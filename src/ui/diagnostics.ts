import * as T from 'three/webgpu'
import { scene, opt, quality } from '../render/render'
import { center, dist, type City, type Pt, type Segment } from '../geo/geo'
import type { Simulation } from '../physics/physics'
export function diagnostics(sim: Simulation, city: City, lines: Segment[]) {
  const wrap = document.createElement('div')
  wrap.innerHTML =
    '<canvas id="curve" width="360" height="56"></canvas><div id="layers"><label><input id="colliders" type="checkbox">碰撞体</label> <label><input id="network" type="checkbox">路网</label> <label><input id="source" type="checkbox">溯源</label></div><p id="origin"></p><div id="fx"></div>'
  document.getElementById('metrics')!.after(wrap)
  const checked = (id: string) => (document.getElementById(id) as HTMLInputElement).checked
  const graph = wrap.querySelector('canvas')!.getContext('2d')!
  const positions = city.buildings.map((b) => center(b.p))
  for (const [key, name] of [
    ['shadow', '阴影'],
    ['ao', 'AO'],
    ['bloom', '辉光'],
    ['reflection', '反射'],
  ] as const) {
    const label = document.createElement('label'),
      box = document.createElement('input')
    let previous = opt[key] || 0.5
    box.type = 'checkbox'
    box.id = 'fx-' + key
    box.checked = opt[key] > 0
    label.append(box, name)
    document.getElementById('fx')!.append(label)
    const slider = document.getElementById('s-' + key) as HTMLInputElement
    box.onchange = () => {
      if (opt[key] > 0) previous = opt[key]
      opt[key] = box.checked ? previous : 0
      slider.value = String(opt[key])
      quality()
    }
    slider.addEventListener('input', () => {
      box.checked = opt[key] > 0
    })
  }
  function overlay(color: number) {
    const m = new T.LineSegments(
      new T.BufferGeometry(),
      new T.LineBasicMaterial({ color, transparent: true, opacity: 0.77, depthTest: false, depthWrite: false }),
    )
    m.renderOrder = 8
    m.frustumCulled = false
    m.visible = false
    scene.add(m)
    return m
  }
  const collision = overlay(0x72ffbb),
    network = overlay(0xffae53)
  network.geometry.setFromPoints(lines.flatMap((s) => [s.a, s.b].map(([x, z]) => new T.Vector3(x, 0.18, z))))
  const positions3 = new T.BufferAttribute(new Float32Array(120000 * 3), 3).setUsage(T.DynamicDrawUsage)
  let last = 0
  return (now: number, p: Pt, samples: number[]) => {
    collision.visible = checked('colliders')
    network.visible = checked('network')
    if (now - last < 100) return
    last = now
    if (collision.visible) {
      const verts = sim.world.debugRender().vertices
      if (!collision.geometry.getAttribute('position')) collision.geometry.setAttribute('position', positions3)
      let k = 0
      for (let i = 0; i < verts.length && k + 6 <= positions3.array.length; i += 6) {
        if (Math.abs(verts[i] - p[0]) > 85 || Math.abs(verts[i + 2] - p[1]) > 85) continue
        for (let j = i; j < i + 6; j++) positions3.array[k++] = verts[j]
      }
      collision.geometry.setDrawRange(0, k / 3)
      positions3.needsUpdate = true
    }
    if (document.getElementById('panel')!.hidden) return
    graph.fillStyle = '#04131f'
    graph.fillRect(0, 0, 360, 56)
    for (const [i, key] of (['ms', 'fps'] as const).entries()) {
      graph.beginPath()
      graph.strokeStyle = i ? '#7effd3' : '#ffb37d'
      samples.forEach((v, j) => graph.lineTo(j * 4, 55 - Math.min(53, key === 'ms' ? v : 500 / v)))
      graph.stroke()
      graph.fillStyle = graph.strokeStyle
      graph.fillText(i ? 'FPS × 0.5' : 'ms', i ? 270 : 332, 11)
    }
    const el = document.getElementById('origin')!
    el.textContent = ''
    if (checked('source')) {
      const near = positions.reduce((best, q, i) => (dist(p, q) < dist(p, positions[best]) ? i : best), 0),
        b = city.buildings[near]
      el.textContent =
        '最近建筑中心 · ' +
        (b.n || b.k) +
        ' #' +
        b.id +
        '　' +
        b.h +
        'm · ' +
        (b.levels || '未知') +
        ' 层　' +
        b.source +
        ' · ' +
        b.confidence +
        '　外观 ' +
        (b.model ? '贡献模型' : '估算') +
        '　© OpenStreetMap'
    }
  }
}
