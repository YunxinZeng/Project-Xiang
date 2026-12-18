import { coach } from '../packs/runtime'
import { coachwork, forged } from './coachwork'
import type { suspension } from '../physics/suspension'
import * as T from 'three/webgpu'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { canvas, map } from '../render/atlas'
import { scene, wet } from '../render/render'
const dark = new T.MeshStandardMaterial({ color: 0x161a20, metalness: 0.39, roughness: 0.32 })
const tire = new T.MeshStandardMaterial({ color: 0x101115, roughness: 0.85 })
const alloy = new T.MeshStandardMaterial({ color: 0x9cabb5, metalness: 0.81, roughness: 0.23 })
const paint = new T.MeshPhysicalMaterial({
  color: 0xf06a23,
  metalness: coach?.metal ?? 0.48,
  roughness: 0.23,
  clearcoat: 1,
  clearcoatRoughness: coach?.coat ?? 0.12,
})
const glass = new T.MeshPhysicalMaterial({ color: 0x0c1e2c, metalness: 0.55, roughness: 0.13, clearcoat: 1 })
const red = new T.MeshBasicMaterial({ color: new T.Color(4, 0.021, 0.007) }),
  white = new T.MeshBasicMaterial({ color: new T.Color(3.6, 4.5, 5) })
const badge = new T.MeshBasicMaterial({ color: 0xe8e7ec })
const shade = canvas(128, 128),
  rad = shade.createRadialGradient(64, 64, 18, 64, 64, 65)
