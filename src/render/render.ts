import { registry, ultra, payload } from '../packs/runtime'
import { live, liveFrames } from './live'
import { nativeFrames } from './nativeFrames'
import { platform, stored, settings, tablet } from '../platform/runtime'
import * as T from 'three/webgpu'
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js'
import { sharpen } from 'three/addons/tsl/display/SharpenNode.js'
import { fxaa } from 'three/addons/tsl/display/FXAANode.js'
import {
  renderOutput,
  uniform,
  vec3,
  vec2,
  vec4,
  positionWorld,
  cameraPosition,
  normalize,
  mix,
  texture,
  smoothstep,
  reflector,
  screenUV,
  pass,
  fog,
  float,
  normalView,
  cameraViewMatrix,
  positionView,
} from 'three/tsl'
import { bloom } from 'three/addons/tsl/display/BloomNode.js'
import { ao } from 'three/addons/tsl/display/GTAONode.js'
import { clamp, rng } from '../geo/geo'

export const mobile = matchMedia('(pointer:coarse)').matches || innerWidth < 700
// WebKit does not expose iPhone model numbers. Match the native resolution class only.
const pixels = Math.round(Math.max(screen.width, screen.height) * devicePixelRatio)
const lenovo = mobile && /TB324ZC/i.test(navigator.userAgent)
const iosPro = mobile && /iPhone/i.test(navigator.userAgent) && pixels >= 2500
export const deviceClass = lenovo
  ? 'Y700 · TB324ZC'
  : iosPro
    ? 'iPhone · 高密度'
    : mobile
      ? tablet
        ? '平板'
        : '手机'
      : '桌面'
const highDensity = lenovo || iosPro || (mobile && pixels >= 2400)
export const opt = {
  hour: 17.52,
  cycle: 0,
  rain: 0,
  wet: 0.74,
  cloud: 0.49,
  haze: 0.76,
  exposure: 0.94,
  light: 1,
  night: 1,
  bloom: 0.21,
  ao: 0.69,
  reflection: 0.78,
  shadow: 1,
  fov: 60,
  detail: mobile ? (highDensity ? 32 : 24) : 38,
  pixelMode: 3,
  aa: mobile ? 0 : 1,
  filtering: 8,
  sharp: 0,
  scale: 1,
  distance: mobile ? 230 : 465,
  traffic: mobile ? 8 : 26,
  crowd: mobile ? 15 : 54,
  quality: mobile && !highDensity ? 1 : 2,
}
for (const k of Object.keys(opt) as (keyof typeof opt)[]) {
  const v = Reflect.get(stored?.graphics || {}, k)
  if (Number.isFinite(v)) opt[k] = v
}
if (mobile && !Reflect.get(stored.graphics || {}, 'pixelMode')) {
  opt.scale = 1
  opt.quality = highDensity ? 2 : 1
}
opt.quality = clamp(Math.round(opt.quality), 0, 3)
opt.scale = clamp(opt.scale, 0.45, 1.5)
opt.crowd = clamp(opt.crowd, 0, 120)
opt.traffic = clamp(opt.traffic, 0, 48)
export const renderer = new T.WebGPURenderer({
  antialias: false,
  forceWebGL: platform.gl,
  powerPreference: 'high-performance',
  trackTimestamp: true,
})
export const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(60, 1, 0.14, 3400)
export const night = uniform(0.5),
  wet = uniform(0.5),
  rain = uniform(0),
  clock = uniform(0),
  reflection = uniform(1)
const sun = new T.DirectionalLight(),
  ambient = new T.HemisphereLight(),
  pipeline = new T.RenderPipeline(renderer)
const day = uniform(0.5),
  cloud = uniform(0.5),
  haze = uniform(0.0015),
  horizon = uniform(new T.Color()),
  zenith = uniform(new T.Color()),
  sunDir = uniform(new T.Vector3(0, 1, 0)),
  glow = uniform(new T.Color())
