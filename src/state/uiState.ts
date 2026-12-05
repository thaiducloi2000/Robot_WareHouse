import { jointCount } from '../simulation'
import { type RenderMetrics, type SelectionInfo, type Telemetry } from '../types'
import { arraysEqual, Slice } from './slice'

export type Position3 = { x: number; y: number; z: number }

const initialMetrics: RenderMetrics = {
  fps: 0,
  drawCalls: 0,
  triangles: 0,
  geometries: 0,
  textures: 0,
  memoryMegabytes: 0,
  idle: true,
}

const initialTelemetry: Telemetry = {
  positionX: 0,
  positionZ: 0,
  headingDegrees: 0,
  linearVelocity: 0,
  angularVelocity: 0,
}

const noSelection: SelectionInfo = { robotId: -1, jointAngles: [] }
const zeroJoints: readonly number[] = new Array<number>(jointCount).fill(0)
const origin: Position3 = { x: 0, y: 0, z: 0 }

// Equality compares what the panel shows, so a change that cannot be seen never causes a React commit.
function metricsEqual(a: RenderMetrics, b: RenderMetrics): boolean {
  return (
    Math.round(a.fps) === Math.round(b.fps) &&
    a.drawCalls === b.drawCalls &&
    a.triangles === b.triangles &&
    a.geometries === b.geometries &&
    a.textures === b.textures &&
    Math.round(a.memoryMegabytes * 10) === Math.round(b.memoryMegabytes * 10) &&
    a.idle === b.idle
  )
}

function telemetryEqual(a: Telemetry, b: Telemetry): boolean {
  return (
    a.positionX === b.positionX &&
    a.positionZ === b.positionZ &&
    a.headingDegrees === b.headingDegrees &&
    a.linearVelocity === b.linearVelocity &&
    a.angularVelocity === b.angularVelocity
  )
}

// Engine behaviours write these slices; React reads them. Neither side owns the other.
export const ui = {
  metrics: new Slice(initialMetrics, metricsEqual),
  telemetry: new Slice(initialTelemetry, telemetryEqual),
  follow: new Slice(false),
  manipulatorJoints: new Slice(zeroJoints, arraysEqual),
  endEffector: new Slice(
    origin,
    (a, b) => a.x === b.x && a.y === b.y && a.z === b.z,
  ),
  selection: new Slice(
    noSelection,
    (a, b) => a.robotId === b.robotId && arraysEqual(a.jointAngles, b.jointAngles),
  ),
  assetError: new Slice(false),
}

export function resetUi(): void {
  ui.metrics.set(initialMetrics)
  ui.telemetry.set(initialTelemetry)
  ui.follow.set(false)
  ui.manipulatorJoints.set(zeroJoints)
  ui.endEffector.set(origin)
  ui.selection.set(noSelection)
  ui.assetError.set(false)
}
