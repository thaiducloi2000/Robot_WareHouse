import { describe, expect, it } from 'vitest'
import { Input } from './input'

function setup() {
  const keys = new EventTarget()
  const surface = new EventTarget() as HTMLElement
  const input = new Input(keys, surface)
  const press = (type: 'keydown' | 'keyup', key: string) => {
    const event = Object.assign(new Event(type, { cancelable: true }), { key })
    keys.dispatchEvent(event)
    return event
  }
  return { keys, input, press }
}

describe('Input axes', () => {
  it('maps arrow keys to -1, 0 and 1', () => {
    const { input, press } = setup()
    expect(input.getAxis('Vertical')).toBe(0)
    press('keydown', 'ArrowUp')
    expect(input.getAxis('Vertical')).toBe(1)
    press('keyup', 'ArrowUp')
    press('keydown', 'ArrowDown')
    expect(input.getAxis('Vertical')).toBe(-1)
  })

  it('cancels opposite keys held together', () => {
    const { input, press } = setup()
    press('keydown', 'ArrowRight')
    press('keydown', 'ArrowLeft')
    expect(input.getAxis('Horizontal')).toBe(0)
  })

  it('releases every key when the window loses focus', () => {
    const { input, keys, press } = setup()
    press('keydown', 'ArrowUp')
    keys.dispatchEvent(new Event('blur'))
    expect(input.getAxis('Vertical')).toBe(0)
  })

  it('leaves arrow keys alone while a form control has focus', () => {
    const { input, keys, press } = setup()
    const slider = Object.assign(new EventTarget(), { tagName: 'INPUT' })
    const event = Object.assign(new Event('keydown', { cancelable: true }), { key: 'ArrowRight' })
    Object.defineProperty(event, 'target', { value: slider })
    keys.dispatchEvent(event)
    expect(input.getAxis('Horizontal')).toBe(0)
    expect(event.defaultPrevented).toBe(false)
    expect(press('keydown', 'ArrowRight').defaultPrevented).toBe(true)
  })

  it('stops listening after dispose', () => {
    const { input, press } = setup()
    input.dispose()
    press('keydown', 'ArrowUp')
    expect(input.getAxis('Vertical')).toBe(0)
  })
})
