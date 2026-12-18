import { managed, registry, payload } from '../packs/runtime'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import * as T from 'three/webgpu'
import { attribute, texture, uv, vec2, normalView, normalize, positionView, vec3, uniform } from 'three/tsl'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { night, wet, renderer, mobile } from '../render/render'
import { platform, pc } from '../platform/runtime'

const base = import.meta.env.BASE_URL + 'people/'
const ktx = new KTX2Loader()
  .setTranscoderPath(import.meta.env.BASE_URL + 'basis/')
  .detectSupport(renderer)
  .setWorkerLimit(2)
const gltf = new GLTFLoader().setKTX2Loader(ktx)
const tables = new Map<string, T.Texture>()
const lightBox = uniform(0)
export function previewLight(on: boolean) {
  lightBox.value = Number(on)
}
const compact =
  platform.native || mobile || new URLSearchParams(location.search).get('characterLOD') === 'mobile'
const roster = new Map<number, T.Group>()
const pending = new Map<number, Promise<void>>()
export function readyRig(index: number) {
  return roster.has(index)
}
function shared(slot: string, tex: T.Texture) {
  const old = tables.get(slot)
  if (!old) {
    tables.set(slot, tex)
    return tex
  }
  if (old !== tex) tex.dispose()
  return old
}
function shade(source: T.MeshStandardMaterial, layer: string, low: boolean, scope: string) {
  const mat = new T.MeshStandardNodeMaterial({
    side: T.DoubleSide,
    roughness: source.roughness,
    metalness: source.metalness,
  })
  const map = shared(scope + (low ? 'base1' : 'base4'), source.map!)
  const orm = shared(scope + 'orm', source.roughnessMap!)
  mat.roughnessMap = orm
  mat.metalnessMap = orm
  mat.aoMap = orm
  mat.aoMapIntensity = 0.58
  if (source.normalMap) {
    mat.normalMap = shared(scope + 'normal', source.normalMap)
    mat.normalScale.copy(source.normalScale)
  }
  const face = /Face|Skin|Iris|Cornea/.test(layer)
  const hair = layer === 'Hair'
  const rgb = texture(map).rgb.mul(attribute('color', 'vec3'))
  const view = normalize(positionView)
  const edge = view.dot(normalView).abs().oneMinus().pow(4)
  const key = normalView.dot(vec3(-0.38, 0.58, 0.72)).smoothstep(-0.15, 0.35)
  const brightness = night.mul(lightBox.oneMinus()).mul(-0.76).add(1)
  const fill = key
    .mul(0.1)
    .add(face ? 0.52 : hair ? 0.31 : 0.18)
    .mul(brightness)
  const rim = edge.mul(vec3(0.056, 0.079, 0.125)).mul(brightness)
  const shine = normalView.y.add(view.y.mul(0.34)).abs().smoothstep(0.075, 0.35).oneMinus().pow(2)
  mat.name = layer
  mat.colorNode = rgb.mul(face ? 0.39 : hair ? 0.59 : 0.81)
  mat.emissiveNode = hair
    ? rgb.mul(fill.add(shine.mul(0.16).mul(brightness))).add(rim)
    : rgb.mul(fill).add(rim.mul(face ? 0.24 : 0.44))
  // Light wraps skin more than hard surfaces. Keep atlas detail and animated normals.
  if (layer === 'Face' || layer === 'Skin') {
    const wrap = normalView.dot(vec3(-0.36, 0.64, 0.68)).smoothstep(-0.6, 0.44)
    const bounce = vec3(0.115, 0.052, 0.039).mul(edge.mul(0.6).add(0.4)).mul(wrap.oneMinus())
    mat.emissiveNode = rgb
      .mul(brightness)
      .mul(vec3(0.54, 0.515, 0.518).add(wrap.mul(0.105)).add(bounce))
      .add(rim.mul(0.22))
  }
  if (layer === 'Iris') {
    // Atlas quadrant (1,0). Geometry carries the gaze and lid morphs.
    const lens = uv().sub(vec2(0.75, 0.25)).mul(4.0486)
    const point = lens
      .sub(vec2(-0.34, -0.28))
      .add(view.xy.mul(0.23))
      .length()
      .smoothstep(0.023, 0.12)
      .oneMinus()
    const secondary = lens.sub(vec2(0.34, 0.39)).length().smoothstep(0.012, 0.055).oneMinus()
    const caustic = lens.y.smoothstep(0.04, 0.8).mul(lens.length().smoothstep(0.62, 0.94).oneMinus())
    mat.emissiveNode = rgb.mul(fill.add(caustic.mul(brightness).mul(0.29))).add(
      vec3(0.77, 0.92, 1)
        .mul(point.add(secondary.mul(0.64)))
        .mul(brightness),
    )
  }
  if (hair && !low) {
    // Offset highlights along the strand UV, with the broad lobe broken up by the fibre map.
    const strand = texture(orm).g.mul(0.18).sub(0.1)
    const tilt = normalView.y.add(view.y.mul(0.35)).add(strand)
    const fine = tilt.sub(0.22).abs().smoothstep(0.018, 0.13).oneMinus().pow(2)
    const glint = fine.mul(0.064).add(shine.mul(0.052)).mul(key.mul(0.78).add(0.22))
    mat.emissiveNode = rgb
      .mul(fill)
      .add(vec3(0.73, 0.82, 1).mul(glint).mul(brightness))
      .add(rim.mul(0.86))
  }
  if (!face && !hair) {
    mat.roughnessNode = texture(orm).g.mul(mat.roughness).mul(wet.mul(lightBox.oneMinus()).mul(-0.17).add(1))
    if (layer === 'Weave' || layer === 'Uniform' || layer === 'Ribbon') {
      const sheen = view.dot(normalView).abs().oneMinus().pow(2.55).mul(key.mul(0.58).add(0.42))
      mat.emissiveNode = rgb
        .mul(fill)
        .add(rim.mul(0.26))
        .add(vec3(0.115, 0.134, 0.162).mul(sheen).mul(brightness))
    }
  }
  return mat
}
export function loadRig(slot: number, id: string) {
  const existing = pending.get(slot)
  if (existing) return existing
  const loading = (async () => {
    const high = 'character.' + id + '.high'
    let low = compact || slot >= (pc ? 32 : 30) || (managed && !registry.slots.has(high))
    const key = low ? 'character.' + id + '.compact' : high
    let scope = ''
    const load = async () => {
      if (registry.slots.has(key)) {
        const b = registry.slots.get(key)!
        scope = b.owner.id === 'xiang.people' ? '' : b.sha256
        return gltf.parseAsync(await payload(key), '')
      }
      return gltf.loadAsync(base + (low ? 'lod/' : '') + id + '.glb')
    }
    const asset = await load().catch((error) => {
      console.warn('角色包读取失败，回退内置资产', error)
      scope = ''
      low = managed || !low
      return gltf.loadAsync(base + (low ? 'lod/' : '') + id + '.glb')
    })
    asset.scene.traverse((o) => {
      if (!(o instanceof T.SkinnedMesh)) return
      const orig = o.material as T.MeshStandardMaterial
      o.material = shade(orig, orig.name.slice(6), low, scope)
      orig.dispose()
      o.castShadow = true
      o.receiveShadow = true
    })
    asset.scene.userData.asset = id
    asset.scene.userData.lod = low ? 'mobile' : 'pc'
    asset.scene.animations = asset.animations
    roster.set(slot, asset.scene)
  })().catch((e) => {
    pending.delete(slot)
    throw e
  })
  pending.set(slot, loading)
  return loading
}
export function tailored(id: number) {
  const npc = id >= 30
  const src = roster.get(npc ? id : id % 10)!
  const root = clone(src)
  const mesh = root.getObjectByName('Resident') as T.SkinnedMesh
  const b = Object.fromEntries(mesh.skeleton.bones.map((j) => [j.name, j]))
  const shape: T.SkinnedMesh[] = []
  const jacket = id >= 20 && (!npc || !pc || id % 3 === 0)
  const restY = b.root.position.y
  root.traverse((o) => {
    if (!(o instanceof T.SkinnedMesh)) return
    o.skeleton = mesh.skeleton
    o.boundingSphere = new T.Sphere(new T.Vector3(0, 0.9, 0), 1.55)
    if (o.morphTargetDictionary) shape.push(o)
    if (jacket && o === mesh) {
      const src: T.BufferGeometry = o.geometry,
        geometry = new T.BufferGeometry()
      geometry.setIndex(src.index)
      for (const [name, attr] of Object.entries(src.attributes)) geometry.setAttribute(name, attr)
      const c = src.getAttribute('color').clone()
      const tint = new T.Color(npc ? [0x3a665f, 0xb48467, 0x665779, 0x566481][id % 4] : 0x3250a2)
      for (let i = 0; i < c.count; i++) c.setXYZ(i, tint.r, tint.g, tint.b)
      geometry.setAttribute('color', c)
      o.geometry = geometry
    }
  })
  const fingers = mesh.skeleton.bones.filter((j) => /^finger[2-5]-[1-3]_/.test(j.name))
  const sides = [1, -1]
  const prop = new T.Group()
  if (!npc) {
    const casing = new T.Mesh(
      new RoundedBoxGeometry(0.077, 0.149, 0.011, 3, 0.005),
      new T.MeshStandardMaterial({ color: 0x142132, roughness: 0.27, metalness: 0.5 }),
    )
    const display = new T.Mesh(
      new T.PlaneGeometry(0.069, 0.138),
      new T.MeshBasicMaterial({ color: 0x8be4ff, side: T.DoubleSide }),
    )
    display.position.z = -0.006
    prop.add(casing, display)
    prop.visible = false
    b.wrist_R.add(prop)
    prop.position.set(-0.027, -0.075, 0.041)
    prop.rotation.set(1.97, 0, 0.08)
  }
  const scale = restY / 519,
    upper = 180.54 * scale,
    lower = 253.71 * scale
  function plant(side: string, forward: number, height: number, toe: number) {
    // Sagittal two-link IK, with the neutral knee and shin angles of the reference stance removed.
    const length = T.MathUtils.clamp(
      Math.hypot(forward, height),
      Math.abs(upper - lower) + 0.0001,
      upper + lower - 0.0001,
    )
    const angle = Math.acos(
      T.MathUtils.clamp((length * length - upper * upper - lower * lower) / (2 * upper * lower), -1, 1),
    )
    const hip =
      -Math.atan2(forward, height) -
      Math.atan2(lower * Math.sin(angle), upper + lower * Math.cos(angle)) +
      0.07762
    const shin = angle - 0.15258
    b['upperleg01' + side].rotation.set(hip, 0, -0.007 * (side === '_L' ? 1 : -1))
    b['lowerleg01' + side].rotation.set(shin, 0, 0)
    b['foot' + side].rotation.x = toe - hip - shin
  }
  let turn = 0,
    reach = 0,
    handset = 0,
    seat = 0,
    oldTime = 0
  function gesture(yaw: number, talk: boolean, use: number, seated: number) {
    turn = yaw
    handset = Number(talk)
    reach = use
    seat = seated
  }
  function pose(
    t: number,
    speed: number,
    duck = false,
    air = false,
    waiting = false,
    bend = Number(duck),
    time = t,
  ) {
    const stride = Math.min(1, Math.abs(speed) * 0.61) * (1 - seat)
    const run = T.MathUtils.smoothstep(Math.abs(speed), 2.35, 5.8)
    const cycle = (time + id * 0.26) % 8.6
    const gap = Math.min(Math.abs(cycle - 2.72), Math.abs(cycle - 6.81))
    const blink = 1 - T.MathUtils.smoothstep(gap, 0.023, 0.116)
    const gaze = (0.54 * Math.sin(time * 1.17) + 0.25 * Math.sin(time * 2.1)) * (1 - blink)
    for (const part of shape) {
      const dict = part.morphTargetDictionary!,
        v = part.morphTargetInfluences!
      if (dict.Blink !== undefined) v[dict.Blink] = blink
      if (dict.Aa !== undefined) v[dict.Aa] = reach * (0.48 + 0.36 * Math.sin(time * 16))
      if (dict.Smile !== undefined) v[dict.Smile] = 0.33 + 0.16 * Math.sin(time * 1.13) + 0.35 * reach
      if (dict.LookLeft !== undefined) {
        v[dict.LookLeft] = Math.max(0, gaze)
        v[dict.LookRight] = Math.max(0, -gaze)
      }
    }
    const transfer = Math.sin(Math.PI * seat)
    const idle = (1 - stride) * (1 - seat)
    const shift = idle * Math.sin(0.91 * time + id)
    prop.visible = handset > 0
    const bob =
      (-0.004 + 0.003 * Math.sin(2.9 * time) - stride * (0.016 + 0.069 * Math.sin(t) ** 2 + 0.033 * run)) *
      (1 - bend)
    const lean = run * stride
    b.root.position.y = restY + bob - 0.316 * bend * (1 - seat) - seat * (restY - 0.49) - transfer * 0.052
    b.spine03.rotation.set(
      0.022 + lean * 0.21 + 0.26 * bend * (1 - seat) + 0.18 * seat + transfer * 0.59,
      0.12 * stride * Math.sin(t) + 0.057 * shift + 0.15 * turn,
      0.021 * shift,
    )
    b.head.rotation.set(
      -0.024 + 0.32 * handset - 0.09 * lean,
      0.078 * Math.sin(time * 1.18) + 0.26 * turn + 0.31 * transfer,
      0.022 * shift,
    )
    for (const s of sides) {
      const suffix = s > 0 ? '_L' : '_R'
      const step = Math.sin(t) * stride * s
      const knee = Math.max(0, Math.cos(t) * s) * stride
      const use = s === -1 ? Math.max(handset, reach, 0.68 * transfer) : waiting ? 0.6 : 0
      b['upperarm01' + suffix].rotation.set(
        0.096 + step * (0.44 + run * 0.35) - 0.96 * use - 1.03 * seat,
        0.068 * s,
        -s * (0.292 + 0.029 * shift + 0.085 * seat),
      )
      b['lowerarm01' + suffix].rotation.set(
        -0.235 - 0.85 * lean - 0.88 * handset * use - 0.28 * seat - 0.17 * reach,
        0.14 * s,
        0,
      )
      b['upperleg01' + suffix].rotation.set(
        -step * (0.52 + run * 0.31) -
          (air ? 0.68 : 0.056 + 0.97 * bend * (1 - seat) + s * 0.28 * transfer) -
          1.26 * seat,
        0,
        -0.022 * s,
      )
      b['lowerleg01' + suffix].rotation.set(
        (air ? 1.06 : 0.106 + 1.84 * bend * (1 - seat) + s * 0.25 * transfer) +
          knee * (0.59 + 0.57 * run) +
          1.23 * seat,
        0,
        0,
      )
      b['foot' + suffix].rotation.x = -0.05 - 0.87 * bend * (1 - seat) - knee * 0.26 + 0.14 * seat
      if (!air && seat === 0) {
        const reach = (0.33 + 0.064 * run) * (1 - 0.4 * bend)
        const lift = (0.105 + 0.18 * run) * knee
        const toe = step * -0.085 + knee * (0.19 + 0.29 * run)
        plant(suffix, step * reach - 0.006, 433 * scale + bob - 0.316 * bend - lift, toe)
      }
      b['flap' + suffix].rotation.set(-step * 0.35 - 0.82 * bend - 0.55 * seat, 0, s * 0.045 * stride)
      for (let i = 0; i < 4; i++) {
        const bone = b['tail' + i + suffix]
        const lag = time < oldTime || !oldTime ? 1 : 1 - Math.exp(-13 * (time - oldTime))
        const phase = t - 0.53 * i
        bone.rotation.x +=
          (0.041 * Math.sin(time * 2 - i * 0.48) +
            stride * (0.068 + 0.053 * Math.sin(phase * 2)) +
            0.049 * lean -
            bone.rotation.x) *
          lag
        bone.rotation.z =
          (0.022 + 0.034 * s * Math.cos(phase) * stride) * s +
          0.022 * Math.sin(time * 1.6 + i * 0.35) -
          turn * 0.087
        bone.rotation.y = 0.02 * Math.cos(time * 1.6 - 0.4 * i)
      }
    }
    oldTime = time
    for (const j of fingers) {
      const sign = j.name.endsWith('L') ? -1 : 1
      const finger = Number(j.name[6]) - 2
      const distal = Number(j.name[8]) - 1
      j.rotation.z =
        sign *
        (0.088 + finger * 0.026 + (0.19 * lean + 0.26 * seat + 0.21 * handset) * (distal === 1 ? 1.24 : 0.82))
    }
  }
  function ride() {
    gesture(0, false, 0, 1)
    pose(0, 0)
    b.root.position.y = 0.91
    for (const s of sides) {
      const side = s > 0 ? '_L' : '_R'
      b['upperleg01' + side].rotation.set(-1.18, 0, -s * 0.135)
      b['lowerleg01' + side].rotation.x = 1.33
      b['upperarm01' + side].rotation.set(-0.92, 0, -s * 0.28)
    }
  }
  return { root, pose, mesh, id, ride, gesture }
}
