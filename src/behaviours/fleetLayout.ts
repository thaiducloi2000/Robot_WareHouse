import { manipulatorConfig } from '../config'

export type FleetSlot = { x: number; z: number }

export type FleetLayout = {
  slots: FleetSlot[]
  // Side length of the square block that contains every slot.
  widthMeters: number
}

// Robots sit on a centred square grid.
export function layoutFleet(count: number, spacingMeters: number): FleetLayout {
  const columns = Math.max(Math.ceil(Math.sqrt(count)), 1)
  const rows = Math.ceil(count / columns)
  const slots: FleetSlot[] = []
  for (let index = 0; index < count; index += 1) {
    slots.push({
      x: ((index % columns) - (columns - 1) / 2) * spacingMeters,
      z: (Math.floor(index / columns) - (rows - 1) / 2) * spacingMeters,
    })
  }
  return { slots, widthMeters: columns * spacingMeters }
}

// Deterministic, different pose for each robot, always inside the joint limits.
export function initialJointAngles(robotId: number): number[] {
  return manipulatorConfig.joints.map((joint, index) => {
    const t = 0.5 + 0.35 * Math.sin(robotId * 1.7 + index * 2.1)
    return joint.min + (joint.max - joint.min) * t
  })
}