await renderer.init()
async function surfaceTexture(): Promise<T.Texture> {
  const k = new KTX2Loader().setTranscoderPath(import.meta.env.BASE_URL + 'basis/').detectSupport(renderer)
  try {
    const t = await k.loadAsync(import.meta.env.BASE_URL + 'grain.ktx2')
    if (t.mipmaps.length < 2) throw Error('mip chain missing')
    return t
  } catch (e) {
    console.warn('Surface texture fallback', String(e))
    return new T.TextureLoader().loadAsync(import.meta.env.BASE_URL + 'grain.webp')
  } finally {
    k.dispose()
  }
}
function backendInfo() {
  const b = renderer.backend as typeof renderer.backend & {
    isWebGPUBackend?: boolean
    device?: {
      adapterInfo?: { vendor?: string; architecture?: string }
      limits: { maxTextureDimension2D: number }
    }
  }
  const device = b.device
  const adapter = device?.adapterInfo
  return {
    device: device ? 'GPUDevice' : b.isWebGPUBackend ? '不可用' : 'WebGL 2',
    adapter: adapter ? [adapter.vendor, adapter.architecture].filter(Boolean).join(' ') || '未公开' : '不可用',
    maxDimension: device?.limits.maxTextureDimension2D ?? null,
  }
}
const grain = await surfaceTexture()
const surfaceSize = grain.image as { width: number; height: number }
export const textureReport = () => ({
  profile: deviceClass,
  css: [innerWidth, innerHeight],
  dpr: devicePixelRatio,
  buffer: [renderer.domElement.width, renderer.domElement.height],
  requestedScale: opt.scale,
  sceneTarget: [scenePass.renderTarget.width, scenePass.renderTarget.height],
  aoSamples: opt.ao && opt.quality ? occ.samples.value : 0,
  mirrorScale: opt.reflection && opt.quality ? mirror.reflector.resolutionScale : 0,
  aoTarget:
    opt.ao && opt.quality
      ? [
          (occ.getTextureNode().value.image as { width: number; height: number }).width,
          (occ.getTextureNode().value.image as { width: number; height: number }).height,
        ]
      : null,
  dynamicFactor: adaptive,
  texture: [surfaceSize.width, surfaceSize.height],
  ...backendInfo(),
  source: grain instanceof T.CompressedTexture ? 'KTX2' : 'WebP',
  format: grain.format,
  mips: grain.mipmaps?.length,
  anisotropy: grain.anisotropy,
  aa: live ? ['off', 'DLSS', 'DLAA'][live.options.mode] : opt.quality && opt.aa ? 'FXAA' : 'off',
  sharp: !live && opt.quality ? opt.sharp : 0,
})
grain.wrapS = grain.wrapT = T.RepeatWrapping
grain.anisotropy = 4
export const grainMap = grain
const scenePass = pass(scene, camera),
  base = scenePass.getTextureNode('output')
const nativeDraw = liveFrames(renderer, camera, scenePass, sun) ?? nativeFrames(renderer, camera, scenePass)
const detailStrength = uniform(opt.sharp)
const sharpened = sharpen(base, detailStrength)
const glowPass = bloom(base, opt.bloom, 0.38, 0.92),
  occ = ao(scenePass.getTextureNode('depth'), null!, camera)
occ.resolutionScale = 0.5
occ.radius.value = 2.1
occ.thickness.value = 2
occ.samples.value = 8
const ambientFactor = uniform(opt.ao)
const vignette = screenUV.sub(0.5).length().pow(2).mul(0.42).oneMinus()
const finalColor = base.rgb
  .mul(mix(float(1), occ.getTextureNode().r, ambientFactor))
  .add(glowPass.rgb)
  .mul(vignette)
const filtered = fxaa(renderOutput(vec4(finalColor, 1), T.ACESFilmicToneMapping, T.SRGBColorSpace))
const variants: Record<number, typeof filtered> = { 3: filtered }
const mirror = reflector({ resolutionScale: 0.44, bounces: false, generateMipmaps: true })
mirror.target.rotation.x = -Math.PI / 2
mirror.target.position.y = 0.024
scene.add(mirror.target)
const asphalt = texture(grain, positionWorld.xz.div(7)),
  water = texture(grain, positionWorld.xz.div(22)).g
