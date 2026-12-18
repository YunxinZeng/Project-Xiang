import * as T from 'three/webgpu'
import { mrt, output, velocity, positionView, vec4, uniform } from 'three/tsl'

// This is an offline interop fixture. No traffic or readback on normal game sessions.
export function nativeFrames(renderer: T.WebGPURenderer, camera: T.PerspectiveCamera, pass: T.PassNode) {
  const params = new URLSearchParams(location.search)
  if (
    location.hostname !== '127.0.0.1' ||
    params.get('rtxLab') !== 'capture' ||
    !('isWebGPUBackend' in renderer.backend)
  )
    return
  const stable = new T.Matrix4()
  const classify = uniform(0).onObjectUpdate(({ object }) => {
    let root = object
    while (root?.parent && !root.userData.semantic && !root.userData.asset) root = root.parent
    const group =
      object instanceof T.SkinnedMesh
        ? 2
        : root?.userData.semantic || (object instanceof T.LineSegments ? 4 : 1)
    return group * 256 + ((object?.id ?? 0) % 256)
  })
  pass.getTexture('velocity')
  pass.setMRT(
    mrt({ output, velocity: vec4(velocity as unknown as T.Node<'vec2'>, positionView.z.negate(), classify) }),
  )
  let seq = 0,
    requested = 0,
    epoch = 0,
    base = '',
    failed = '',
    saved = 0,
    prev: number[] = []
  const halton = (n: number, b: number) => {
    let v = 0,
      s = 1
    while (n) {
      s /= b
      v += s * (n % b)
      n = Math.floor(n / b)
    }
    return v - 0.5
  }
  Object.assign(window, {
    nativeCapture: {
      start: (port: number, token: string, count: number) => {
        if (
          requested ||
          port < 1024 ||
          port > 65535 ||
          !Number.isInteger(port) ||
          !/^[a-f0-9]{32}$/.test(token) ||
          !Number.isInteger(count) ||
          count < 1 ||
          count > 24
        )
          throw Error('Invalid frame batch')
        requested = count
        seq = 0
        saved = 0
        failed = ''
        prev = []
        epoch++
        base = 'http://127.0.0.1:' + port + '/' + token + '/'
      },
      status: () => ({
        saved,
        failed,
        requested,
        epoch,
        width: pass.renderTarget.width,
        height: pass.renderTarget.height,
      }),
    },
  })
  return (draw: () => void) => {
    const w = renderer.domElement.width,
      h = renderer.domElement.height
    stable.copy(camera.projectionMatrix)
    velocity.setProjectionMatrix(stable)
    const capture = requested > 0
    const x = halton(seq + 1, 2),
      y = halton(seq + 1, 3)
    if (capture) {
      camera.projectionMatrix.elements[8] -= (2 * x) / w
      camera.projectionMatrix.elements[9] += (2 * y) / h
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    }
    try {
      draw()
    } finally {
      camera.projectionMatrix.copy(stable)
      camera.projectionMatrixInverse.copy(stable).invert()
    }
    if (!capture) return
    const index = seq++,
      dest = base + index
    requested--
    const view = camera.matrixWorldInverse.toArray()
    const info = {
      epoch,
      index,
      width: w,
      height: h,
      near: camera.near,
      far: camera.far,
      jitter: [x, y],
      view,
      projection: stable.toArray(),
      previousView: prev.length ? prev : view,
      reset: !index,
      time: performance.now(),
    }
    prev = view
    const send = async (name: string, data: Blob | string) => {
      const res = await fetch(dest + '/' + name, { method: 'POST', body: data })
      if (!res.ok) throw Error('capture rejected ' + res.status)
    }
    const grab = async (i: number) => {
      const pixels = await renderer.readRenderTargetPixelsAsync(pass.renderTarget, 0, 0, w, h, i)
      if (pixels.byteLength !== w * h * 8) throw Error('Unexpected MRT format')
      await send(
        i ? 'motion' : 'hdr',
        new Blob([new Uint8Array(pixels.buffer as ArrayBuffer, pixels.byteOffset, pixels.byteLength)]),
      )
    }
    Promise.all([grab(0), grab(1), send('camera', JSON.stringify(info))])
      .then(() => {
        saved++
      })
      .catch((e) => {
        failed = String(e)
      })
  }
}
