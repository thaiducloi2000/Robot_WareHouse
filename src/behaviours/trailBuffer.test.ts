import { describe, expect, it } from 'vitest'
import { TrailBuffer } from './trailBuffer'

function runX(buffer: TrailBuffer): number[] {
  const values: number[] = []
  for (let index = 0; index < buffer.count; index += 1) {
    values.push(buffer.positions[(buffer.start + index) * 3])
  }
  return values
}

describe('TrailBuffer', () => {
  it('lists points oldest first before it wraps', () => {
    const buffer = new TrailBuffer(4)
    for (const x of [1, 2, 3]) {
      buffer.push(x, 0, 0)
    }
    expect(runX(buffer)).toEqual([1, 2, 3])
  })

  it('keeps the newest points in one contiguous run after wrapping', () => {
    const buffer = new TrailBuffer(4)
    for (let x = 1; x <= 11; x += 1) {
      buffer.push(x, 0, 0)
    }
    expect(buffer.count).toBe(4)
    expect(runX(buffer)).toEqual([8, 9, 10, 11])
    expect(buffer.start + buffer.count).toBeLessThanOrEqual(buffer.capacity * 2)
  })

  it('mirrors each point one capacity away and returns the written slot', () => {
    const buffer = new TrailBuffer(3)
    const slot = buffer.push(7, 8, 9)
    expect(Array.from(buffer.positions.slice(slot * 3, slot * 3 + 3))).toEqual([7, 8, 9])
    const mirror = (slot + buffer.capacity) * 3
    expect(Array.from(buffer.positions.slice(mirror, mirror + 3))).toEqual([7, 8, 9])
  })
})
