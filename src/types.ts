export type PageKey = 'base' | 'manipulator' | 'fleet'

export type RobotCommand = {
  throttle: number
  turn: number
}

export type RobotState = {
  id: number
  x: number
  z: number
  heading: number
  speed: number
  jointAngles: number[]
}

export type Telemetry = {
  positionX: number
  positionZ: number
  headingDegrees: number
  linearVelocity: number
  angularVelocity: number
}

export type RenderMetrics = {
  fps: number
  drawCalls: number
  triangles: number
  geometries: number
  textures: number
  memoryMegabytes: number
}
