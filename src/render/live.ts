import * as T from 'three/webgpu'
import {
  normalWorld,
  select,
  diffuseColor,
  metalness,
  roughness,
  float,
  mrt,
  output,
  velocity,
  positionView,
  vec4,
  uniform,
} from 'three/tsl'
export type LiveConfig = {
  mode: number
  reflex: boolean
  fg: boolean
  rays: number
  rr: boolean
  neural: boolean
  tone: number
  structure: number
  blend: number
}
type Layer = {
  pads: { active: boolean; slots: number[][] }
  begin: (playing: boolean) => void
  pose: (values: number[]) => void
  options: LiveConfig
  size: () => number[]
  upload: (
    gpu: unknown,
    color: unknown,
    motion: unknown,
    normals: unknown,
    base: unknown,
    data: number[],
  ) => void
  state: {
    canTrace: boolean
    traced: number
    rays: number
    rrActive: boolean
    rrFailed: boolean
    rebuilt: number
    rayMs: number
    fgMs: number
    fgCap: boolean
    rrCap: boolean
    reflexCap: boolean
    reflex: boolean
    fgError: boolean
    interpolating: boolean
    generated: number
    sleeps: number
    markers: number
    errors: number
    frame: number
    sr: number
    nr: number
    mode: number
    reset: number
    fps: number
    error: string
    available: boolean
    active: boolean
  }
  save: () => void
  capture: (on: boolean) => void
  fullscreen: () => void
  quit: () => void
}
export const live: Layer | undefined =
  location.origin === 'https://xiang.localhost' && parent !== window
    ? Reflect.get(parent, 'xiangLink')
    : undefined

function jitter(i: number, step: number) {
  let sum = 0,
    unit = 1
  while (i > 0) {
    unit /= step
    sum += (i % step) * unit
    i = Math.floor(i / step)
  }
  return sum - 0.5
}

// The native pose ring and frame stamp must stay in step across all scenes.
let frame = 0
let previousCamera: T.Camera | undefined
export function liveFrames(
  renderer: T.WebGPURenderer,
  camera: T.PerspectiveCamera,
  pass: T.PassNode,
  sun: T.DirectionalLight,
  studio = false,
) {
  const link = live
  if (!link) return
  if (!('isWebGPUBackend' in renderer.backend)) throw Error('原生 RTX 需要 WebGPU')
  const backend = renderer.backend as unknown as {
    device: unknown
    get: (texture: T.Texture) => { texture: unknown }
  }
  const mask = uniform(0).onObjectUpdate(({ object }) => {
    if (object instanceof T.Mesh && object.material instanceof T.Material && !object.material.depthWrite)
      return -1
    if (object instanceof T.SkinnedMesh) return 3
    if (
      object instanceof T.Mesh &&
      object.material instanceof T.Material &&
      Reflect.get(object.material, 'map')
    )
      return 0
    let n = object
    while (n?.parent && !n.userData.semantic) n = n.parent
    return n?.userData.semantic === 3 ? 2 : 1
  })
  // Preserve the linear HDR result including ambient occlusion and bloom for NGX.
  const hdr = new T.RenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: false })
  const guide = pass.getTexture('velocity')
  const geometry = pass.getTexture('geometryInfo'),
    surface = pass.getTexture('surfaceInfo')
  // Preserve opaque guides under glass, projected contact shadows, rain and additive lights.
  // FP16 represents this 10-bit integer exactly. The three auxiliary alpha channels now
  // select which surface owns the guides, independently from the visible colour alpha.
  const solid = mask.greaterThanEqual(0)
  // The final diffuse property includes vertex colours, instance tint and procedural
  // albedo. Raw material.color would turn the wet road and batched façades white.
  const pbr = uniform(0)
    .onObjectUpdate(({ object }) => {
      if (!(object instanceof T.Mesh)) return 0
      const m = object.material
      return Number(m instanceof T.MeshStandardMaterial || m instanceof T.MeshStandardNodeMaterial)
    })
    .greaterThan(0)
  const packed = mask
    .mul(128)
    .add(select(pbr, roughness.clamp(), float(1)).mul(15).round().mul(8))
    .add(select(pbr, metalness.clamp(), float(0)).mul(7).round())
    .add(select(normalWorld.z.lessThan(0), 512, 0))
  const gbuffer = mrt({
    output,
    geometryInfo: select(solid, vec4(normalWorld.xy, packed, 1), vec4(0)),
    surfaceInfo: select(solid, vec4(diffuseColor.rgb, 1), vec4(0)),
    velocity: select(solid, vec4(velocity as unknown as T.Node<'vec2'>, positionView.z.negate(), 1), vec4(0)),
  })
  for (const name of ['velocity', 'geometryInfo', 'surfaceInfo'])
    gbuffer.setBlendMode(name, new T.BlendMode(T.NormalBlending))
  pass.setMRT(gbuffer)
  const prev = new T.Vector3(),
    rotation = new T.Quaternion(),
    projection = new T.Matrix4()
  let last = -1,
    previous = '',
    time = -1
  return (draw: () => void) => {
    const { mode, neural, structure, tone, blend } = link.options
    const [w, h] = link.size()
    if (renderer.domElement.width !== w || renderer.domElement.height !== h)
      renderer.setDrawingBufferSize(w, h, 1)
    const tag =
      mode + '-' + link.options.rays + '-' + link.options.rr + '-' + neural + '-' + document.body.dataset.page
    const now = performance.now()
    const reset =
      previousCamera !== camera ||
      tag !== previous ||
      now - time > 300 ||
      prev.distanceToSquared(camera.position) > 16 ||
      rotation.angleTo(camera.quaternion) > 0.55 ||
      Math.abs(camera.fov - last) > 4
    previousCamera = camera
    previous = tag
    prev.copy(camera.position)
    rotation.copy(camera.quaternion)
    last = camera.fov
    time = now
    projection.copy(camera.projectionMatrix)
    velocity.setProjectionMatrix(projection)
    const seq = (frame % 32) + 1,
      x = mode ? jitter(seq, 2) : 0,
      y = mode ? jitter(seq, 3) : 0
    camera.projectionMatrix.elements[8] -= (2 * x) / w
    camera.projectionMatrix.elements[9] += (2 * y) / h
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    camera.updateMatrixWorld()
    const light = sun.position.clone().sub(sun.target.position).normalize()
    link.pose([
      +(document.body.dataset.page === 'play'),
      +link.options.fg,
      studio ? 0 : link.options.rays,
      studio ? 0 : +link.options.rr,
      (camera.fov * Math.PI) / 180,
      ...projection.elements,
      ...camera.matrixWorldInverse.elements,
      ...camera.matrixWorld.elements,
      ...light.toArray(),
    ])
    const target = renderer.getRenderTarget()
    hdr.setSize(w, h)
    renderer.setRenderTarget(hdr)
    try {
      draw()
    } finally {
      renderer.setRenderTarget(target)
      camera.projectionMatrix.copy(projection)
      camera.projectionMatrixInverse.copy(projection).invert()
    }
    const color = backend.get(hdr.texture).texture
    const motion = backend.get(guide).texture
    if (!motion || !color) throw Error('帧缓冲未就绪')
    link.upload(backend.device, color, motion, backend.get(geometry).texture, backend.get(surface).texture, [
      frame++ % 256,
      x,
      y,
      +reset,
      mode,
      studio ? 0 : +neural,
      structure,
      tone,
      blend,
      camera.near,
      camera.far,
      renderer.toneMappingExposure,
    ])
    renderer.domElement.style.opacity = '0'
  }
}