rad.addColorStop(0, '#000e')
rad.addColorStop(0.64, '#000b')
rad.addColorStop(1, '#0000')
shade.fillStyle = rad
shade.fillRect(0, 0, 128, 128)
export const shadowMat = new T.MeshBasicMaterial({ map: map(shade), transparent: true, depthWrite: false })
const bodyProfile = [
  [-2.27, 0.81, 0.28, 0.61],
  [-2.17, 0.93, 0.22, 0.69],
  [-1.93, 0.99, 0.2, 0.76],
  [-1.6, 1.01, 0.19, 0.84],
  [-1.34, 1, 0.19, 0.86],
  [-0.92, 0.965, 0.19, 0.84],
  [0, 0.943, 0.18, 0.8],
  [0.88, 0.975, 0.18, 0.84],
  [1.34, 1.02, 0.19, 0.92],
  [1.68, 1.02, 0.19, 0.94],
  [2, 0.99, 0.21, 0.93],
  [2.19, 0.938, 0.26, 0.91],
  [2.24, 0.88, 0.34, 0.88],
]
const canopyProfile = [
  [-1.17, 0.87, 0.76, 0.82],
  [-0.48, 0.846, 0.795, 1.28],
  [-0.29, 0.842, 0.799, 1.36],
  [0.16, 0.857, 0.8, 1.4],
  [0.6, 0.872, 0.82, 1.36],
  [1.27, 0.87, 0.82, 1.09],
  [1.85, 0.85, 0.86, 0.91],
]
const touringProfile = [
  [-1.22, 0.86, 0.755, 0.82],
  [-0.53, 0.86, 0.78, 1.396],
  [-0.29, 0.853, 0.794, 1.515],
  [0.27, 0.873, 0.798, 1.55],
  [1.1, 0.88, 0.81, 1.54],
  [1.55, 0.9, 0.849, 1.48],
  [1.82, 0.91, 0.87, 1.297],
  [2.095, 0.89, 0.868, 0.91],
]
// Transverse cross sections of bonnet, fenders, shoulders and roof.
export function bodySurface(cabin = false, detail = true, estate = false) {
  const positions: number[] = [],
    indices: number[] = []
  let n = 0
  const sections = cabin ? (estate ? touringProfile : canopyProfile) : bodyProfile
  const rings: number[][] = []
  for (let i = 0; i < sections.length - 1; i++) {
    const a = sections[Math.max(0, i - 1)],
      b = sections[i],
      c = sections[i + 1],
      d = sections[Math.min(sections.length - 1, i + 2)]
    const steps = detail ? Math.max(3, Math.ceil((c[0] - b[0]) / 0.086)) : 1
    for (let j = 0; j < steps; j++) {
      const t = j / steps
      rings.push(
        b.map((v, k) => {
          const tangent = ((c[k] - a[k]) / (c[0] - a[0])) * (c[0] - b[0])
          const next = ((d[k] - b[k]) / (d[0] - b[0])) * (c[0] - b[0])
          return v + (c[k] - v) * t * t * (3 - 2 * t) + t * (1 - t) * ((1 - t) * tangent - t * next)
        }),
      )
    }
  }
  rings.push(sections[sections.length - 1])
  rings.forEach(([z, w, b, t], j) => {
    const half = cabin
      ? [
          [0, 1],
          [0.55, 0.98],
          [0.73, 0.89],
          [0.8, 0.73],
          [0.97, 0.22],
          [1, 0],
          [0.86, -0.02],
        ]
      : [
          [0, 1],
          [0.55, 0.99],
          [0.76, 1.05],
          [0.93, 1.04],
          [0.99, 0.88],
          [1, 0.59],
          [0.98, 0.35],
          [0.94, 0.06],
          [0.76, 0],
        ]
    const curve = half
      .slice(1)
      .reverse()
      .map(([a, y]) => [-a, y])
      .concat(half)
    n = curve.length
    curve.forEach(([a, y], i) => {
      const height = b + (t - b) * y
      const radius = Math.hypot(z - (z < 0 ? -1.39 : 1.4), height - 0.395)
      const recess = cabin ? 0 : T.MathUtils.smoothstep(0.418 - radius, 0, 0.065)
      positions.push(a * w * (1 - recess * 0.29), height, z)
      if (j && i) {
        const b = j * n + i
        indices.push(b - n - 1, b - 1, b, b - n - 1, b, b - n)
      }
    })
  })
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

export type Profile = { w: number; h: number; l: number; wing: number; kit: number; accent: string }
export function sportsCar() {
  const root = new T.Group(),
    body = new T.Group(),
    wheels: T.Group[] = []
  scene.add(root)
  root.userData.semantic = 3
  root.add(body)
  function mesh(parent: T.Object3D, geo: T.BufferGeometry, mat: T.Material, x = 0, y = 0, z = 0) {
    const m = new T.Mesh(geo, mat)
    m.position.set(x, y, z)
    m.castShadow = true
    m.receiveShadow = true
    parent.add(m)
    return m
  }
  function box(
    mat: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r = 0.025,
    parent: T.Object3D = body,
  ) {
    return mesh(parent, new RoundedBoxGeometry(w, h, d, Math.min(w, h, d) < 0.095 ? 1 : 2, r), mat, x, y, z)
  }
  mesh(body, bodySurface(), paint)
  const coupe = new T.Group(),
    touring = new T.Group()
  coupe.name = 'GT'
  touring.name = 'Touring'
  body.add(coupe, touring)
  mesh(coupe, bodySurface(true), glass)
  box(dark, 0, 1.366, 0.12, 1.2, 0.048, 0.75, 0.023, coupe)
  mesh(touring, bodySurface(true, true, true), glass)
  // Panoramic roof, rails, swept D-pillars, tailgate lip and split rear doors.
  box(paint, 0, 1.478, 1.603, 1.46, 0.06, 0.262, 0.028, touring).rotation.x = 0.135
  box(dark, 0, 1.453, 1.726, 1.39, 0.03, 0.06, 0.012, touring)
  box(red, 0, 1.465, 1.756, 0.78, 0.021, 0.018, 0.008, touring)
  box(dark, 0.077, 1.026, 2.039, 0.605, 0.032, 0.038, 0.013, touring).rotation.z = 0.075
  for (const side of [-1, 1]) {
    box(paint, side * 0.675, 1.173, -0.786, 0.081, 0.082, 1.165, 0.034, touring).rotation.x = -0.674
    box(paint, side * 0.692, 1.478, 0.595, 0.086, 0.077, 1.896, 0.033, touring)
    box(paint, side * 0.746, 1.181, 1.819, 0.128, 0.12, 0.798, 0.043, touring).rotation.x = 0.838
    box(dark, side * 0.783, 1.128, 0.22, 0.064, 0.69, 0.116, 0.019, touring).rotation.z = side * 0.301
    box(dark, side * 0.796, 1.138, 1.179, 0.064, 0.643, 0.073, 0.021, touring).rotation.z = side * 0.322
    box(alloy, side * 0.57, 1.584, 0.632, 0.047, 0.051, 1.637, 0.023, touring)
    for (const z of [-0.15, 0.42, 1.413]) box(dark, side * 0.57, 1.523, z, 0.064, 0.113, 0.125, 0.026, touring)
    box(alloy, side * 0.871, 0.875, 0.372, 0.026, 0.031, 2.755, 0.012, touring)
    box(dark, side * 0.95, 0.695, -0.174, 0.038, 0.044, 0.193, 0.019, touring)
    box(tire, side * 0.95, 0.543, 0.087, 0.017, 0.481, 0.014, 0.004, touring)
  }
  box(paint, 0, 0.54, 2.167, 1.875, 0.61, 0.178, 0.085)
  box(paint, 0, 0.455, -2.178, 1.78, 0.4, 0.18, 0.09)
  box(dark, 0, 0.746, 2.241, 1.805, 0.206, 0.052, 0.026)
  box(red, 0, 0.79, 2.271, 1.77, 0.024, 0.024, 0.009)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 7; i++)
      box(red, side * (0.528 + i * 0.041), 0.71 + i * 0.0025, 2.28, 0.019, 0.042, 0.014, 0.004).rotation.z =
        -side * 0.31
  }
  box(dark, 0, 0.29, 2.194, 1.79, 0.23, 0.19, 0.08)
  box(dark, 0, 0.172, 2.18, 1.71, 0.065, 0.26, 0.03)
  box(dark, 0, 0.381, -2.256, 1.37, 0.24, 0.113, 0.06)
  box(dark, 0, 0.202, -2.204, 1.87, 0.07, 0.26)
  box(dark, 0, 0.937, 2.104, 1.88, 0.05, 0.17)
  for (let i = -3; i <= 3; i++) box(dark, i * 0.15, 0.223, 2.278, 0.024, 0.164, 0.14)
  for (const side of [-1, 1]) {
    box(red, side * 0.704, 0.735, 2.277, 0.34, 0.039, 0.03)
    box(red, side * 0.862, 0.765, 2.28, 0.049, 0.092, 0.025).rotation.z = side * 0.35
    box(white, side * 0.704, 0.622, -2.265, 0.37, 0.053, 0.063).rotation.z = -side * 0.14
    box(paint, side * 0.99, 0.91, -0.65, 0.23, 0.105, 0.173, 0.049)
    box(dark, side * 0.927, 0.856, -0.67, 0.18, 0.073, 0.09)
    box(dark, side * 0.972, 0.218, 0, 0.104, 0.157, 2.31)
    box(dark, side * 0.945, 0.696, 0.42, 0.04, 0.045, 0.24)
    box(paint, side * 0.713, 1.13, 1.065, 0.114, 0.077, 1.48, 0.03, coupe).rotation.x = 0.366
    box(paint, side * 0.685, 1.083, -0.745, 0.08, 0.067, 1.04, 0.024, coupe).rotation.x = -0.604
    box(dark, side * 0.787, 1.075, 0.376, 0.058, 0.528, 0.083, 0.025, coupe).rotation.z = side * 0.36
    // Close-range details share the same material batches as the body and traffic prototypes.
    const seam = (points: number[][], radius: number, material: T.Material, parent = body) => {
      const path = new T.CatmullRomCurve3(points.map(([x, y, z]) => new T.Vector3(side * x, y, z)))
      mesh(parent, new T.TubeGeometry(path, points.length * 2, radius, 5, false), material)
    }
    seam(
      [
        [0.968, 0.786, -0.847],
        [0.96, 0.55, -0.796],
        [0.948, 0.317, -0.738],
        [0.924, 0.267, -0.633],
        [0.907, 0.257, -0.23],
        [0.919, 0.26, 0.407],
        [0.948, 0.31, 0.681],
        [0.962, 0.551, 0.726],
        [0.975, 0.82, 0.728],
      ],
      0.007,
      tire,
      coupe,
    )
    seam(
      [
        [0.869, 0.803, -1.11],
        [0.858, 0.812, -0.44],
        [0.87, 0.826, 0.28],
        [0.878, 0.85, 1.02],
        [0.854, 0.895, 1.76],
      ],
      0.01,
      alloy,
      coupe,
    )
    seam(
      [
        [0.58, 0.798, -1.94],
        [0.609, 0.861, -1.56],
        [0.631, 0.88, -1.3],
        [0.653, 0.868, -0.96],
      ],
      0.0065,
      dark,
    )
    box(alloy, side * 0.974, 0.713, 0.419, 0.014, 0.011, 0.18, 0.004)
    box(alloy, side * 0.998, 0.91, -0.562, 0.173, 0.07, 0.013, 0.006)
    box(dark, side * 0.734, 0.632, -2.25, 0.42, 0.115, 0.06, 0.03).rotation.z = -side * 0.13
    for (let lens = 0; lens < 3; lens++) {
      const lamp = mesh(
        body,
        new T.CylinderGeometry(0.031, 0.026, 0.024, 12),
        white,
        side * (0.674 + 0.086 * lens),
        0.641 + 0.009 * lens,
        -2.293,
      )
      lamp.rotation.x = Math.PI / 2
    }
    box(dark, side * 0.716, 0.382, -2.223, 0.289, 0.242, 0.084, 0.025)
    for (let n = 0; n < 3; n++) box(alloy, side * 0.73, 0.319 + 0.051 * n, -2.27, 0.206, 0.009, 0.018, 0.003)
    box(red, side * 0.809, 0.344, 2.289, 0.135, 0.016, 0.019, 0.004)
    const pipe = mesh(body, new T.CylinderGeometry(0.099, 0.094, 0.18, 24), alloy, side * 0.693, 0.301, 2.262)
    pipe.rotation.x = Math.PI / 2
    mesh(body, new T.CircleGeometry(0.079, 24), tire, side * 0.693, 0.301, 2.355)
    for (const z of [-1.39, 1.4]) {
      const lip = new T.CatmullRomCurve3(
        Array.from({ length: 22 }, (_, k) => {
          const a = -0.39 + (k * (Math.PI + 0.78)) / 21
          return new T.Vector3(
            side * (0.993 - 0.04 * Math.cos(a) ** 2),
            0.395 + Math.sin(a) * 0.392,
            z + Math.cos(a) * 0.399,
          )
        }),
      )
      mesh(body, new T.TubeGeometry(lip, 26, 0.016, 7, false), dark)
      const wheel = new T.Group()
      wheel.position.set(side * 0.91, 0.395, z)
      root.add(wheel)
      wheels.push(wheel)
      mesh(wheel, new T.CylinderGeometry(0.365, 0.365, 0.252, 36), tire).rotation.z = Math.PI / 2
      mesh(wheel, new T.CylinderGeometry(0.272, 0.272, 0.264, 36), dark).rotation.z = Math.PI / 2
      mesh(wheel, new T.TorusGeometry(0.257, 0.017, 8, 36), alloy, side * 0.139, 0, 0).rotation.y = Math.PI / 2
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5
        box(
          alloy,
          side * 0.143,
          0.144 * Math.cos(a),
          0.144 * Math.sin(a),
          0.023,
          0.228,
          0.032,
          0.01,
          wheel,
        ).rotation.x = a + 0.14
      }
      for (let n = 0; n < 5; n++) {
        const a = n * Math.PI * 0.4
        mesh(
          wheel,
          new T.CylinderGeometry(0.011, 0.011, 0.018, 7),
          alloy,
          side * 0.153,
          0.04 * Math.cos(a),
          0.04 * Math.sin(a),
        ).rotation.z = Math.PI / 2
      }
      mesh(wheel, new T.CylinderGeometry(0.059, 0.059, 0.302, 20), dark).rotation.z = Math.PI / 2
    }
  }
  // Instrument binnacle, seat bolsters and steering column.
  const cabin = new T.Group()
  root.add(cabin)
  const leather = new T.MeshStandardMaterial({ color: 0x242933, roughness: 0.66 })
  const headrests: T.Mesh[] = []
  for (const side of [-1, 1]) {
    box(leather, side * 0.35, 0.835, 0.32, 0.46, 0.16, 0.48, 0.07, cabin)
    box(leather, side * 0.35, 0.99, 0.48, 0.46, 0.45, 0.14, 0.07, cabin).rotation.x = -0.16
    headrests.push(box(leather, side * 0.35, 1.22, 0.52, 0.27, 0.19, 0.12, 0.04, cabin))
    for (const z of [-1.39, 1.4]) {
      mesh(body, new T.CylinderGeometry(0.218, 0.218, 0.014, 32), alloy, side * 1.043, 0.395, z).rotation.z =
        Math.PI / 2
      box(red, side * 1.05, 0.41, z + 0.17, 0.029, 0.183, 0.07, 0.016)
    }
    box(dark, side * 0.33, 0.877, -1, 0.54, 0.02, 0.026).rotation.y = 0.18
    for (const z of [-0.81, 0.76]) box(tire, side * 0.947, 0.556, z, 0.017, 0.426, 0.014, 0.004)
  }
  box(leather, 0, 0.831, -0.61, 1.51, 0.15, 0.48, 0.062, cabin)
  box(alloy, 0, 0.877, -0.364, 1.39, 0.012, 0.012, 0.005, cabin)
  const steering = new T.Group()
  steering.position.set(-0.34, 0.88, -0.345)
  cabin.add(steering)
  mesh(steering, new T.TorusGeometry(0.149, 0.017, 12, 42), tire)
  box(dark, 0, 0, 0, 0.295, 0.034, 0.029, 0.012, steering)
  box(alloy, 0, -0.073, 0.002, 0.035, 0.143, 0.018, 0.007, steering)
  box(alloy, 0, 0.147, 0.003, 0.019, 0.036, 0.036, 0.008, steering)
  box(leather, 0, 0, 0.01, 0.11, 0.079, 0.057, 0.022, steering)
  box(badge, 0, 0.012, 0.041, 0.037, 0.009, 0.004, 0.002, steering)
  // Place the instrument face above the rim from the driver's eye point.
  const binnacle = new T.Group()
  cabin.add(binnacle)
  box(leather, -0.34, 0.961, -0.704, 0.404, 0.187, 0.129, 0.041, binnacle)
  box(tire, -0.34, 1.021, -0.649, 0.367, 0.137, 0.04, 0.019, binnacle)
  box(dark, -0.34, 1.087, -0.665, 0.408, 0.014, 0.132, 0.007, binnacle)
  for (const x of [-0.664, 0.035, 0.224]) {
    box(dark, x, 0.87, -0.389, 0.173, 0.063, 0.071, 0.018, binnacle)
    for (const y of [0.856, 0.871, 0.886]) box(alloy, x, y, -0.349, 0.143, 0.003, 0.012, 0.0015, binnacle)
  }
  box(leather, 0, 0.831, -0.612, 1.68, 0.16, 0.488, 0.059, binnacle)
  box(dark, 0, 0.919, -0.754, 1.46, 0.018, 0.112, 0.009, binnacle)
  for (const x of [-0.632, 0.055, 0.226]) box(tire, x, 0.929, -0.75, 0.122, 0.004, 0.068, 0.002, binnacle)
  const warm = new T.MeshBasicMaterial({ color: 0xe8ac68 })
  box(warm, 0, 0.817, -0.359, 1.477, 0.005, 0.008, 0.002, binnacle)
  for (const side of [-1, 1]) {
    box(leather, side * 0.826, 0.741, 0.009, 0.12, 0.312, 1.65, 0.05, binnacle)
    box(dark, side * 0.769, 0.887, 0.017, 0.05, 0.048, 1.43, 0.018, binnacle)
    box(warm, side * 0.747, 0.875, 0.04, 0.008, 0.006, 1.24, 0.002, binnacle)
    box(leather, side * 0.833, 0.858, -0.74, 0.13, 0.114, 0.84, 0.032, binnacle)
  }
  const cluster = canvas(512, 168),
    meter = map(cluster)
  mesh(
    binnacle,
    new T.PlaneGeometry(0.337, 0.109),
    new T.MeshBasicMaterial({ map: meter }),
    -0.34,
    1.022,
    -0.627,
  )
  const plate = canvas(1024, 264)
  plate.scale(2, 2)
  plate.fillStyle = '#1749a2'
  plate.fillRect(0, 0, 512, 132)
  plate.strokeStyle = 'white'
  plate.lineWidth = 5
  plate.strokeRect(6, 6, 500, 120)
  plate.fillStyle = '#fff'
  plate.textAlign = 'center'
  plate.font = 'bold 94px sans-serif'
  plate.fillText('湘A·X0521', 256, 100, 480)
  box(dark, 0, 0.52, 2.269, 0.53, 0.183, 0.04)
  const registration = new T.MeshBasicMaterial({ map: map(plate) })
  mesh(body, new T.PlaneGeometry(0.486, 0.143), registration, 0, 0.52, 2.292)
  mesh(body, new T.PlaneGeometry(0.486, 0.143), registration, 0, 0.38, -2.319).rotation.y = Math.PI
  for (let i = -1; i <= 1; i++)
    box(badge, i * 0.036, 0.717, 2.278, 0.015, 0.054, 0.01, 0.003).rotation.z = -0.45
  const shadow = mesh(root, new T.PlaneGeometry(3.94, 6.9), shadowMat, 0, 0.066, 0)
  shadow.rotation.x = -Math.PI / 2
  shadow.castShadow = false
  const beam = new T.SpotLight(0xe4efff, 105, 34, 0.54, 0.49, 1.45)
  beam.position.set(0, 0.76, -2.21)
  beam.target.position.set(0, 0.12, -11)
  root.add(beam, beam.target)
  const stop = new T.PointLight(0xff1a03, 2, 4)
  stop.position.set(0, 0.56, 2.41)
  root.add(stop)
  // Shared passenger fleet trim is merged before instancing, including on taxis.
  if (coach)
    for (const side of [-1, 1]) {
      box(alloy, side * 0.255, 0.518, 2.292, 0.009, 0.16, 0.012, 0.003)
      box(alloy, side * 0.674, 0.387, 2.283, 0.328, 0.014, 0.017, 0.005)
      box(dark, side * 0.677, 0.294, 2.295, 0.274, 0.109, 0.038, 0.021)
      box(alloy, side * 0.677, 0.294, 2.317, 0.228, 0.077, 0.012, 0.006)
      box(tire, side * 0.677, 0.294, 2.325, 0.207, 0.059, 0.009, 0.004)
      for (const y of [0.289, 0.347, 0.405, 0.463])
        box(alloy, side * 0.294, y, -2.315, 0.578, 0.005, 0.008, 0.002)
      box(dark, side * 0.946, 0.609, 1.99, 0.009, 0.215, 0.016, 0.003)
      box(red, side * 0.881, 0.428, 2.26, 0.021, 0.116, 0.012, 0.004)
    }
  // Static pieces share a single vertex buffer per material, per rotating assembly.
  binnacle.visible = false
  for (const part of [body, coupe, touring, binnacle, ...wheels]) {
    const batches = new Map<T.Material, T.BufferGeometry[]>()
    for (const piece of [...part.children]) {
      if (!(piece instanceof T.Mesh)) continue
      piece.updateMatrix()
      const geo: T.BufferGeometry = piece.geometry.index ? piece.geometry.toNonIndexed() : piece.geometry
      geo.applyMatrix4(piece.matrix)
      if (!geo.attributes.uv)
        geo.setAttribute('uv', new T.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2))
      if (!batches.has(piece.material)) batches.set(piece.material, [])
      batches.get(piece.material)!.push(geo)
      part.remove(piece)
    }
    for (const [material, geos] of batches) mesh(part, mergeGeometries(geos), material)
  }
  const taxi = box(new T.MeshBasicMaterial({ color: 0xffda64 }), 0, 1.46, 0.12, 0.66, 0.185, 0.24, 0.06)
  const roof = canvas(256, 64)
  roof.fillStyle = '#ffd652'
  roof.fillRect(0, 0, 256, 64)
  roof.fillStyle = '#123638'
  roof.font = '900 48px Arial'
  roof.fillText('T A X I', 47, 50)
  mesh(taxi, new T.PlaneGeometry(0.53, 0.14), new T.MeshBasicMaterial({ map: map(roof) }), 0, 0, 0.123)
  const accent = new T.MeshPhysicalMaterial({ color: 0xf6bb4e, metalness: 0.62, roughness: 0.29 })
  const standard = [...body.children]
  const originalWheels = wheels.map((w) => [...w.children])
  const kits = new Map<number, { shell: ReturnType<typeof coachwork>; rims: T.Group[] }>()
  function selectShape(a?: Profile) {
    for (const part of standard) part.visible = !a
    for (const list of originalWheels) for (const part of list) part.visible = !a
    if (a) {
      accent.color.set(a.accent)
      if (!kits.has(a.kit)) {
        const shell = coachwork(a, paint, accent, white, red, registration)
        body.add(shell)
        const left = forged(a.kit, -1, accent),
          right = forged(a.kit, 1, accent)
        const rims = [left, left.clone(), right, right.clone()]
        for (const [i, w] of wheels.entries()) w.add(rims[i])
        kits.set(a.kit, { shell, rims })
      }
    }
    for (const [i, set] of kits) {
      set.shell.visible = i === a?.kit
      for (const rim of set.rims) rim.visible = i === a?.kit
    }
  }
  return {
    door(k: number) {
      const open = T.MathUtils.smoothstep(k, 0, 0.31) * (1 - T.MathUtils.smoothstep(k, 0.73, 1))
      for (const { shell } of kits.values()) if (shell.visible) shell.door.rotation.y = -1.23 * open
    },
    roofs: [coupe, touring],
    style(v: { taxi: boolean; paint: string; estate?: boolean; profile?: Profile }) {
      const a =
        v.profile ?? (v.taxi || v.estate ? undefined : { w: 1, h: 1, l: 1, kit: 0, wing: 0, accent: '#ef8125' })
      selectShape(a)
      for (const head of headrests)
        head.position.y = a?.kit === 6 || a?.kit === 1 || a?.kit === 9 ? 1.034 : a ? 1.13 : 1.22
      root.scale.set(a?.w ?? 1, a?.h ?? 1, a?.l ?? 1)
      touring.visible = v.taxi || !!v.estate
      coupe.visible = !touring.visible && !a
      taxi.position.y = 1.641
      taxi.visible = v.taxi
      paint.color.set(v.paint)
    },
    root,
    body,
    wheels,
    taxi,
    paint,
    beam,
    white,
    red,
    registration,
    update(
      dt: number,
      speed: number,
      steer: number,
      brake: boolean,
      ride: ReturnType<typeof suspension>['pose'],
      inCabin = false,
    ) {
      paint.roughness = (coach?.rough ?? 0.27) - wet.value * 0.1
      binnacle.visible = inCabin
      steering.rotation.z = -steer * 1.85
      const reading = String(Math.round(Math.abs(speed) * 3.6)).padStart(3, '0')
      if (inCabin && cluster.canvas.dataset.v !== reading + String(speed < -0.2)) {
        cluster.canvas.dataset.v = reading + String(speed < -0.2)
        cluster.fillStyle = '#060d17'
        cluster.fillRect(0, 0, 512, 168)
        cluster.font = 'bold 80px sans-serif'
        cluster.fillStyle = '#b0f8ef'
        cluster.fillText(reading, 152, 108)
        cluster.font = '28px sans-serif'
        cluster.fillText('km/h', 303, 108)
        cluster.fillStyle = '#6d919a'
        for (let j = 0; j <= 22; j++) cluster.fillRect(20 + j * 21, 15, 3, j % 4 ? 9 : 16)
        cluster.fillRect(20, 132, 475, 6)
        cluster.font = 'bold 44px sans-serif'
        cluster.fillStyle = '#ffb55e'
        cluster.fillText(speed < -0.2 ? 'R' : 'D' + Math.min(6, 1 + Math.floor(Number(reading) / 26)), 53, 98)
        cluster.fillRect(19, 132, Math.min(475, Math.abs(speed) * 11 + 14), 6)
        meter.needsUpdate = true
      }
      const blend = 1 - Math.exp(-dt * 19)
      body.position.y += (ride.heave - body.position.y) * blend
      body.rotation.z += (ride.roll - body.rotation.z) * blend
      body.rotation.x += (ride.pitch - body.rotation.x) * blend
      cabin.position.copy(body.position)
      cabin.quaternion.copy(body.quaternion)
      wheels.forEach((w, i) => {
        w.position.y += (0.395 + ride.corners[i].road - w.position.y) * blend
        w.rotation.order = 'YXZ'
        w.rotation.x -= (speed * dt) / 0.365
        w.rotation.y = i % 2 === 0 ? -steer * 0.38 : 0
      })
      red.color.setRGB(brake ? 12 : 3, 0.015, 0.009)
      stop.intensity = brake ? 2.4 : 0.44
    },
  }
}
