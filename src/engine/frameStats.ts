import { type WebGLRenderer } from 'three'
import { uiConfig } from '../config'
import { type RenderMetrics } from '../types'

type PerformanceWithMemory = Performance & { memory?: { usedJSHeapSize: number } }

// Measures rendered frames only. Idle time with no frames is reported as idle instead of as 0 FPS.
export class FrameStats {
  private readonly frameTimes: number[] = []
  private windowStartMs = 0
  private lastFps = 0
  private wasIdle = false

  recordFrame(nowMs: number): void {
    this.frameTimes.push(nowMs)
  }

  // Returns metrics once per window, and only when something was rendered or the scene just became idle.
  sample(nowMs: number, renderer: WebGLRenderer): RenderMetrics | undefined {
    if (nowMs - this.windowStartMs < uiConfig.metricsIntervalMs) {
      return undefined
    }
    this.windowStartMs = nowMs

    const count = this.frameTimes.length
    if (count === 0 && this.wasIdle) {
      return undefined
    }
    this.wasIdle = count === 0
    if (count >= 2) {
      const spanMs = (this.frameTimes[count - 1] ?? 0) - (this.frameTimes[0] ?? 0)
      this.lastFps = spanMs > 0 ? ((count - 1) * 1000) / spanMs : this.lastFps
    }
    this.frameTimes.length = 0

    const { render, memory } = renderer.info
    return {
      fps: this.lastFps,
      drawCalls: render.calls,
      triangles: render.triangles,
      geometries: memory.geometries,
      textures: memory.textures,
      memoryMegabytes:
        ((performance as PerformanceWithMemory).memory?.usedJSHeapSize ?? 0) / (1024 * 1024),
      idle: count === 0,
    }
  }
}
