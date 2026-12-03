export type SimulationConfig = {
  wheelBaseMeters: number
  maxVelocityMetersPerSecond: number
  accelerationMetersPerSecondSquared: number
  trailLimit: number
  fleetRobotCount: number
  bonusRobotCount: number
}

// Keep scene values in one place so the simulation uses one source of truth.
export const simulationConfig: SimulationConfig = {
  wheelBaseMeters: 0.62,
  maxVelocityMetersPerSecond: 2.4,
  accelerationMetersPerSecondSquared: 1.2,
  trailLimit: 2400,
  fleetRobotCount: 100,
  bonusRobotCount: 1000,
}