const pool = smoothstep(float(0.47).sub(wet.mul(0.23)), float(0.86).sub(wet.mul(0.29)), water).mul(wet)
const shimmer = texture(grain, positionWorld.xz.mul(vec2(0.45, 1.9)).add(clock.mul(rain).mul(0.18))).b.sub(0.5)
mirror.uvNode = screenUV
  .flipX()
  .add(vec2(asphalt.b.sub(0.5).mul(0.014), shimmer.mul(0.095).add(asphalt.r.sub(0.5).mul(0.027))))
const fresnel = normalize(positionView).dot(normalView).abs().oneMinus().pow(2)
export const roadMat = new T.MeshStandardNodeMaterial({ roughness: 0.86 })
roadMat.colorNode = vec3(0.106, 0.117, 0.137).mul(asphalt.r.mul(1.3).add(0.32)).mul(pool.mul(0.6).oneMinus())
roadMat.roughnessNode = float(0.85).sub(pool.mul(0.58))
if (registry.slots.has('road.surface')) {
  const load = async (key: string) => {
    const bytes = await payload(key)
    const handle = URL.createObjectURL(new Blob([bytes], { type: 'image/webp' }))
    try {
      const img = await new T.TextureLoader().loadAsync(handle)
      img.wrapS = img.wrapT = T.RepeatWrapping
      img.anisotropy = ultra?.filter ?? opt.filtering
      return img
    } finally {
      URL.revokeObjectURL(handle)
    }
  }
  try {
    const [surface, normal] = await Promise.all([load('road.surface'), load('road.normal')])
    const uv = positionWorld.xz.div(6.4)
    const grainData = texture(surface, uv)
    const slope = texture(normal, uv).rg.mul(2).sub(1).mul(pool.mul(-0.73).add(1))
    const n = normalize(vec3(slope.x, 1, slope.y))
    roadMat.normalNode = normalize(cameraViewMatrix.mul(vec4(n, 0)).xyz)
    roadMat.colorNode = vec3(0.109, 0.12, 0.137)
      .mul(grainData.b.mul(0.97).add(0.53))
      .mul(grainData.r)
      .mul(pool.mul(0.68).oneMinus())
    roadMat.roughnessNode = grainData.g.sub(pool.mul(0.52)).clamp(0.12, 0.95)
  } catch (e) {
    console.warn('路面贴图校验失败，使用内置路面', e)
  }
}
const mirrorLight = mirror.rgb
  .mul(pool.mul(0.7).add(wet.mul(0.18)))
  .mul(fresnel.mul(0.58).add(0.44))
  .mul(reflection)
