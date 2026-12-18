import { live, liveFrames } from '../render/live'
import { pass } from 'three/tsl'
import { previewLight } from '../traffic/atelier'
import * as T from 'three/webgpu'
import { renderer, scene } from '../render/render'
import { settings } from '../platform/runtime'
import { resident, dress, designs } from '../traffic/people'
import { customize } from './personal'
import type { shell } from './shell'
import type { session } from '../missions/session'
import type { sportsCar } from '../vehicles/car'
import type { Simulation } from '../physics/physics'
import './studio.css'

export function studio(
  menu: ReturnType<typeof shell>,
  game: Awaited<ReturnType<typeof session>>,
  sim: Simulation,
  drive: () => void,
  car: ReturnType<typeof sportsCar>,
  toast: (t: string) => void,
) {
  const world = new T.Scene(),
    camera = new T.PerspectiveCamera(34, 1, 0.02, 60)
  const rim = new T.DirectionalLight(0x88deff, 3),
    key = new T.DirectionalLight(0xffeedc, 2.45)
  rim.position.set(1, 3, -4)
  key.position.set(-2, 3, 4)
  world.add(rim, key, new T.HemisphereLight(0xddeeff, 0xb3bbcc, 1.36))
  world.background = new T.Color(0x162c3c)
  // Broad light cards reflected in paint and glass. No network HDR source or second graphics context.
  const sheet = document.createElement('canvas')
  sheet.width = 1024
  sheet.height = 512
  const lights = sheet.getContext('2d')!
  const gradient = lights.createLinearGradient(0, 0, 0, 512)
  for (const [offset, color] of [
    [0, '#516880'],
    [0.44, '#212936'],
    [0.52, '#697484'],
    [0.65, '#1e2432'],
    [1, '#131724'],
  ] as const)
    gradient.addColorStop(offset, color)
  lights.fillStyle = gradient
  lights.fillRect(0, 0, 1024, 512)
  for (let i = 0; i < 4; i++) {
    lights.fillStyle = i % 2 ? '#cce8ff' : '#fff3e5'
    lights.fillRect(32 + 256 * i, 130 - (i % 2) * 50, 184, 32)
    lights.fillRect(32 + 256 * i, 172 - (i % 2) * 50, 184, 5)
    lights.fillRect(206 + 256 * i, 193, 11, 47)
  }
  const room = new T.CanvasTexture(sheet)
  room.mapping = T.EquirectangularReflectionMapping
  room.colorSpace = T.SRGBColorSpace
  world.environment = room
  world.environmentIntensity = 1.9
  const disk = new T.Mesh(
    new T.CylinderGeometry(1, 1, 0.06, 96),
    new T.MeshStandardMaterial({ color: 0x284051, roughness: 0.65 }),
  )
  const ring = new T.Mesh(new T.RingGeometry(0.962, 0.969, 128), new T.MeshBasicMaterial({ color: 0x7bd5ce }))
  ring.rotation.x = -Math.PI / 2
  disk.position.y = -0.037
  ring.position.y = -0.006
  world.add(disk, ring)
  // The game canvas is hidden in the native window. Present the actual studio camera
  // through the same GPU surface, without the city BVH or facial stylisation.
  const preview = live
    ? (() => {
        const layer = pass(world, camera)
        const surface = new T.RenderPipeline(renderer)
        surface.outputNode = layer.getTextureNode('output')
        surface.outputColorTransform = false
        const present = liveFrames(renderer, camera, layer, key, true)!
        return () => present(() => surface.render())
      })()
    : () => renderer.render(world, camera)
  const cache = new Map<number, ReturnType<typeof resident>>()
  let rig: ReturnType<typeof resident> | undefined
  let type = '',
    choice = 0,
    angle = 0,
    close = false,
    version = 0
  function leave() {
    previewLight(false)
    version++
    if (rig) world.remove(rig.root)
    rig = undefined
    if (type === 'garage') {
      scene.add(car.root)
      car.style(game.cars[sim.state.model])
    }
    delete document.body.dataset.studio
    type = ''
  }
  window.addEventListener('studio-leave', leave)
  const btn = (a: string, t: string, on = false) =>
    '<button data-look="' + a + '" aria-pressed="' + on + '">' + t + '</button>'
  function open(k: string, i = k === 'creator' ? settings.avatar : Math.max(3, sim.state.model)) {
    if (type !== k) close = false
    const hero = k === 'creator'
    if (!hero && !game.cars[i]?.profile) i = 3
    const selected = hero ? designs[i] : game.cars[i]
    const list = hero
      ? designs
          .map((d, n) => (n % 2 === i % 2 ? btn('pick' + n, d.name + ' · ' + d.collection, i === n) : ''))
          .join('')
      : game.cars.map((c, n) => (c.profile ? btn('pick' + n, c.name, i === n) : '')).join('')
    menu.content(
      hero ? '选择形象' : '跑车展厅',
      '<p class="caption">' +
        (hero
          ? '形象 ' + String(i + 1).padStart(2, '0') + '　 /　 ' + designs[i].gender
          : '运动系列　 /　 ' + (i - 2) + '　 ·　 ' + Math.round(game.cars[i].top * 3.6) + ' km/h') +
        '</p>' +
        (hero
          ? '<div class="choices">' +
            btn('pick0', '男', i % 2 === 0) +
            btn('pick1', '女', i % 2 === 1) +
            '</div>'
          : '') +
        '<div class="choices models">' +
        list +
        '</div>' +
        '<div class="choices rotate">' +
        btn('turnL', '↶ 旋转') +
        btn('zoom', '切换远近') +
        btn('turnR', '旋转 ↷') +
        '</div>' +
        btn('apply', (hero ? '选定' : '驾驶') + '　' + selected.name + '　↗', true) +
        (hero
          ? '<div class="choices">' + btn('photo', '自定义头像') + btn('clear', '恢复头像') + '</div>'
          : ''),
    )
    document.body.dataset.studio = k
    type = k
    choice = i
    angle = hero ? -0.17 : Math.PI - 0.82
    const seq = ++version
    if (hero) {
      const apply = menu.main.querySelector<HTMLButtonElement>('[data-look="apply"]')!
      apply.disabled = true
      dress(i)
        .then(() => {
          if (version !== seq) return
          if (!cache.has(i)) cache.set(i, resident(10 + i))
          rig = cache.get(i)!
          world.add(rig.root)
          apply.disabled = false
        })
        .catch(() => {
          if (version === seq) apply.textContent = '模型未载入，请重选'
        })
    } else {
      car.style(game.cars[i])
      world.add(car.root)
    }
  }
  menu.main.addEventListener('click', (e) => {
    const k = (e.target as Element).closest('button')?.dataset.look
    if (!k || !type) return
    if (k.startsWith('pick')) {
      open(type, +k.slice(4))
      menu.main.querySelector<HTMLButtonElement>('[data-look="' + k + '"]')?.focus()
      return
    }
    if (k === 'zoom') close = !close
    if (k === 'turnL' || k === 'turnR') angle += ((k === 'turnL' ? 1 : -1) * Math.PI) / 4
    if (k === 'photo' || k === 'clear') customize('portrait', k === 'clear', toast)
    if (k === 'apply') {
      if (type === 'creator') {
        settings.avatar = choice
        settings.jacket = 0
        menu.persist()
      } else {
        if (game.job.current() || Math.abs(sim.state.speed) > 0.8 || sim.state.bike) {
          menu.content('暂不能换车', '<p>请先停稳车辆、归还共享电动车并完成任务。</p>')
          return
        }
        game.change(choice)
        game.parked()
        drive()
      }
      menu.resume()
    }
  })
  return {
    open,
    render() {
      if (!type) return false
      const hero = type === 'creator',
        aspect = innerWidth / innerHeight
      const a = hero ? 1.14 : 3.35
      disk.scale.set(a, 1, a)
      ring.scale.setScalar(a)
      world.environmentIntensity = hero ? 0.46 : 1.9
      if (rig) {
        rig.root.rotation.y = angle
        rig.pose(0, 0, false, false, false, 0, performance.now() * 0.001)
      }
      if (!hero) {
        car.root.visible = true
        car.root.position.set(0, 0, 0)
        car.root.rotation.set(0, angle, 0)
      }
      const dy = hero ? (close ? (choice % 2 ? 1.512 : 1.58) : 0.89) : 0.74
      const d =
        (hero ? (close ? 0.886 : 3.52) : close ? 6.55 : 7.95) * Math.max(1, (hero ? 0.97 : 1.8) / aspect)
      camera.position.set(0, dy + (hero ? 0.046 : 1.85), d)
      camera.lookAt(0, dy, 0)
      camera.aspect = aspect
      const shift = Math.min(0.28, ((menu.main.getBoundingClientRect().right + 20) / innerWidth) * 0.5)
      camera.setViewOffset(innerWidth, innerHeight, -innerWidth * shift, 0, innerWidth, innerHeight)
      renderer.info.reset()
      previewLight(hero)
      try {
        preview()
      } finally {
        previewLight(false)
      }
      return true
    },
  }
}
