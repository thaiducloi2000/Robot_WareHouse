// Frame clock with a fixed-step accumulator, like Unity's Time.
export class Time {
  deltaTime = 0
  elapsed = 0
  // Fraction of a fixed step left in the accumulator, used to interpolate rendering.
  alpha = 0
  readonly fixedDeltaTime: number
  private readonly maxFrameSeconds: number
  private lastMs = -1
  private accumulator = 0

  constructor(fixedDeltaTime: number, maxFrameSeconds: number) {
    this.fixedDeltaTime = fixedDeltaTime
    this.maxFrameSeconds = maxFrameSeconds
  }

  tick(nowMs: number): void {
    // Cap the frame so a background tab does not trigger a burst of catch-up steps.
    const seconds = this.lastMs < 0 ? 0 : (nowMs - this.lastMs) / 1000
    this.deltaTime = Math.min(Math.max(seconds, 0), this.maxFrameSeconds)
    this.lastMs = nowMs
    this.elapsed += this.deltaTime
    this.accumulator += this.deltaTime
  }

  // Returns true once per fixed step that is due in this frame.
  takeFixedStep(): boolean {
    if (this.accumulator < this.fixedDeltaTime) {
      this.alpha = this.accumulator / this.fixedDeltaTime
      return false
    }
    this.accumulator -= this.fixedDeltaTime
    return true
  }
}
