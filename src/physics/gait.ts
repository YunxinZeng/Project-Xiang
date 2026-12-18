// One gait clock for the first-person sound and the third-person skeleton.
// A quarter turn is the initial weight transfer, subsequent contacts are pi apart.
export function gait() {
  let phase = 0,
    serial = 0,
    air = 0,
    quiet = 0
  return {
    get phase() {
      return phase
    },
    get serial() {
      return serial
    },
    landing: false,
    intensity: 0,
    reset() {
      phase = air = quiet = 0
      this.landing = false
      this.intensity = 0
    },
    advance(dt: number, meters: number, inAir: boolean, duck: boolean) {
      quiet = Math.max(0, quiet - dt)
      if (inAir) {
        air += dt
        return
      }
      if (air > 0.16) {
        this.landing = true
        this.intensity = Math.min(1, air * 1.15)
        serial++
        quiet = 0.19
        phase = Math.PI / 2
      }
      air = 0
      const speed = meters / dt
      if (speed < 0.16 || speed > 8.5) return
      const pace = duck ? Math.min(1.73, speed / 0.62) : Math.min(speed / 0.88, 1.62 + 0.3 * speed, 3.52)
      const before = Math.floor(phase / Math.PI + 0.5)
      phase += pace * dt * Math.PI
      if (!quiet && before !== Math.floor(phase / Math.PI + 0.5)) {
        this.intensity = duck ? 0.19 : Math.min(1, 0.24 + speed * 0.132)
        serial++
        this.landing = false
        quiet = 0.205
      }
    },
  }
}
export type Gait = ReturnType<typeof gait>
