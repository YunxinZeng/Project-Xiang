import { gait } from './gait.ts'
import type { Tile, Pt } from '../geo/geo.ts'
import { clamp } from '../geo/geo.ts'
import type { RigidBody, Collider, ColliderDesc } from '@dimforge/rapier3d-compat'
import { suspension } from './suspension.ts'
import { H } from './step.ts'
export const bits = { terrain: 1, vehicle: 2, person: 4, street: 8 }
const mask = (g: number, filter = 15) => (g << 16) | filter
const identity = { x: 0, y: 0, z: 0, w: 1 }
export type Control = { throttle: number; turn: number; brake: boolean; service?: boolean }
export async function makeWorld(tiles: Tile[]) {
  const { default: R } = await import('@dimforge/rapier3d-compat')
  await R.init()
  const world = new R.World({ x: 0, y: 0, z: 0 }),
    events = new R.EventQueue(true)
  world.timestep = H
  world.integrationParameters.maxCcdSubsteps = 5
  world.integrationParameters.numSolverIterations = 7
  const fixed = (desc: ColliderDesc) => world.createCollider(desc.setCollisionGroups(mask(bits.terrain, 6)))
  const floor = fixed(R.ColliderDesc.cuboid(1050, 0.1, 1050).setTranslation(0, -0.1, 0))
  const controller = world.createCharacterController(0.014)
  controller.enableAutostep(0.27, 0.18, false)
  controller.enableSnapToGround(0.32)
  controller.setMaxSlopeClimbAngle(Math.PI / 4)
  controller.setApplyImpulsesToDynamicBodies(false)
  const stagger = new Map<number, number>()
  const emergency = new Map<number, number>()
  const people = new Set<number>()
  let elapsed = 0,
    interlock = 0
  let vertical = 0,
    grounded = true,
    jumpHeld = false
  const previous = { x: 0, z: 0, yaw: 0 }
  function movePerson(rigid: RigidBody, col: Collider, x: number, z: number) {
    const m = rigid.linvel()
    const recovery = stagger.get(rigid.handle) ?? 0
    const hit = elapsed < recovery
    if (hit) {
      x = m.x * 0.895
      z = m.z * 0.895
    }
    controller.computeColliderMovement(
      col,
      { x: x * H, y: rigid === body ? Math.min(0.11, vertical * H) : -0.001, z: z * H },
      R.QueryFilterFlags.ONLY_FIXED,
      mask(bits.person, 9),
    )
    const d = controller.computedMovement()
    if (rigid === body) {
      grounded = controller.computedGrounded() && vertical <= 0
      if (grounded || (vertical > 0 && d.y < vertical * H - 0.002)) vertical = 0
    }
    rigid.setLinvel({ x: d.x / H, y: Math.max((0.815 - rigid.translation().y) / H, d.y / H), z: d.z / H }, true)
    return hit
  }
  for (const { blocks } of tiles) {
    const vertices: number[] = [],
      faces: number[] = []
    for (const { p, h } of blocks) {
      const base = vertices.length / 3
      for (const [x, z] of p) vertices.push(x, -0.2, z, x, h, z)
      for (let i = 0; i < p.length; i++) {
        const a = base + i * 2,
          b = base + ((i + 1) % p.length) * 2
        faces.push(a, a + 1, b, b, a + 1, b + 1)
      }
    }
    if (faces.length)
      fixed(R.ColliderDesc.trimesh(new Float32Array(vertices), new Uint32Array(faces)).setFriction(0.22))
  }
  for (const side of [-1, 1]) {
    fixed(R.ColliderDesc.cuboid(1, 3, 1100).setTranslation(1040 * side, 1, 0))
    fixed(R.ColliderDesc.cuboid(1100, 3, 1).setTranslation(0, 1, 1040 * side))
  }
  const body = world.createRigidBody(
    R.RigidBodyDesc.dynamic()
      .enabledTranslations(true, false, true)
      .enabledRotations(false, true, false)
      .setCcdEnabled(true),
  )
  const car = world.createCollider(
    R.ColliderDesc.roundCuboid(0.927, 0.51, 2.22, 0.08)
      .setCollisionGroups(mask(bits.vehicle))
      .setMass(1480)
      .setRestitution(0.09)
      .setFriction(0.26)
      .setActiveEvents(R.ActiveEvents.COLLISION_EVENTS),
    body,
  )
  const foot = world.createCollider(
    R.ColliderDesc.capsule(0.48, 0.32)
      .setCollisionGroups(mask(bits.person))
      .setMass(74)
      .setActiveEvents(R.ActiveEvents.COLLISION_EVENTS),
    body,
  )
  foot.setEnabled(false)
  const springs = suspension()
  const state = {
    stride: gait(),
    suspension: springs.pose,
    gear: 1,
    shiftTime: 0,
    x: 0,
    z: 0,
    yaw: 0,
    speed: 0,
    turn: 0,
    hits: 0,
    walk: false,
    bike: false,
    y: 0.82,
    impact: 0,
    damage: 0,
    pedHits: 0,
    model: 0,
    boost: 0,
    crouch: false,
    airborne: false,
    accel: 8.6,
    top: 39,
  }
  function setPose(p: Pt, yaw: number, walk = false, level = 0) {
    vertical = 0
    grounded = true
    jumpHeld = false
    springs.reset()
    state.stride.reset()
    state.gear = 1
    state.shiftTime = 0
    state.airborne = false
    state.y = level + 0.82
    car.setEnabled(!walk)
    if (state.crouch) {
      foot.setHalfHeight(0.48)
      foot.setTranslationWrtParent({ x: 0, y: 0, z: 0 })
    }
    state.crouch = false
    foot.setEnabled(walk)
    state.walk = walk
    body.setEnabledTranslations(true, walk, true, true)
    stagger.delete(body.handle)
    interlock = 0
    Object.assign(previous, { x: p[0], z: p[1], yaw })
    body.setTranslation({ x: p[0], y: state.y, z: p[1] }, true)
    body.setRotation({ x: 0, y: -Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }, true)
    body.setLinvel({ x: 0, y: 0, z: 0 }, true)
    body.setAngvel({ x: 0, y: 0, z: 0 }, true)
    Object.assign(state, { x: p[0], z: p[1], yaw, turn: 0, speed: 0 })
  }
  function tick(control: Control, wet: number, heading: number, sprint: boolean) {
    elapsed += H
    state.boost = Math.max(0, state.boost - H)
    Object.assign(previous, { x: state.x, z: state.z, yaw: state.yaw })
    state.impact = 0
    let { yaw, walk } = state
    const { turn } = control,
      throttle = elapsed < interlock || control.service ? 0 : control.throttle,
      brake = control.brake || elapsed < interlock,
      dt = world.timestep
    const s = Math.sin(yaw),
      c = Math.cos(yaw),
      v = body.linvel()
    let speed = v.x * s - v.z * c,
      side = v.x * c + v.z * s
    let omega = 0
    if (walk) {
      if (brake && !jumpHeld && grounded && !state.crouch) vertical = 5.2
      jumpHeld = brake
      vertical = Math.max(-24, vertical - H * 13)
      state.airborne = !grounded
      const l =
        (state.crouch ? 1.12 : sprint ? (state.boost ? 7.5 : 5.9) : 2.32) /
        Math.max(1, Math.hypot(throttle, turn))
      const dx = Math.sin(heading) * throttle + Math.cos(heading) * turn,
        dz = -Math.cos(heading) * throttle + Math.sin(heading) * turn
      if (dx || dz) yaw = Math.atan2(dx, -dz)
      movePerson(body, foot, dx * l, dz * l)
    } else {
      state.turn += (turn - state.turn) * 0.14
      const accelerate = throttle * speed < 0 ? 13 : throttle < 0 ? 5.4 : state.bike ? 3.45 : state.accel
      const gear = Math.min(6, 1 + Math.floor((Math.abs(speed) * 3.6) / 26))
      if (gear !== state.gear) {
        state.gear = gear
        state.shiftTime = 0.11
      }
      state.shiftTime = Math.max(0, state.shiftTime - H)
      const pull = accelerate * throttle * (state.shiftTime && speed * throttle > 0 ? 0.56 : 1)
      springs.step(
        pull - (brake || control.service ? Math.sign(speed) * 14 : 0),
        speed * body.angvel().y * -1,
        (x, z) => {
          const hit = world.castRay(
            new R.Ray(
              { x: state.x + c * x - s * z, y: 0.35, z: state.z + s * x + c * z },
              { x: 0, y: -1, z: 0 },
            ),
            0.58,
            true,
            R.QueryFilterFlags.ONLY_FIXED,
            undefined,
            undefined,
            body,
          )
          return hit?.timeOfImpact ? 0.35 - hit.timeOfImpact : 0
        },
      )
      speed += dt * pull * springs.pose.grip
      const drag = (0.43 + 0.0064 * speed * speed + (brake || control.service ? 14 : 0)) * dt
      speed = clamp(
        Math.sign(speed) * Math.max(0, Math.abs(speed) - drag),
        state.bike ? -1.4 : -10,
        state.bike ? 6.9 : state.top * (1 - state.damage * 0.004),
      )
      const steering = (0.55 * state.turn) / (1 + Math.abs(speed) * 0.062)
      omega = clamp((speed * Math.tan(steering)) / (state.bike ? 1.27 : 2.72), -1.44, 1.44) * (brake ? 1.26 : 1)
      side *= Math.exp(-dt * (brake ? 2.6 : 14 - 5.1 * wet) * springs.pose.grip)
      body.setLinvel({ x: s * speed + c * side, y: 0, z: -c * speed + s * side }, true)
    }
    body.setAngvel({ x: 0, y: -omega, z: 0 }, true)
    world.step(events)
    events.drainCollisionEvents((a, b, started) => {
      if (!started) return
      const left = world.getCollider(a),
        right = world.getCollider(b)
      if (!left || !right || left === floor || right === floor) return
      const A = left.parent(),
        B = right.parent()
      const involved = A === body || B === body
      const actor = A === body ? B : A
      const ped = !walk && actor && people.has(actor.handle)
      if (involved) {
        state.hits++
        state.impact = Math.abs(speed)
        if (ped) {
          state.pedHits++
          interlock = elapsed + 1.25
        }
        if (!walk && !state.bike && Math.abs(speed) > 2)
          state.damage = clamp(state.damage + (Math.abs(speed) - 2) * 0.62, 0, 100)
      }
      for (const [one, other] of [
        [A, B],
        [B, A],
      ]) {
        if (
          one &&
          other &&
          (people.has(one.handle) || (one === body && walk)) &&
          !people.has(other.handle) &&
          !(other === body && walk)
        ) {
          stagger.set(one.handle, elapsed + 0.46)
          // Cut traction on the striking body, including AI traffic. Preserve lateral response.
          emergency.set(other.handle, elapsed + 1.25)
          const v = other.linvel()
          const scale = Math.min(1, 3.5 / Math.max(0.001, Math.hypot(v.x, v.z)))
          other.setLinvel({ x: v.x * scale, y: v.y, z: v.z * scale }, true)
        }
      }
    })
    const q = body.rotation(),
      p = body.translation(),
      vel = body.linvel()
    if (walk) state.stride.advance(H, Math.hypot(p.x - state.x, p.z - state.z), state.airborne, state.crouch)
    if (!walk) yaw = -2 * Math.atan2(q.y, q.w)
    Object.assign(state, {
      x: p.x,
      z: p.z,
      y: p.y,
      yaw,
      speed: walk ? Math.hypot(vel.x, vel.z) : vel.x * Math.sin(yaw) - vel.z * Math.cos(yaw),
    })
  }
  function cameraRange(x: number, z: number, y: number, dx: number, dz: number, dy: number, l: number) {
    const hit = world.castShape(
      { x, y, z },
      identity,
      { x: dx, y: dy, z: dz },
      new R.Ball(0.23),
      0.03,
      l,
      true,
      undefined,
      undefined,
      undefined,
      body,
    )
    return hit ? Math.max(0.04, hit.time_of_impact - 0.06) : l
  }
  function npc(ped = false) {
    const rigid = world.createRigidBody(
      R.RigidBodyDesc.dynamic()
        .enabledTranslations(true, ped, true)
        .enabledRotations(false, !ped, false)
        .setCcdEnabled(true)
        .setEnabled(false),
    )
    const shape = ped ? R.ColliderDesc.capsule(0.49, 0.32) : R.ColliderDesc.roundCuboid(0.947, 0.55, 2.24, 0.06)
    if (ped) people.add(rigid.handle)
    const col = world.createCollider(
      shape
        .setCollisionGroups(mask(ped ? bits.person : bits.vehicle))
        .setMass(ped ? 74 : 1450)
        .setFriction(0.22)
        .setActiveEvents(R.ActiveEvents.COLLISION_EVENTS),
      rigid,
    )
    function spawn([x, z]: Pt, yaw = 0) {
      rigid.setEnabled(true)
      rigid.setTranslation({ x, y: ped ? 0.835 : 0.77, z }, true)
      rigid.setRotation({ x: 0, y: -Math.sin(yaw * 0.5), z: 0, w: Math.cos(yaw * 0.5) }, true)
      rigid.setLinvel({ x: 0, y: 0, z: 0 }, true)
      rigid.setAngvel({ x: 0, y: 0, z: 0 }, true)
      stagger.delete(rigid.handle)
      emergency.delete(rigid.handle)
    }
    function drive(v: number, heading: number) {
      if (elapsed < (emergency.get(rigid.handle) ?? 0)) v = 0
      const q = rigid.rotation(),
        a = -2 * Math.atan2(q.y, q.w),
        err = heading - a
      rigid.setAngvel(
        { x: 0, y: -clamp(Math.atan2(Math.sin(err), Math.cos(err)) * 5, -1.65, 1.65), z: 0 },
        true,
      )
      rigid.setLinvel({ x: v * Math.sin(a), y: 0, z: -v * Math.cos(a) }, true)
    }
    return { rigid, col, spawn, drive, move: (x: number, z: number) => movePerson(rigid, col, x, z) }
  }
  const bumper = new R.Cuboid(1.01, 0.46, 0.35)
  function ahead(rigid: RigidBody, dx: number, dz: number, l: number) {
    const p = rigid.translation()
    const result = world.castShape(
      { x: p.x + dx * 1.95, y: 0.81, z: p.z + dz * 1.95 },
      rigid.rotation(),
      { x: dx, y: 0, z: dz },
      bumper,
      0,
      l,
      true,
      undefined,
      undefined,
      undefined,
      rigid,
      (c) => c !== floor,
    )
    return result?.time_of_impact ?? Infinity
  }
  function obstacle(x: number, z: number, w: number, d: number, yaw = 0, height = 1.88, base = -0.1, tilt = 0) {
    const col = world.createCollider(
      R.ColliderDesc.cuboid(w / 2, height / 2, d / 2)
        .setCollisionGroups(mask(bits.street, 6))
        .setTranslation(x, base + height / 2, z)
        .setRotation({
          x: Math.sin(yaw / 2) * Math.sin(tilt / 2),
          y: Math.sin(yaw / 2) * Math.cos(tilt / 2),
          z: Math.cos(yaw / 2) * Math.sin(tilt / 2),
          w: Math.cos(yaw / 2) * Math.cos(tilt / 2),
        }),
    )
    return () => world.removeCollider(col, false)
  }
  world.step(events)
  function exitPoint(): Pt | undefined {
    for (const side of [-1, 1]) {
      const x = state.x + side * 1.78 * Math.cos(state.yaw),
        z = state.z + side * 1.78 * Math.sin(state.yaw)
      if (
        !world.castShape(
          { x: state.x, y: 0.85, z: state.z },
          identity,
          { x: x - state.x, y: 0, z: z - state.z },
          new R.Capsule(0.45, 0.34),
          0.01,
          1,
          true,
          undefined,
          undefined,
          undefined,
          body,
        )
      )
        return [x, z]
    }
  }
  return {
    safeApproach(at: Pt, yaw: number): Pt | undefined {
      for (const offset of [Math.PI / 2, -Math.PI / 2, 0, Math.PI, Math.PI / 4, -Math.PI / 4]) {
        const a = yaw + offset,
          x = at[0] + 2 * Math.sin(a),
          z = at[1] - 2 * Math.cos(a)
        if (
          !world.intersectionWithShape(
            { x, y: 0.84, z },
            identity,
            new R.Capsule(0.46, 0.34),
            undefined,
            undefined,
            undefined,
            body,
          )
        )
          return [x, z]
      }
    },
    rental(active: boolean) {
      if (active === state.bike) return
      car.setShape(
        active ? new R.RoundCuboid(0.275, 0.55, 0.825, 0.035) : new R.RoundCuboid(0.927, 0.51, 2.22, 0.08),
      )
      car.setMass(active ? 135 : 1480)
      state.bike = active
    },
    toggleCrouch() {
      if (!state.walk || state.airborne) return
      if (
        state.crouch &&
        world.intersectionWithShape(
          body.translation(),
          identity,
          new R.Capsule(0.48, 0.32),
          undefined,
          undefined,
          undefined,
          body,
        )
      )
        return
      state.crouch = !state.crouch
      foot.setHalfHeight(state.crouch ? 0.29 : 0.48)
      foot.setTranslationWrtParent({ x: 0, y: state.crouch ? -0.19 : 0, z: 0 })
    },
    parking(): Pt | undefined {
      const a = state.yaw,
        q = { x: 0, y: -Math.sin(a / 2), z: 0, w: Math.cos(a / 2) }
      for (const sign of [1, -1]) {
        const x = state.x + 2.65 * sign * Math.cos(a),
          z = state.z + 2.65 * sign * Math.sin(a)
        if (!world.intersectionWithShape({ x, y: 0.91, z }, q, new R.Cuboid(1.15, 0.8, 2.5))) return [x, z]
      }
    },
    exitPoint,
    state,
    setPose,
    tick,
    cameraRange,
    npc,
    world,
    events,
    obstacle,
    body,
    previous,
    ahead,
    floor,
  }
}
export type Simulation = Awaited<ReturnType<typeof makeWorld>>
