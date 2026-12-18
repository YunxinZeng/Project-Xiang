import * as T from 'three/webgpu'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { desktop, managed } from '../packs/runtime'
import { loadRig, readyRig, tailored } from './atelier'
import { scene, camera, opt, mobile } from '../render/render'
import { settings, platform, pc } from '../platform/runtime'
import type { Pt } from '../geo/geo'
import type { Simulation } from '../physics/physics'
const loader = new GLTFLoader()
const sources = await Promise.all(
  ['male', 'female'].map(
    async (name) => (await loader.loadAsync(import.meta.env.BASE_URL + 'people/' + name + '.glb')).scene,
  ),
)
export const designs =
  await platform.content<{ id: string; name: string; collection: string; gender: string; color: string }[]>(
    'content/avatars.json',
  )
if (!designs[settings.avatar]) settings.avatar = 0
export const dress = (index: number) => loadRig(index, designs[index].id)
const requested = new Set<number>()
const residents = pc && !mobile ? [0, 1, 4, 7, 2, 5, 8, 3, 9, 6] : [0, 1, 4, 7]
function requestLocal(i: number) {
  if (requested.has(i)) return
  requested.add(i)
  return loadRig(30 + i, designs[residents[i]].id).catch((e) => console.warn('街区人物回退', e))
}
const prefetch =
  desktop &&
  managed &&
  !mobile &&
  opt.crowd > 0 &&
  !(location.hostname === '127.0.0.1' && new URLSearchParams(location.search).get('residentWarmup') === '0')
