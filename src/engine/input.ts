import { inputConfig } from '../config'

export type AxisName = keyof typeof inputConfig.axes
export type Click = { x: number; y: number }

const editableTags = new Set(['INPUT', 'TEXTAREA', 'SELECT'])
const mappedKeys = new Set(
  Object.values(inputConfig.axes).flatMap((axis) => [...axis.positive, ...axis.negative]),
)

function isEditable(target: EventTarget | null): boolean {
  const element = target as { tagName?: string; isContentEditable?: boolean } | null
  return (
    element !== null &&
    (editableTags.has(element.tagName ?? '') || element.isContentEditable === true)
  )
}

type Drag = { pointerId: number; lastX: number; lastY: number; travel: number }

// Collects raw events. Behaviours read the state during the frame and the engine clears the deltas at its end.
export class Input {
  readonly lookDelta = { x: 0, y: 0 }
  wheelDelta = 0
  readonly clicks: Click[] = []
  private readonly keys = new Set<string>()
  private readonly keyTarget: EventTarget
  private readonly surface: HTMLElement
  private drag: Drag | undefined

  constructor(keyTarget: EventTarget, surface: HTMLElement) {
    this.keyTarget = keyTarget
    this.surface = surface
    keyTarget.addEventListener('keydown', this.onKeyDown)
    keyTarget.addEventListener('keyup', this.onKeyUp)
    keyTarget.addEventListener('blur', this.onBlur)
    surface.addEventListener('pointerdown', this.onPointerDown)
    surface.addEventListener('pointermove', this.onPointerMove)
    surface.addEventListener('pointerup', this.onPointerUp)
    surface.addEventListener('pointercancel', this.onPointerCancel)
    surface.addEventListener('wheel', this.onWheel, { passive: false })
  }

  // Returns -1, 0 or 1 for the named axis.
  getAxis(name: AxisName): number {
    const axis = inputConfig.axes[name]
    const positive = axis.positive.some((key) => this.keys.has(key)) ? 1 : 0
    const negative = axis.negative.some((key) => this.keys.has(key)) ? 1 : 0
    return positive - negative
  }

  endFrame(): void {
    this.lookDelta.x = 0
    this.lookDelta.y = 0
    this.wheelDelta = 0
    this.clicks.length = 0
  }

  dispose(): void {
    this.keyTarget.removeEventListener('keydown', this.onKeyDown)
    this.keyTarget.removeEventListener('keyup', this.onKeyUp)
    this.keyTarget.removeEventListener('blur', this.onBlur)
    this.surface.removeEventListener('pointerdown', this.onPointerDown)
    this.surface.removeEventListener('pointermove', this.onPointerMove)
    this.surface.removeEventListener('pointerup', this.onPointerUp)
    this.surface.removeEventListener('pointercancel', this.onPointerCancel)
    this.surface.removeEventListener('wheel', this.onWheel)
  }

  private readonly onKeyDown = (event: Event): void => {
    const { key } = event as KeyboardEvent
    // Sliders and text fields keep their own arrow-key behaviour.
    if (!mappedKeys.has(key) || isEditable(event.target)) {
      return
    }
    event.preventDefault()
    this.keys.add(key)
  }

  private readonly onKeyUp = (event: Event): void => {
    this.keys.delete((event as KeyboardEvent).key)
  }

  // Releasing keys on blur avoids a stuck key when the window loses focus mid-press.
  private readonly onBlur = (): void => {
    this.keys.clear()
  }

  private readonly onPointerDown = (event: Event): void => {
    const pointer = event as PointerEvent
    if (pointer.button !== 0) {
      return
    }
    // Give keyboard control back to the scene after the user used a sidebar control.
    ;(document.activeElement as HTMLElement | null)?.blur()
    this.surface.setPointerCapture(pointer.pointerId)
    this.drag = {
      pointerId: pointer.pointerId,
      lastX: pointer.clientX,
      lastY: pointer.clientY,
      travel: 0,
    }
  }

  private readonly onPointerMove = (event: Event): void => {
    const pointer = event as PointerEvent
    if (this.drag?.pointerId !== pointer.pointerId) {
      return
    }
    const dx = pointer.clientX - this.drag.lastX
    const dy = pointer.clientY - this.drag.lastY
    this.lookDelta.x += dx
    this.lookDelta.y += dy
    this.drag.travel += Math.abs(dx) + Math.abs(dy)
    this.drag.lastX = pointer.clientX
    this.drag.lastY = pointer.clientY
  }

  private readonly onPointerUp = (event: Event): void => {
    const pointer = event as PointerEvent
    if (this.drag?.pointerId !== pointer.pointerId) {
      return
    }
    if (this.drag.travel < inputConfig.clickMaxMovePixels) {
      const rect = this.surface.getBoundingClientRect()
      this.clicks.push({ x: pointer.clientX - rect.left, y: pointer.clientY - rect.top })
    }
    this.drag = undefined
  }

  private readonly onPointerCancel = (): void => {
    this.drag = undefined
  }

  private readonly onWheel = (event: Event): void => {
    const wheel = event as WheelEvent
    event.preventDefault()
    // Line-based wheels report small numbers, so scale them to pixels.
    this.wheelDelta += wheel.deltaMode === 1 ? wheel.deltaY * 16 : wheel.deltaY
  }
}
