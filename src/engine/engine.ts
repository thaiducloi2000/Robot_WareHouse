import { Color, PerspectiveCamera, Scene, SRGBColorSpace, WebGLRenderer } from 'three'
import { cameraConfig, renderConfig, simulationConfig } from '../config'
import { resetUi, ui } from '../state/uiState'
import { type Component } from './component'
import { disposeObject } from './dispose'
import { FrameStats } from './frameStats'
import { Input } from './input'
import { Time } from './time'

// Owns the renderer, the frame loop and the component lifecycle.
// Frame order: time, start, fixed updates, update, late update, render when dirty, end of frame.
export class Engine {
  readonly scene = new Scene()
  readonly camera: PerspectiveCamera
  readonly renderer: WebGLRenderer
  readonly input: Input
  readonly time = new Time(simulationConfig.fixedDeltaSeconds, simulationConfig.maxFrameSeconds)
  private readonly container: HTMLElement
  private readonly components: Component[] = []
  private readonly pendingStart: Component[] = []
  private readonly pendingDestroy: Component[] = []
  private readonly stats = new FrameStats()
  private readonly resizeObserver: ResizeObserver
  // The URL flag ?continuous=1 renders every frame, which makes profiling comparable with a naive loop.
  private readonly continuous = new URLSearchParams(window.location.search).get('continuous') === '1'
  private needsRender = true
  private frameHandle = 0
  private disposed = false
  private width = 0
  private height = 0

  constructor(container: HTMLElement) {
    this.container = container
    this.renderer = new WebGLRenderer({ antialias: true })
    this.renderer.outputColorSpace = SRGBColorSpace
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, renderConfig.pixelRatioCap))
    this.renderer.shadowMap.enabled = true
    this.scene.background = new Color(renderConfig.background)
    this.camera = new PerspectiveCamera(
      cameraConfig.fovDegrees,
      1,
      cameraConfig.near,
      cameraConfig.far,
    )
    container.appendChild(this.renderer.domElement)
    this.input = new Input(window, this.renderer.domElement)
    this.resizeObserver = new ResizeObserver(() => this.resize())
    this.resizeObserver.observe(container)
    this.resize()
  }

  add<T extends Component>(component: T): T {
    this.components.push(component)
    component.awake?.()
    this.pendingStart.push(component)
    return component
  }

  destroy(component: Component): void {
    if (!component.destroyed) {
      component.destroyed = true
      this.pendingDestroy.push(component)
    }
  }

  // Marks the frame dirty. The next frame renders and then clears the flag.
  invalidate(): void {
    this.needsRender = true
  }

  start(): void {
    this.frameHandle = requestAnimationFrame(this.tick)
  }

  dispose(): void {
    if (this.disposed) {
      return
    }
    this.disposed = true
    cancelAnimationFrame(this.frameHandle)
    for (const component of [...this.components].reverse()) {
      this.destroyComponent(component)
    }
    this.resizeObserver.disconnect()
    this.input.dispose()
    disposeObject(this.scene)
    this.renderer.dispose()
    this.renderer.forceContextLoss()
    this.renderer.domElement.remove()
    resetUi()
  }

  private readonly tick = (nowMs: number): void => {
    this.frameHandle = requestAnimationFrame(this.tick)
    this.time.tick(nowMs)

    this.startPending()
    const fixedDelta = this.time.fixedDeltaTime
    while (this.time.takeFixedStep()) {
      this.run((component) => component.fixedUpdate?.(fixedDelta))
    }
    const delta = this.time.deltaTime
    this.run((component) => component.update?.(delta))
    this.run((component) => component.lateUpdate?.(delta))

    if (this.needsRender || this.continuous) {
      this.needsRender = false
      this.renderer.render(this.scene, this.camera)
      this.stats.recordFrame(nowMs)
    }

    this.input.endFrame()
    this.flushDestroyed()
    const metrics = this.stats.sample(nowMs, this.renderer)
    if (metrics) {
      ui.metrics.set(metrics)
    }
  }

  private run(hook: (component: Component) => void): void {
    // Index loop so components added during a hook join the same frame.
    for (let index = 0; index < this.components.length; index += 1) {
      const component = this.components[index]
      if (component && component.enabled && !component.destroyed) {
        hook(component)
      }
    }
  }

  private startPending(): void {
    const waiting: Component[] = []
    // Components added by a start hook are started in the same pass, before any update.
    for (let batch = this.pendingStart.splice(0); batch.length > 0; batch = this.pendingStart.splice(0)) {
      for (const component of batch) {
        if (component.destroyed) {
          continue
        }
        if (component.enabled) {
          component.start?.()
        } else {
          waiting.push(component)
        }
      }
    }
    // A disabled component waits until it is enabled.
    this.pendingStart.push(...waiting)
  }

  private flushDestroyed(): void {
    for (const component of this.pendingDestroy.splice(0)) {
      this.destroyComponent(component)
    }
  }

  private destroyComponent(component: Component): void {
    const index = this.components.indexOf(component)
    if (index < 0) {
      return
    }
    this.components.splice(index, 1)
    component.destroyed = true
    component.onDestroy?.()
  }

  private resize(): void {
    const width = this.container.clientWidth
    const height = Math.max(this.container.clientHeight, 1)
    if (width === this.width && height === this.height) {
      return
    }
    this.width = width
    this.height = height
    this.renderer.setSize(width, height)
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
    this.invalidate()
  }
}
