import * as T from 'three/webgpu'
import { canvas, map } from './atlas'
import { scene } from './render'
import { Instances } from './batch'
import type { jobs } from '../missions/jobs'

// Visual guides only. The timer uses the same 14 m crossing plane in jobs.update.
export function gateGuide() {
  const group = new T.Group(),
    parts = new Instances(),
    c = canvas(1024, 128)
  for (const x of [-7, 7]) {
    parts.add(x, 2.85, 0, 0.12, 5.7, 0.12, 0x5effee)
    for (let k = 0; k < 5; k++)
      parts.add(x + Math.sign(x) * 0.33, 1 + k * 0.89, 0, 0.61, 0.34, 0.1, 0xff4855, 0, Math.sign(x) * 0.4)
  }
  parts.add(0, 0.055, 0, 14, 0.014, 0.12, 0x5affff)
  parts.add(0, 5.66, 0, 14, 0.072, 0.08, 0xbffffa)
  const tex = map(c),
    banner = new T.Mesh(new T.PlaneGeometry(9.6, 1.2), new T.MeshBasicMaterial({ map: tex }))
  banner.position.y = 5.1
  banner.rotation.y = Math.PI
  group.add(parts.mesh(new T.MeshBasicMaterial(), new T.BoxGeometry(), false), banner)
  group.visible = false
  scene.add(group)
  let last = ''
  return (job: ReturnType<typeof jobs>) => {
    const j = job.current(),
      a = job.p.active
    group.visible = !!a && !!j?.gateAxes
    if (!a || !j?.gateAxes || last === j.id + a.i) return
    last = j.id + a.i
    const [x, z, label] = j.steps[a.i]
    group.position.set(x, 0, z)
    group.rotation.y = j.gateAxes[a.i] === 'west' ? -Math.PI / 2 : 0
    c.fillStyle = '#150f26'
    c.fillRect(0, 0, 1024, 128)
    c.fillStyle = '#65ffef'
    c.fillRect(0, 0, 224, 128)
    c.fillStyle = '#0f1023'
    c.textAlign = 'center'
    c.font = 'bold 68px Arial'
    c.fillText(a.i + 1 + ' / ' + j.steps.length, 112, 88)
    c.fillStyle = '#fff2cc'
    c.font = 'bold 68px sans-serif'
    c.fillText(label, 624, 89, 750)
    tex.needsUpdate = true
  }
}
