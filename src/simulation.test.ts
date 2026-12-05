import { describe, expect, it } from 'vitest'
import { simulationConfig } from './config'
import {
  advanceRobotState,
  createRobotState,
  getAngularVelocity,
  getLinearVelocity,
  getTargetWheelSpeeds,
  getTelemetry,
  interpolatePose,
  type Pose,
} from './simulation'
import { type RobotCommand, type RobotState } from './types'

const { maxVelocityMetersPerSecond: maxSpeed, accelerationMetersPerSecondSquared: acceleration } =
  simulationConfig
const step = simulationConfig.fixedDeltaSeconds

function run(command: RobotCommand, seconds: number, from = createRobotState()): RobotState {
  let state = from
  for (let elapsed = 0; elapsed < seconds - 1e-9; elapsed += step) {
    state = advanceRobotState(state, command, step)
  }
  return state
}

describe('differential drive', () => {
  it('accelerates at the configured rate instead of jumping to full speed', () => {
    const state = run({ throttle: 1, turn: 0 }, 0.5)
    expect(getLinearVelocity(state)).toBeCloseTo(acceleration * 0.5, 6)
  })

  it('never exceeds the speed limit on either wheel', () => {
    for (const command of [
      { throttle: 1, turn: 0 },
      { throttle: 1, turn: 1 },
      { throttle: -1, turn: 1 },
      { throttle: 0, turn: 1 },
    ]) {
      const state = run(command, 10)
      expect(Math.abs(state.leftWheelSpeed)).toBeLessThanOrEqual(maxSpeed + 1e-9)
      expect(Math.abs(state.rightWheelSpeed)).toBeLessThanOrEqual(maxSpeed + 1e-9)
    }
  })

  it('reaches the speed limit and drives along +x at heading zero', () => {
    const state = run({ throttle: 1, turn: 0 }, 6)
    expect(getLinearVelocity(state)).toBeCloseTo(maxSpeed, 6)
    expect(state.x).toBeGreaterThan(0)
    expect(state.z).toBeCloseTo(0, 9)
    expect(state.heading).toBe(0)
  })

  it('spins in place with opposite wheel speeds and turns by v/wheelBase', () => {
    const state = run({ throttle: 0, turn: 1 }, 6)
    expect(state.leftWheelSpeed).toBeCloseTo(-state.rightWheelSpeed, 9)
    expect(getLinearVelocity(state)).toBeCloseTo(0, 9)
    expect(getAngularVelocity(state)).toBeCloseTo(
      (2 * maxSpeed) / simulationConfig.wheelBaseMeters,
      6,
    )
    expect(state.heading).toBeGreaterThan(0)
  })

  it('turns the same way when reversing', () => {
    const forward = getTargetWheelSpeeds({ throttle: 1, turn: 0.5 })
    const reverse = getTargetWheelSpeeds({ throttle: -1, turn: 0.5 })
    expect(forward.left).toBeGreaterThan(forward.right)
    expect(reverse.left).toBeGreaterThan(reverse.right)
  })

  it('stops by decelerating, not instantly', () => {
    const moving = run({ throttle: 1, turn: 0 }, 3)
    const braking = run({ throttle: 0, turn: 0 }, 0.5, moving)
    expect(getLinearVelocity(braking)).toBeCloseTo(
      getLinearVelocity(moving) - acceleration * 0.5,
      6,
    )
  })

  it('caps a long frame so a stalled tab cannot teleport the robot', () => {
    const state = advanceRobotState(createRobotState(), { throttle: 1, turn: 0 }, 60)
    expect(getLinearVelocity(state)).toBeCloseTo(
      acceleration * simulationConfig.maxFrameSeconds,
      9,
    )
  })

  it('keeps the previous pose for interpolation', () => {
    const before = run({ throttle: 1, turn: 0 }, 1)
    const after = advanceRobotState(before, { throttle: 1, turn: 0 }, step)
    expect(after.previousX).toBe(before.x)
    const pose: Pose = { x: 0, z: 0, heading: 0 }
    expect(interpolatePose(after, 0, pose).x).toBe(before.x)
    expect(interpolatePose(after, 1, pose).x).toBe(after.x)
    expect(interpolatePose(after, 0.5, pose).x).toBeCloseTo((before.x + after.x) / 2, 12)
  })
})

describe('telemetry', () => {
  it('rounds to the displayed precision and wraps the heading', () => {
    const state: RobotState = {
      ...createRobotState(),
      x: 1.2345,
      z: -0.0004,
      heading: (190 * Math.PI) / 180,
    }
    const telemetry = getTelemetry(state)
    expect(telemetry.positionX).toBe(1.2)
    expect(telemetry.positionZ).toBe(0)
    expect(Object.is(telemetry.positionZ, -0)).toBe(false)
    expect(telemetry.headingDegrees).toBeCloseTo(-170, 6)
  })
})
