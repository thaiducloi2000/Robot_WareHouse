import { Vector3, type Object3D } from 'three'
import { cameraConfig } from '../config'
import { Component } from '../engine/component'
import { type Engine } from '../engine/engine'
import { clamp } from '../simulation'
import { ui } from '../state/uiState'

export type CameraView = { yaw: number; pitch: number; distance: number; pivotY: number }

const followPoint = new Vector3()

// Orbit camera. Dragging rotates and the wheel zooms, both while following.
// A damped pivot follows a target without taking the orbit away from the user.
export class OrbitCamera extends Component {
  readonly pivot = new Vector3()
  followTarget: Object3D | undefined
  private yaw: number
  private pitch: number
  private distance: number
  private dirty = true
  private unsubscribe: (() => void) | undefined

  constructor(engine: Engine, view: CameraView) {
    super(engine)
    this.yaw = view.yaw
    this.pitch = view.pitch
    this.distance = view.distance
    this.pivot.set(0, view.pivotY, 0)
  }

  awake(): void {
    this.unsubscribe = ui.follow.subscribe(() => {
      this.dirty = true
    })
  }

  lateUpdate(deltaSeconds: number): void {
    const { input, camera } = this.engine
    if (input.lookDelta.x !== 0 || input.lookDelta.y !== 0) {
      this.yaw -= input.lookDelta.x * cameraConfig.rotateRadiansPerPixel
      this.pitch = clamp(
        this.pitch + input.lookDelta.y * cameraConfig.rotateRadiansPerPixel,
        cameraConfig.minPitch,
        cameraConfig.maxPitch,
      )
      this.dirty = true
    }
    if (input.wheelDelta !== 0) {
      this.distance = clamp(
        this.distance * Math.exp(input.wheelDelta * cameraConfig.zoomPerWheelUnit),
        cameraConfig.minDistance,
        cameraConfig.maxDistance,
      )
      this.dirty = true
    }
    const followed = this.followTarget
    if (followed && ui.follow.get()) {
      this.followPivot(followed, deltaSeconds)
    }

    if (!this.dirty) {
      return
    }
    this.dirty = false
    const horizontal = Math.cos(this.pitch) * this.distance
    camera.position.set(
      this.pivot.x + Math.sin(this.yaw) * horizontal,
      this.pivot.y + Math.sin(this.pitch) * this.distance,
      this.pivot.z + Math.cos(this.yaw) * horizontal,
    )
    camera.lookAt(this.pivot)
    this.engine.invalidate()
  }

  onDestroy(): void {
    this.unsubscribe?.()
  }

  private followPivot(followed: Object3D, deltaSeconds: number): void {
    followPoint.copy(followed.position)
    followPoint.y += cameraConfig.followHeightMeters
    const remaining = followPoint.distanceTo(this.pivot)
    if (remaining < cameraConfig.followEpsilonMeters) {
      return
    }
    // Frame-rate independent exponential smoothing. Stops asking for frames once the pivot has arrived.
    const blend = 1 - Math.exp(-cameraConfig.followDampingPerSecond * deltaSeconds)
    this.pivot.lerp(followPoint, blend)
    this.dirty = true
  }
}
