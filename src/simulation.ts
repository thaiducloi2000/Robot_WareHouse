import { Matrix4 } from 'three'
import { simulationConfig, type SimulationConfig } from './config'
import { type RobotCommand, type RobotState, type Telemetry } from './types'

export const jointLimits: Array<{ min: number; max: number }> = [
  { min: -2.9, max: 2.9 },
  { min: -1.8, max: 1.8 },
  { min: -2.9, max: 2.9 },
  { min: -3.0, max: 0.1 },
  { min: -2.9, max: 2.9 },
  { min: -0.1, max: 3.7 },
]

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

export function createRobotState(id = 0): RobotState {
  return {
    id,
    x: id % 10,
    z: Math.floor(id / 10),
    heading: 0,
    speed: 0,
    jointAngles: [0, 0, 0, 0, 0, 0],
  }
}

export function advanceRobotState(
  state: RobotState,
  command: RobotCommand,
  deltaSeconds: number,
  config: SimulationConfig = simulationConfig,
): RobotState {
  const safeDeltaSeconds = clamp(deltaSeconds, 0, 0.1)
  const targetSpeed = clamp(command.throttle, -1, 1) * config.maxVelocityMetersPerSecond
  const maximumSpeedChange =
    config.accelerationMetersPerSecondSquared * safeDeltaSeconds
  const speedChange = clamp(
    targetSpeed - state.speed,
    -maximumSpeedChange,
    maximumSpeedChange,
  )
  const nextSpeed = clamp(
    state.speed + speedChange,
    -config.maxVelocityMetersPerSecond,
    config.maxVelocityMetersPerSecond,
  )
  const angularVelocity =
    (clamp(command.turn, -1, 1) * nextSpeed) / config.wheelBaseMeters
  const nextHeading = state.heading + angularVelocity * safeDeltaSeconds

  return {
    ...state,
    x: state.x + Math.cos(nextHeading) * nextSpeed * safeDeltaSeconds,
    z: state.z + Math.sin(nextHeading) * nextSpeed * safeDeltaSeconds,
    heading: nextHeading,
    speed: nextSpeed,
  }
}

export function getTelemetry(
  state: RobotState,
  command: RobotCommand,
  config: SimulationConfig = simulationConfig,
): Telemetry {
  return {
    positionX: state.x,
    positionZ: state.z,
    headingDegrees: (state.heading * 180) / Math.PI,
    linearVelocity: state.speed,
    angularVelocity:
      (clamp(command.turn, -1, 1) * state.speed) / config.wheelBaseMeters,
  }
}

export function calculateManipulatorTransforms(jointAngles: number[]): Matrix4[] {
  const linkLengths = [0.32, 0.28, 0.24, 0.18, 0.14, 0.1]
  let chain = new Matrix4()

  return linkLengths.map((linkLength, index) => {
    const localTransform = new Matrix4()
      .makeRotationY(jointAngles[index] ?? 0)
      .multiply(new Matrix4().makeTranslation(0, linkLength, 0))

    chain = chain.clone().multiply(localTransform)
    return chain.clone()
  })
}