await Promise.all([dress(settings.avatar), ...(prefetch ? residents.map((_, i) => requestLocal(i)) : [])])
let loadedAvatar = settings.avatar
const palette = [0xc66033, 0x397578, 0x523f6c, 0xe9ddcc, 0x223949, 0x7e364c, 0x46709c, 0xb89151]
const cloth = new Map<number, T.BufferGeometry>()
export function resident(id: number) {
  if (id >= 10) return tailored(id)
  const root = clone(sources[id % 2])
  const mesh = root.getObjectByName('Resident') as T.SkinnedMesh
  if (!cloth.has(id)) {
    // Share immutable rest-pose, joint and weight buffers across the wardrobe.
    const src = mesh.geometry
    const geo = new T.BufferGeometry()
    geo.setIndex(src.index)
    for (const [name, attr] of Object.entries(src.attributes)) {
      if (name !== '_cloth') geo.setAttribute(name, name === 'color' ? attr.clone() : attr)
    }
    const c = geo.getAttribute('color'),
      clothWeights = src.getAttribute('_cloth'),
      tint = new T.Color(palette[id % palette.length])
    for (let i = 0; i < c.count; i++) {
      const clothShade = clothWeights?.getX(i) ?? 0
      if (clothShade > 0) {
        c.setXYZ(i, tint.r * clothShade, tint.g * clothShade, tint.b * clothShade)
      }
    }
    cloth.set(id, geo)
  }
  mesh.geometry = cloth.get(id)!
  // Conservative local bound encloses all running and reaching poses, including outstretched hands.
  mesh.boundingSphere = new T.Sphere(new T.Vector3(0, 0.9, 0), 1.52)
  mesh.frustumCulled = true
  for (const bone of mesh.skeleton.bones) {
    const finger = /^finger([2-5])-([1-3])_([LR])$/.exec(bone.name)
    if (finger) {
      const bend = [0, 0.16, 0.38, 0.18][Number(finger[2])] * (0.8 + 0.07 * Number(finger[1]))
      bone.rotation.z = (finger[3] === 'L' ? -1 : 1) * bend
    }
    if (!/^(root|spine03|head|locks|upperarm01_|lowerarm01_|upperleg01_|lowerleg01_|foot_)/.test(bone.name)) {
      bone.updateMatrix()
      bone.matrixAutoUpdate = false
    }
  }
  mesh.castShadow = true
  mesh.receiveShadow = true
  const b = Object.fromEntries(mesh.skeleton.bones.map((n) => [n.name, n]))
  function pose(
    t: number,
    speed: number,
    duck = false,
    air = false,
    rest = false,
    bend = Number(duck),
    time = t,
  ) {
    const run = Math.max(0, Math.min(1, (speed - 2.4) / 3)),
      stride = Math.min(speed * 0.62, 1)
    const idle = 0,
      shift = 0
    const bounce = Math.abs(Math.sin(t)) * 0.034 * stride
    b.root.position.y =
      0.0 + (id % 2 === 0 ? 0.927 : 0.88) - bounce - bend * 0.32 + Math.sin(time * 2.9) * 0.004 * (1 - stride)
    b.spine03.rotation.set(
      bend * 0.28 + 0.04 + run * 0.18,
      Math.sin(t) * 0.135 * stride + shift * 0.088,
      shift * 0.038,
    )
    b.head.rotation.set(
      rest ? 0.32 : -0.065,
      Math.sin(time * 1.17) * 0.074 + Math.sin(t * 0.45) * 0.05 - shift * 0.122,
      shift * 0.045,
    )
    for (const [side, s] of [
      ['L', 1],
      ['R', -1],
    ] as const) {
      const a = (n: string) => b[n + '_' + side]
      const step = Math.sin(t) * stride * s,
        knee = Math.max(0, -Math.cos(t) * s) * stride
      a('upperarm01').rotation.set(
        -0.15 + step * (0.42 + run * 0.27) + run * 0.15 + shift * 0.065,
        s * 0.22,
        -s * (0.62 + step * 0.025 - idle * 0.068),
      )
      a('lowerarm01').rotation.set(
        0.45 - run * 0.91 - idle * (0.1 + s * shift * 0.12) - (rest ? (s === 1 ? 1.65 : 0) : 0),
        s * 0.17,
        0,
      )
      a('upperleg01').rotation.set(
        -step * (0.48 + run * 0.28) - (air ? 0.6 : 0.09 + 0.88 * bend),
        0,
        -s * 0.085,
      )
      a('lowerleg01').rotation.x = (air ? 0.98 : 0.14 + 1.72 * bend) + knee * (0.57 + 0.6 * run)
      a('foot').rotation.x = -0.8 * bend - knee * 0.23
    }
  }
  return { root, pose, mesh, id, ride: undefined, gesture: undefined }
}
// Distant pedestrians use shared, CPU-baked poses. Vertex clustering preserves the authored silhouette.
function distant(id: number, phase: number) {
  const r = resident(id)
  r.pose(phase, 1.5)
  r.root.updateMatrixWorld(true)
  const src = r.mesh.geometry,
    verts: number[] = [],
    colors: number[] = [],
    faces: number[] = [],
    pos = new T.Vector3()
  const mapped: number[] = [],
    clusters = new Map<string, number>()
  const color = src.getAttribute('color')
  for (let j = 0; j < src.attributes.position.count; j++) {
    r.mesh.getVertexPosition(j, pos)
    const key = [pos.x, pos.y, pos.z].map((n) => Math.round(n * 20)).join()
    if (!clusters.has(key)) {
      clusters.set(key, verts.length / 3)
      verts.push(...pos.toArray())
      colors.push(color.getX(j), color.getY(j), color.getZ(j))
    }
    mapped.push(clusters.get(key)!)
  }
  const a = src.index!.array
  for (let j = 0; j < a.length; j += 3) {
    const x = mapped[a[j]],
      y = mapped[a[j + 1]],
      z = mapped[a[j + 2]]
    if (x !== y && y !== z && z !== x) faces.push(x, y, z)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setIndex(faces)
  g.computeVertexNormals()
  const m = new T.InstancedMesh(g, new T.MeshStandardMaterial({ vertexColors: true }), 120)
  m.frustumCulled = false
  m.count = 0
  scene.add(m)
  return m
}
export function crowd(sim: Simulation) {
  const far = Array.from({ length: 8 }, (_, i) => distant(i % 2, Math.floor(i / 2) * Math.PI * 0.5))
  const pool: ReturnType<typeof resident>[] = []
  const transform = new T.Object3D()
  let step = 0,
    last = 0,
    lastX = Infinity,
    lastZ = Infinity,
    facing = 0,
    motion = 0,
    duck = 0
  const playerRigs = new Map<number, ReturnType<typeof resident>>()
  // Build the skinned pipelines once under the loading screen, in the real main,
  // shadow and mirror passes. Reuse the very same instances for the first pedestrians.
  let prepare = prefetch
  const warmed: T.Mesh[] = []
  function prepareResidents() {
    prepare = false
    for (let i = 0; i < residents.length; i++) {
      const id = 30 + i
      if (!readyRig(id) || pool.some((r) => r.id === id)) continue
      const a = resident(id)
      pool.push(a)
      a.root.position.set(0, -Math.max(camera.far * 4, 2000), 0)
      a.root.traverse((o) => {
        if (o instanceof T.Mesh && o.frustumCulled) {
          warmed.push(o)
          o.frustumCulled = false
        }
      })
      scene.add(a.root)
    }
  }
  let nearby = 0,
    interaction = -1,
    handset = false,
    portrait = false
  const chosen = new Set<number>()
  const direction = new T.Vector3()
  function begin(holding: boolean, selfie: boolean, walkers: { live: boolean; p: Pt }[]) {
    if (pc && !mobile) {
      camera.getWorldDirection(direction)
      const priorities: { i: number; score: number }[] = []
      for (const [i, w] of walkers.entries()) {
        if (!w.live) continue
        const dx = w.p[0] - camera.position.x,
          dz = w.p[1] - camera.position.z,
          d = Math.hypot(dx, dz)
        if (d > 23) continue
        priorities.push({
          i,
          score: d + (dx * direction.x + dz * direction.z < 0 ? 12 : 0) - (chosen.has(i) ? 2 : 0),
        })
      }
      chosen.clear()
      for (const p of priorities.sort((a, b) => a.score - b.score).slice(0, 8)) chosen.add(p.i)
    }
    for (const mesh of warmed) mesh.frustumCulled = true
    warmed.length = 0
    handset = holding
    portrait = selfie
    nearby = 0
    for (const a of pool) a.root.visible = false
    for (const m of far) m.count = 0
  }
  function draw(
    i: number,
    [x, z]: Pt,
    yaw: number,
    t: number,
    speed: number,
    h: number,
    y: number,
    rest = false,
    seat = 0,
  ) {
    const self = i < 0
    if (self && loadedAvatar !== settings.avatar) {
      const next = settings.avatar
      if (readyRig(next)) loadedAvatar = next
      else if (designs[next] && !requested.has(next + 10)) {
        requested.add(next + 10)
        void dress(next)
          .catch(() => {
            if (settings.avatar === next) settings.avatar = loadedAvatar
          })
          .finally(() => requested.delete(next + 10))
      }
    }
    let variant = self ? 10 + loadedAvatar + Number(settings.jacket) * 10 : i % 8
    const dist = Math.hypot(x - camera.position.x, z - camera.position.z)
    if (!self && dist > opt.detail) {
      const m = far[(i % 2) + 2 * (Math.floor((t * 2) / Math.PI) % 4)]
      transform.position.set(x, y, z)
      transform.rotation.set(0, Math.PI - yaw, 0)
      transform.scale.setScalar(h)
      transform.updateMatrix()
      m.setMatrixAt(m.count++, transform.matrix)
      return
    }
    if (!self && (pc && !mobile ? chosen.has(i) : dist < (mobile ? 5.5 : 10) && nearby < (mobile ? 2 : 5))) {
      const slot = i % residents.length
      requestLocal(slot)
      if (readyRig(30 + slot)) {
        variant = 30 + slot
        nearby++
      }
    }
    let a = self
      ? playerRigs.get(variant)
      : pool.find((r) => !r.root.visible && r.id === variant && playerRigs.get(variant) !== r)
    if (!a) {
      a = resident(variant)
      if (self) playerRigs.set(variant, a)
      pool.push(a)
    }
    if (!a.root.parent) scene.add(a.root)
    if (self) {
      // Integrate visible foot travel, not input demand. Never cycle the legs into a wall.
      const dt = Math.min(0.1, Math.max(0, t - last))
      const travel = Math.hypot(x - lastX, z - lastZ)
      if (travel > 1.2 || t - last > 0.25) {
        facing = yaw
        motion = 0
        step = 0
        duck = 0
      } else if (dt) {
        const meters = sim.state.airborne ? 0 : Math.min(travel, dt * 8)
        const blend = 1 - Math.exp(-dt * 16)
        motion += (meters / dt - motion) * blend
        step = sim.state.stride.phase
        const turn = yaw - facing
        facing += Math.atan2(Math.sin(turn), Math.cos(turn)) * blend
        duck += (Number(sim.state.crouch) - duck) * blend
      }
      last = t
      lastX = x
      lastZ = z
      const delta = yaw - facing
      const turn = T.MathUtils.clamp(Math.atan2(Math.sin(delta), Math.cos(delta)), -1, 1)
      const reach = Math.max(0, 1 - Math.abs(t - interaction - 0.31) / 0.31)
      a.gesture?.(turn, handset && !seat, reach, seat)
      if (!sim.state.bike && !seat && !portrait) yaw = facing
      speed = portrait || handset ? 0 : motion
      t = step
    }
    a.root.visible = true
    a.root.position.set(x, y, z)
    a.root.rotation.y = Math.PI - yaw
    a.root.scale.setScalar(h)
    if (self && sim.state.bike) {
      a.root.rotation.y = Math.PI - yaw
      a.ride?.()
      return
    }
    a.pose(
      t,
      speed,
      self && sim.state.crouch,
      self && sim.state.airborne,
      rest,
      self ? Math.max(duck, seat * 0.91) : 0,
      self ? (portrait || handset ? performance.now() * 0.001 : last) : t,
    )
  }
  return {
    begin,
    enhanced: () => nearby,
    interact(t: number) {
      interaction = t
    },
    draw,
    end() {
      for (const r of pool) if (!r.root.visible && r.root.parent) r.root.removeFromParent()
      for (const m of far) {
        m.visible = m.count > 0
        if (m.visible) m.instanceMatrix.needsUpdate = true
      }
      const count = pool.reduce((n, r) => n + Number(r.root.visible), 0)
      if (prepare) prepareResidents()
      return count
    },
  }
}
