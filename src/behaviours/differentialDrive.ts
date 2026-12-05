import { type Object3D } from 'three'
import { Component } from '../engine/component'
import { type Engine } from '../engine/engine'
import { advanceRobotState, interpolatePose, type Pose } from '../simulation'
import { type RobotCommand, type RobotState } from '../types'

// Drives one robot from the arrow keys. The simulation advances in fixed steps and
// the root transform shows the pose interpolated to the current frame.
export class DifferentialDrive extends Component {
  state: RobotState
  private root: Object3D
  private readonly command: RobotCommand = { throttle: 0, turn: 0 }
  private readonly pose: Pose = { x: 0, z: 0, heading: 0 }
  private applied: Pose = { x: Number.NaN, z: Number.NaN, heading: Number.NaN }

  constructor(engine: Engine, state: RobotState, root: Object3D) {
    super(engine)
    this.state = state
    this.root = root
  }

  // Points the drive at another robot, for example when the fleet selection changes.
  bind(state: RobotState, root: Object3D): void {
    this.state = state
    this.root = root
    this.applied = { x: Number.NaN, z: Number.NaN, heading: Number.NaN }
    this.applyPose(1)
  }

  fixedUpdate(deltaSeconds: number): void {
    this.command.throttle = this.engine.input.getAxis('Vertical')
    this.command.turn = this.engine.input.getAxis('Horizontal')
    this.state = advanceRobotState(this.state, this.command, deltaSeconds)
  }

  lateUpdate(): void {
    this.applyPose(this.engine.time.alpha)
  }

  private applyPose(alpha: number): void {
    const { x, z, heading } = interpolatePose(this.state, alpha, this.pose)
    // A stationary robot leaves the frame clean, so nothing re-renders.
    if (x === this.applied.x && z === this.applied.z && heading === this.applied.heading) {
      return
    }
    this.applied = { x, z, heading }
    this.root.position.set(x, 0, z)
    // Heading turns from +x toward +z, which is a negative rotation about +y.
    this.root.rotation.y = -heading
    this.engine.invalidate()
  }
}