function sky() {
  const dir = normalize(positionWorld.sub(cameraPosition)),
    alt = dir.y.max(0.003)
  const mu = dir.dot(sunDir).max(0)
  const sky = mix(horizon, zenith, alt.pow(0.57)).add(
    glow.mul(mu.pow(9).mul(0.52).add(mu.pow(190).mul(1.5)).add(mu.pow(4600).mul(9))),
  )
  const st = dir.xz
    .div(alt.add(0.05))
    .mul(0.057)
    .add(vec2(clock.mul(0.0019), 0))
  const vapor = texture(grain, st)
    .g.mul(0.72)
    .add(texture(grain, st.mul(3)).g.mul(0.28))
  const density = smoothstep(float(0.76).sub(cloud.mul(0.5)), float(0.94).sub(cloud.mul(0.5)), vapor).mul(
    smoothstep(0.01, 0.14, alt),
  )
  const lining = mix(horizon, zenith, 0.45)
    .mul(vapor.mul(-1.9).add(2.01))
    .add(glow.mul(mu.pow(3)).mul(vapor.oneMinus()))
  const mat = new T.MeshBasicNodeMaterial({ side: T.BackSide, fog: false, depthWrite: false })
  mat.colorNode = mix(sky, lining, density)
  const dome = new T.Mesh(new T.SphereGeometry(2600, 40, 30), mat)
  dome.renderOrder = -100
  dome.frustumCulled = false
  scene.add(dome)
  // Four samples of a moving, height-dependent extinction field along each sight line.
  const ray = positionWorld.sub(cameraPosition)
  let sum = float(0).add(0)
  for (let i = 0; i < 4; i++) {
    const pos = cameraPosition.add(ray.mul((i + 0.5) / 4))
    sum = sum.add(
      pos.y
        .max(0)
        .mul(-0.009)
        .exp()
        .mul(texture(grain, pos.xz.div(530).add(clock.mul(0.001))).g.add(0.44)),
    )
  }
  const scatter = horizon.rgb.add(glow.mul(mu.pow(6)).mul(0.34))
  scene.fogNode = fog(
    scatter,
    ray
      .length()
      .mul(haze)
      .mul(sum.mul(0.2).add(0.18))
      .add(ray.length().smoothstep(920, 1590).mul(4))
      .negate()
      .exp()
      .oneMinus(),
  )
  return dome
}
// Linear HDR studio sky for PMREM, including bright horizontal strips reflected in glass and paint.
function illumination() {
  const w = 512,
    h = 256,
    pixels = new Uint16Array(w * h * 4)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const v = y / h,
        u = x / w,
        index = (y * w + x) * 4
      let c = new T.Color(0.1, 0.12, 0.15)
      if (v > 0.5) c = new T.Color(1.3, 1.48, 1.7).lerp(new T.Color(0.27, 0.45, 0.96), (v - 0.5) * 2)
      if (v > 0.41 && v < 0.55 + Math.sin(u * 75) * 0.039)
        c.multiplyScalar(0.15 + Math.pow(Math.sin(u * 157), 14) * 3)
      if (Math.hypot(u - 0.43, v - 0.62) < 0.025) c = new T.Color(25, 17, 9)
      ;[c.r, c.g, c.b, 1].forEach((a, i) => (pixels[index + i] = T.DataUtils.toHalfFloat(a)))
    }
  const map = new T.DataTexture(pixels, w, h, T.RGBAFormat, T.HalfFloatType)
  map.mapping = T.EquirectangularReflectionMapping
  map.needsUpdate = true
  scene.environment = map
}
const dome = sky(),
  drops = new Float32Array(2400 * 6),
  random = rng(42)
for (let i = 0; i < drops.length; i += 6) {
  const x = (random() - 0.5) * 43,
    z = (random() - 0.5) * 43,
    y = random() * 26 - 12
  drops.set([x, y, z, x + 0.055, y - 0.56, z], i)
}
const rainGeo = new T.BufferGeometry(),
  rainPos = new T.BufferAttribute(drops, 3)
rainGeo.setAttribute('position', rainPos)
const streaks = new T.LineSegments(
  rainGeo,
  new T.LineBasicMaterial({ color: 0xcde4ff, transparent: true, opacity: 0.29, depthWrite: false }),
)
streaks.frustumCulled = false
scene.add(streaks)
let adaptive = 1,
  budget = 0,
  frames = 0
