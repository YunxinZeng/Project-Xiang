import * as T from 'three/webgpu'
import { scene } from './render'
import { map, canvas } from './atlas'
import { bay } from '../missions/parking'
import type { session } from '../missions/session'
export function parkingGuide() {
  const g = canvas(256, 512)
  g.strokeStyle = 'white'
  g.fillStyle = 'white'
  g.lineWidth = 8
  g.strokeRect(4, 4, 248, 504)
  for (const x of [8, 216]) for (const y of [65, 254, 443]) g.fillRect(x, y, 32, 5)
  g.beginPath()
  g.moveTo(128, 27)
  g.lineTo(177, 80)
  g.lineTo(143, 80)
  g.lineTo(143, 133)
  g.lineTo(113, 133)
  g.lineTo(113, 80)
  g.lineTo(79, 80)
  g.closePath()
  g.fill()
  g.font = '800 98px Arial'
  g.textAlign = 'center'
  g.fillText('P', 128, 300)
  const mat = new T.MeshBasicMaterial({ map: map(g), transparent: true, depthWrite: false })
  const mesh = new T.Mesh(new T.PlaneGeometry(bay.width, bay.length).rotateX(-Math.PI / 2), mat)
  scene.add(mesh)
  mesh.visible = false
  return (spot: ReturnType<Awaited<ReturnType<typeof session>>['parking']>) => {
    mesh.visible = !!spot
    if (!spot) return
    mesh.rotation.y = -spot.yaw
    mesh.position.set(spot.to[0], 0.072, spot.to[1])
    mat.color.setHex(spot.m.valid ? 0x48ff95 : spot.m.inside ? 0xffbd51 : 0x67f2ff)
  }
}
