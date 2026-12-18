export const H = 1 / 60
export class FixedStep {
  remainder = 0
  dropped = 0
  advance(delta: number, tick: () => void) {
    // Limit catch-up after a stall; never pass a large time step to Rapier.
    const bounded = Math.min(0.25, Math.max(0, delta))
    this.dropped += Math.max(0, delta - bounded)
    this.remainder += bounded
    while (this.remainder >= H - 1e-10) {
      tick()
      this.remainder -= H
    }
    return Math.max(0, this.remainder / H)
  }
}
export function interpolateAngle(a: number, b: number, f: number) {
  return a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * f
}