export function adapt(ms: number) {
  if (live || !settings.dynamic) {
    budget = frames = 0
    if (adaptive !== 1) {
      adaptive = 1
      resize()
    }
    return
  }
  // Exclude transitions, first compilation and lifecycle interruptions.
  if (ms > 100 || ms <= 0) return
  frames++
  budget += ms
  if (budget < 2600) return
  const avg = budget / frames
  frames = budget = 0
  const target = 1000 / (settings.frameLimit || 60)
  const next = clamp(
    adaptive + (avg > target * 1.24 ? -0.05 : avg < target * 1.08 ? 0.025 : 0),
    mobile ? (highDensity ? 0.9 : 0.85) : 0.68,
    1,
  )
  if (next !== adaptive) {
    adaptive = next
    resize()
  }
}
export function resize() {
  const dpr = mobile ? devicePixelRatio : 1
  const ratio = Math.min(8192 / Math.max(innerWidth, innerHeight), opt.scale * dpr * adaptive + 1e-7)
  // setPixelRatio + setSize separately reallocates depth and multisample buffers twice.
  if (live) {
    const [w, h] = live.size()
    renderer.setDrawingBufferSize(w, h, 1)
  } else renderer.setDrawingBufferSize(innerWidth, innerHeight, ratio)
  renderer.domElement.style.width = innerWidth + 'px'
  renderer.domElement.style.height = innerHeight + 'px'
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
}
export function quality() {
  const q = opt.quality
  budget = frames = 0
  adaptive = 1
  renderer.shadowMap.enabled = true
  sun.castShadow = q > 0 && opt.shadow > 0
  sun.shadow.autoUpdate = false
  const size = q >= 2 && ultra ? ultra.shadow : q === 3 ? 4096 : q === 2 ? 2048 : 1024
  if (sun.shadow.mapSize.x !== size) {
    sun.shadow.mapSize.set(size, size)
    sun.shadow.map?.dispose()
    sun.shadow.map = null
  }
  // Keep the main color/depth buffers native. Only the two indirect lighting passes
  // have lower pixel budgets on high-density mobile hardware. Ultra is unchanged.
  const compactLighting = mobile && highDensity && q < 3
  occ.resolutionScale = compactLighting ? 0.25 : 0.5
  occ.samples.value = compactLighting ? 6 : 8
  mirror.reflector.resolutionScale =
    q >= 2 && ultra ? ultra.reflection : q === 3 ? 0.72 : q === 2 ? (compactLighting ? 0.375 : 0.5) : 0.28
  roadMat.emissiveNode = q > 0 && opt.reflection > 0 ? mirrorLight : null
  roadMat.needsUpdate = true
  pipeline.outputColorTransform = !live && q === 0
  if (grain.anisotropy !== (ultra?.filter ?? opt.filtering)) {
    grain.anisotropy = ultra?.filter ?? opt.filtering
    grain.needsUpdate = true
  }
  // D3D12 applies tone mapping once after DLSS. Avoid pre-sharpening and a second AA pass.
  if (live) {
    pipeline.outputNode =
      q === 0
        ? base
        : vec4(
            base.rgb
              .mul(opt.ao > 0 ? mix(float(1), occ.getTextureNode().r, ambientFactor) : float(1))
              .add(opt.bloom > 0 ? glowPass.rgb : vec3(0)),
            1,
          )
    pipeline.needsUpdate = true
    resize()
    return
  }
  const compose = () =>
    (opt.aa ? fxaa : (n: Parameters<typeof fxaa>[0]) => n as typeof filtered)(
      renderOutput(
        vec4(
          (opt.sharp > 0 ? sharpened.getTextureNode() : base).rgb
            .mul(opt.ao > 0 ? mix(float(1), occ.getTextureNode().r, ambientFactor) : float(1))
            .add(opt.bloom > 0 ? glowPass.rgb : vec3(0))
            .mul(vignette),
          1,
        ),
        T.ACESFilmicToneMapping,
        T.SRGBColorSpace,
      ),
    )
  const key = (opt.sharp > 0 ? 8 : 0) + (opt.aa ? 0 : 4) + (opt.ao > 0 ? 2 : 0) + (opt.bloom > 0 ? 1 : 0)
  pipeline.outputNode = q === 0 ? base : (variants[key] ?? (variants[key] = compose()))
  pipeline.needsUpdate = true
  resize()
}
export async function init() {
  await renderer.init()
  renderer.info.autoReset = false
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.shadowMap.type = T.PCFShadowMap
  if (live) document.body.style.background = 'transparent'
  document.body.prepend(renderer.domElement)
  renderer.domElement.id = 'world'
  scene.add(sun, sun.target, ambient)
  illumination()
  Object.assign(sun.shadow.camera, { left: -77, right: 77, bottom: -77, top: 77, near: 1, far: 900 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias = 0.032
  sun.shadow.bias = -0.00005
  sun.shadow.radius = 2.4
  quality()
  window.addEventListener('resize', resize)
}
const color = (s: number) => new T.Color(s)
let shadowTime = 0,
  lastHour = -1,
  pausedShadow = false
const lastShadow = new T.Vector3()
export function render(dt: number) {
  opt.hour = (opt.hour + (dt * opt.cycle) / 60) % 24
  const angle = ((opt.hour - 6) / 12) * Math.PI,
    elev = Math.sin(angle),
    d = clamp(elev * 2.3 + 0.39),
    gold = clamp(1 - Math.abs(elev - 0.06) * 3.1) * (1 - opt.rain * 0.6)
  day.value = d
  night.value = (1 - clamp(elev * 4.3)) * opt.night
  clock.value += dt
  wet.value = opt.wet
  rain.value = opt.rain
  cloud.value = Math.min(1, opt.cloud + opt.rain * 0.45)
  if (opt.rain > 0) opt.wet = Math.min(1, opt.wet + dt * 0.047 * opt.rain)
  reflection.value = opt.reflection
  ambientFactor.value = opt.ao
  haze.value = (0.0011 + 0.00155 * opt.rain) * opt.haze * Math.max(0.62, 1 - camera.position.y * 0.0016)
  const dir = sunDir.value.set(Math.cos(angle), Math.max(0.075, elev), -0.82).normalize()
  horizon.value
    .copy(color(0x314167))
    .lerp(color(0xc8e0f6), d)
    .lerp(color(0xffb785), gold * 0.71)
    .lerp(color(0x8d9bad), opt.rain * 0.6)
    .multiplyScalar(0.68 + d * 0.62)
  zenith.value
    .copy(color(0x08152d))
    .lerp(color(0x498fdd), d)
    .lerp(color(0x2f4071), gold * 0.8)
  glow.value
    .copy(color(0xff9b58))
    .lerp(color(0xffecd0), clamp(elev * 2))
    .multiplyScalar(d * (1 - opt.rain * 0.9))
  sun.color.copy(color(0xffedd6)).lerp(color(0xffaa68), gold)
  sun.intensity = clamp(elev * 5 + 0.22) * (3.25 + gold * 1.7) * (1 - opt.rain * 0.83) * opt.light
  sun.shadow.intensity = opt.shadow
  sun.target.position.copy(camera.position)
  sun.position.copy(camera.position).addScaledVector(dir, 510)
  ambient.color.copy(color(0x92baff)).lerp(color(0xd6ebff), d)
  ambient.groundColor.copy(color(0x917e85))
  ambient.intensity = (0.28 + 0.98 * d) * opt.light
  scene.environmentIntensity = (0.15 + 0.64 * d) * opt.light
  renderer.toneMappingExposure = opt.exposure
  detailStrength.value = opt.sharp
  glowPass.strength.value = opt.bloom
  dome.position.copy(camera.position)
  streaks.visible = opt.rain > 0
  if (streaks.visible) {
    streaks.position.copy(camera.position)
    rainGeo.setDrawRange(0, Math.floor(2400 * opt.rain) * 2)
    for (let i = 1; i < drops.length; i += 6) {
      drops[i] -= dt * 23
      if (drops[i] < -12) drops[i] += 26
      drops[i + 3] = drops[i] - 0.56
    }
    rainPos.needsUpdate = true
  }
  sun.shadow.needsUpdate =
    sun.castShadow &&
    sun.intensity > 0.01 &&
    (dt === 0
      ? !pausedShadow ||
        lastHour !== opt.hour ||
        camera.position.distanceToSquared(lastShadow) > 0.0001 ||
        !sun.shadow.map
      : pausedShadow ||
        shadowTime <= (mobile ? 0 : dt + 0.0006) ||
        camera.position.distanceToSquared(lastShadow) > 1)
  // Reuse the last depth map between 30 Hz samples. Refresh immediately after a camera cut.
  shadowTime -= dt
  if (sun.shadow.needsUpdate) {
    shadowTime = 1 / 30
    lastShadow.copy(camera.position)
    lastHour = opt.hour
    pausedShadow = dt === 0
  }
  renderer.info.reset()
  if (nativeDraw) nativeDraw(() => pipeline.render())
  else pipeline.render()
}
