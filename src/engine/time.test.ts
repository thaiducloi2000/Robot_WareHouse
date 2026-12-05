import { describe, expect, it } from 'vitest'
import { Time } from './time'

function countSteps(time: Time): number {
  let steps = 0
  while (time.takeFixedStep()) {
    steps += 1
  }
  return steps
}

describe('Time', () => {
  it('runs the fixed steps that fit in the frame and keeps the remainder as alpha', () => {
    const time = new Time(0.01, 0.1)
    time.tick(0)
    time.tick(35)
    expect(countSteps(time)).toBe(3)
    expect(time.alpha).toBeCloseTo(0.5, 6)
  })

  it('does not lose time across frames', () => {
    const time = new Time(0.01, 0.1)
    time.tick(0)
    let total = 0
    for (let now = 4; now <= 100; now += 4) {
      time.tick(now)
      total += countSteps(time)
    }
    expect(total).toBe(10)
  })

  it('caps one frame so a background tab does not trigger a burst of steps', () => {
    const time = new Time(0.01, 0.1)
    time.tick(0)
    time.tick(60000)
    expect(time.deltaTime).toBe(0.1)
    expect(countSteps(time)).toBe(10)
  })

  it('reports no time on the first tick', () => {
    const time = new Time(0.01, 0.1)
    time.tick(5000)
    expect(time.deltaTime).toBe(0)
  })
})
