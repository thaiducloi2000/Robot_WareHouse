import { simulationConfig, type SimulationConfig } from './config'
import { type RobotCommand, type RobotState, type Telemetry } from './types'

export const jointCount = 6

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

export function createRobotState(id = 0, x = 0, z = 0): RobotState {
  return {
    id,
    x,
    z,
    heading: 0,
    previousX: x,
    previousZ: z,
    previousHeading: 0,
    leftWheelSpeed: 0,
    rightWheelSpeed: 0,
    jointAngles: new Array<number>(jointCount).fill(0),
  }
}

function approach(current: number, target: number, maxChange: number): number {
  return current + clamp(target - current, -maxChange, maxChange)
}

// Positive heading turns toward +z, which is to the right when facing +x.
// The left wheel therefore runs faster than the right wheel when turning right.
export function getLinearVelocity(state: RobotState): number {
  return (state.leftWheelSpeed + state.rightWheelSpeed) / 2
}

export function getAngularVelocity(
  state: RobotState,
  config: SimulationConfig = simulationConfig,
): number {
  return (state.leftWheelSpeed - state.rightWheelSpeed) / config.wheelBaseMeters
}

// Arcade mix: the turn input rotates the robot in the same sense whether driving forward or reverse.
export function getTargetWheelSpeeds(
  command: RobotCommand,
  config: SimulationConfig = simulationConfig,
): { left: number; right: number } {
  const throttle = clamp(command.throttle, -1, 1)
  const turn = clamp(command.turn, -1, 1)
  const left = throttle + turn
  const right = throttle - turn
  // Scale both down together so the faster wheel stays within the speed limit.
  const scale = Math.max(Math.abs(left), Math.abs(right), 1)
  return {
    left: (left / scale) * config.maxVelocityMetersPerSecond,
    right: (right / scale) * config.maxVelocityMetersPerSecond,
  }
}

export function advanceRobotState(
  state: RobotState,
  command: RobotCommand,
  deltaSeconds: number,
  config: SimulationConfig = simulationConfig,
): RobotState {
  const safeDeltaSeconds = clamp(deltaSeconds, 0, config.maxFrameSeconds)
  const target = getTargetWheelSpeeds(command, config)
  const maxSpeedChange = config.accelerationMetersPerSecondSquared * safeDeltaSeconds
  // Each wheel follows its own acceleration limit and never passes its target, so the speed limit holds per wheel.
  const leftWheelSpeed = approach(state.leftWheelSpeed, target.left, maxSpeedChange)
  const rightWheelSpeed = approach(state.rightWheelSpeed, target.right, maxSpeedChange)

  const linearVelocity = (leftWheelSpeed + rightWheelSpeed) / 2
  const angularVelocity = (leftWheelSpeed - rightWheelSpeed) / config.wheelBaseMeters
  // Integrate along the midpoint heading so arcs stay accurate at larger steps.
  const heading = state.heading + angularVelocity * safeDeltaSeconds
  const midHeading = state.heading + (angularVelocity * safeDeltaSeconds) / 2

  return {
    ...state,
    previousX: state.x,
    previousZ: state.z,
    previousHeading: state.heading,
    x: state.x + Math.cos(midHeading) * linearVelocity * safeDeltaSeconds,
    z: state.z + Math.sin(midHeading) * linearVelocity * safeDeltaSeconds,
    heading,
    leftWheelSpeed,
    rightWheelSpeed,
  }
}

export type Pose = { x: number; z: number; heading: number }

// Blend the last two fixed steps so motion stays smooth at any display refresh rate.
export function interpolatePose(state: RobotState, alpha: number, out: Pose): Pose {
  out.x = state.previousX + (state.x - state.previousX) * alpha
  out.z = state.previousZ + (state.z - state.previousZ) * alpha
  out.heading = state.previousHeading + (state.heading - state.previousHeading) * alpha
  return out
}

function roundTo(value: number, decimals: number): number {
  const scale = 10 ** decimals
  const rounded = Math.round(value * scale) / scale
  // Avoid showing -0.
  return rounded === 0 ? 0 : rounded
}

function wrapDegrees(degrees: number): number {
  return ((((degrees + 180) % 360) + 360) % 360) - 180
}

// Values are rounded to the precision the panel shows so unchanged text does not trigger a redraw.
export function getTelemetry(
  state: RobotState,
  config: SimulationConfig = simulationConfig,
): Telemetry {
  return {
    positionX: roundTo(state.x, 1),
    positionZ: roundTo(state.z, 1),
    headingDegrees: roundTo(wrapDegrees((state.heading * 180) / Math.PI), 1),
    linearVelocity: roundTo(getLinearVelocity(state), 1),
    angularVelocity: roundTo(getAngularVelocity(state, config), 1),
  }
}
