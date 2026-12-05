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
  // Pose at the previous fixed step, used to interpolate rendering.
  previousX: number
  previousZ: number
  previousHeading: number
  leftWheelSpeed: number
  rightWheelSpeed: number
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
  // Rendered frames per second over the last sample window.
  fps: number
  drawCalls: number
  triangles: number
  geometries: number
  textures: number
  memoryMegabytes: number
  // True when no frame was rendered during the last sample window.
  idle: boolean
}

export type SelectionInfo = {
  // -1 means that no robot is selected.
  robotId: number
  jointAngles: number[]
}
