import { describe, expect, it } from 'vitest'
import { manipulatorConfig } from '../config'
import { initialJointAngles, layoutFleet } from './fleetLayout'

describe('layoutFleet', () => {
  it('places every robot on its own slot, centred on the origin', () => {
    const { slots } = layoutFleet(100, 2)
    expect(slots).toHaveLength(100)
    expect(new Set(slots.map((slot) => `${slot.x},${slot.z}`)).size).toBe(100)
    const meanX = slots.reduce((sum, slot) => sum + slot.x, 0) / slots.length
    expect(meanX).toBeCloseTo(0, 9)
  })

  it('keeps neighbours one spacing apart and inside the reported width', () => {
    const { slots, widthMeters } = layoutFleet(1000, 2.4)
    expect(slots).toHaveLength(1000)
    expect(Math.max(...slots.map((slot) => Math.abs(slot.x)))).toBeLessThan(widthMeters / 2)
    expect(Math.abs(slots[1].x - slots[0].x)).toBeCloseTo(2.4, 9)
  })
})

describe('initialJointAngles', () => {
  it('stays inside the joint limits and differs between robots', () => {
    for (let id = 0; id < 200; id += 1) {
      initialJointAngles(id).forEach((angle, index) => {
        const { min, max } = manipulatorConfig.joints[index]
        expect(angle).toBeGreaterThanOrEqual(min)
        expect(angle).toBeLessThanOrEqual(max)
      })
    }
    expect(initialJointAngles(0)).not.toEqual(initialJointAngles(1))
  })
})
