import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Line, LineBasicMaterial } from 'three'
import { renderConfig, simulationConfig } from '../config'
import { Component } from '../engine/component'
import { type Engine } from '../engine/engine'
import { type DifferentialDrive } from './differentialDrive'
import { TrailBuffer } from './trailBuffer'

// One line object whose buffer is allocated once. Only the newly written points are uploaded.
export class Trail extends Component {
  private readonly drive: DifferentialDrive
  private readonly buffer = new TrailBuffer(simulationConfig.trailLimit)
  private readonly attribute: BufferAttribute
  private readonly geometry = new BufferGeometry()
  private readonly material: LineBasicMaterial
  private readonly line: Line
  private lastX = Number.NaN
  private lastZ = Number.NaN
  // Slots written since the last upload. Several fixed steps can run before one render.
  private firstPendingSlot = 0
  private pendingCount = 0

  constructor(engine: Engine, drive: DifferentialDrive) {
    super(engine)
    this.drive = drive
    this.attribute = new BufferAttribute(this.buffer.positions, 3)
    this.attribute.setUsage(DynamicDrawUsage)
    this.geometry.setAttribute('position', this.attribute)
    this.geometry.setDrawRange(0, 0)
    this.material = new LineBasicMaterial({ color: renderConfig.brandGreen })
    this.line = new Line(this.geometry, this.material)
    // The bounding sphere would be computed from an empty buffer, so culling is turned off.
    this.line.frustumCulled = false
  }

  awake(): void {
    this.engine.scene.add(this.line)
    this.record(this.drive.state.x, this.drive.state.z)
  }

  fixedUpdate(): void {
    const { x, z } = this.drive.state
    if (Math.hypot(x - this.lastX, z - this.lastZ) >= simulationConfig.trailMinSegmentMeters) {
      this.record(x, z)
    }
  }

  lateUpdate(): void {
    if (this.pendingCount === 0) {
      return
    }
    this.geometry.setDrawRange(this.buffer.start, this.buffer.count)
    this.attribute.clearUpdateRanges()
    let slot = this.firstPendingSlot
    let remaining = Math.min(this.pendingCount, this.buffer.capacity)
    while (remaining > 0) {
      const run = Math.min(remaining, this.buffer.capacity - slot)
      this.attribute.addUpdateRange(slot * 3, run * 3)
      this.attribute.addUpdateRange((slot + this.buffer.capacity) * 3, run * 3)
      slot = 0
      remaining -= run
    }
    this.attribute.needsUpdate = true
    this.pendingCount = 0
  }

  onDestroy(): void {
    this.engine.scene.remove(this.line)
    this.geometry.dispose()
    this.material.dispose()
  }

  private record(x: number, z: number): void {
    const slot = this.buffer.push(x, renderConfig.trailY, z)
    if (this.pendingCount === 0) {
      this.firstPendingSlot = slot
    }
    this.pendingCount += 1
    this.lastX = x
    this.lastZ = z
    this.engine.invalidate()
  }
}
