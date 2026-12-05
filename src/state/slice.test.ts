import { describe, expect, it, vi } from 'vitest'
import { arraysEqual, Slice } from './slice'

describe('Slice', () => {
  it('notifies only when the value changes', () => {
    const slice = new Slice(1)
    const listener = vi.fn()
    slice.subscribe(listener)
    slice.set(1)
    expect(listener).not.toHaveBeenCalled()
    slice.set(2)
    expect(listener).toHaveBeenCalledTimes(1)
    expect(slice.get()).toBe(2)
  })

  it('uses the supplied equality so equal arrays do not redraw', () => {
    const slice = new Slice([1, 2], arraysEqual)
    const listener = vi.fn()
    slice.subscribe(listener)
    slice.set([1, 2])
    expect(listener).not.toHaveBeenCalled()
    slice.set([1, 3])
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('stops notifying after unsubscribe', () => {
    const slice = new Slice(0)
    const listener = vi.fn()
    slice.subscribe(listener)()
    slice.set(1)
    expect(listener).not.toHaveBeenCalled()
  })
})
