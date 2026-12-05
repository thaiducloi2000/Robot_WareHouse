export type SimulationConfig = {
  wheelBaseMeters: number
  maxVelocityMetersPerSecond: number
  accelerationMetersPerSecondSquared: number
  trailLimit: number
  trailMinSegmentMeters: number
  fleetRobotCount: number
  bonusRobotCount: number
  fixedDeltaSeconds: number
  maxFrameSeconds: number
}

// Keep scene values in one place so the simulation uses one source of truth.
export const simulationConfig: SimulationConfig = {
  wheelBaseMeters: 0.62,
  maxVelocityMetersPerSecond: 2.4,
  accelerationMetersPerSecondSquared: 1.2,
  trailLimit: 2400,
  trailMinSegmentMeters: 0.05,
  fleetRobotCount: 100,
  bonusRobotCount: 1000,
  fixedDeltaSeconds: 1 / 60,
  maxFrameSeconds: 0.1,
}

export type JointConfig = {
  name: string
  // Name of the GLB node that this joint rotates.
  node: string
  min: number
  max: number
  axis: 'x' | 'y' | 'z'
  // The GLB stores no rotations, so each axis and its direction follow the Franka Panda convention.
  sign: 1 | -1
}

export const manipulatorConfig = {
  modelUrl: 'models/ridgeback_franka.glb',
  joints: [
    { name: 'J1', node: 'Link1', min: -2.9, max: 2.9, axis: 'y', sign: 1 },
    { name: 'J2', node: 'Link2', min: -1.8, max: 1.8, axis: 'z', sign: -1 },
    { name: 'J3', node: 'Link3', min: -2.9, max: 2.9, axis: 'y', sign: 1 },
    { name: 'J4', node: 'Link4', min: -3.0, max: 0.1, axis: 'z', sign: 1 },
    { name: 'J5', node: 'Link5', min: -2.9, max: 2.9, axis: 'y', sign: 1 },
    { name: 'J6', node: 'Link6', min: -0.1, max: 3.7, axis: 'z', sign: 1 },
  ] satisfies JointConfig[],
  // Node that carries the tool flange, used for the forward-kinematics readout.
  endEffectorNode: 'Hand',
  // Nodes drawn as one instanced box each when the fleet is shown without the full model.
  proxyLinks: [
    { node: 'Base', color: '#53565a' },
    { node: 'Link0', color: '#c8c9c7' },
    { node: 'Link1', color: '#c8c9c7' },
    { node: 'Link2', color: '#c8c9c7' },
    { node: 'Link3', color: '#c8c9c7' },
    { node: 'Link4', color: '#c8c9c7' },
    { node: 'Link5', color: '#c8c9c7' },
    { node: 'Link6', color: '#c8c9c7' },
    { node: 'Link7', color: '#c8c9c7' },
    { node: 'Hand', color: '#78be20' },
  ],
}

export const renderConfig = {
  background: '#e5e7eb',
  floorColor: '#e5e7eb',
  gridMajorColor: '#53565a',
  gridMinorColor: '#8a8c8a',
  ambientColor: '#c8c9c7',
  ambientIntensity: 1.8,
  sunIntensity: 2.4,
  sunOffset: [5, 8, 4] as const,
  // The shadow camera covers this radius around the shadow target.
  shadowRadiusMeters: 6,
  fleetShadowRadiusMeters: 30,
  shadowMapSize: 2048,
  pixelRatioCap: 2,
  manipulatorFloorSizeMeters: 20,
  baseFloorSizeMeters: 200,
  brandGreen: '#78be20',
  brandGray: '#53565a',
  trailY: 0.02,
}

export const cameraConfig = {
  fovDegrees: 45,
  near: 0.1,
  far: 1000,
  minDistance: 2,
  maxDistance: 120,
  minPitch: 0.05,
  maxPitch: 1.45,
  rotateRadiansPerPixel: 0.005,
  zoomPerWheelUnit: 0.001,
  // Higher values make the follow pivot catch up faster.
  followDampingPerSecond: 6,
  followHeightMeters: 0.8,
  // Stop invalidating once the pivot is this close to the target.
  followEpsilonMeters: 0.0005,
  // Start pose of the orbit camera for each page. The pivot sits pivotY above the floor.
  views: {
    base: { yaw: 0.9, pitch: 0.5, distance: 5.5, pivotY: 0.5 },
    manipulator: { yaw: 0.9, pitch: 0.4, distance: 4, pivotY: 0.7 },
    fleet: { yaw: 0.7, pitch: 0.75, distance: 18, pivotY: 0 },
  },
  // The fleet view backs off by this factor times the fleet width so every robot fits.
  fleetDistancePerMeter: 0.9,
}

export const inputConfig = {
  axes: {
    Vertical: { positive: ['ArrowUp'], negative: ['ArrowDown'] },
    Horizontal: { positive: ['ArrowRight'], negative: ['ArrowLeft'] },
  },
  // A pointer press that moves less than this many pixels counts as a click.
  clickMaxMovePixels: 4,
}

export const fleetConfig = {
  spacingMeters: 2.4,
  floorMarginMeters: 4,
  selectionRingColor: '#78be20',
  selectionRingRadiusMeters: 0.75,
}

export const uiConfig = {
  metricsIntervalMs: 250,
  telemetryIntervalMs: 100,
}
