// A value with change notification. Setting an equal value is a no-op, which is the UI dirty flag.
export class Slice<T> {
  private value: T
  private readonly listeners = new Set<() => void>()
  private readonly equals: (a: T, b: T) => boolean

  constructor(initial: T, equals: (a: T, b: T) => boolean = Object.is) {
    this.value = initial
    this.equals = equals
  }

  get = (): T => this.value

  set(next: T): void {
    if (this.equals(this.value, next)) {
      return
    }
    this.value = next
    for (const listener of [...this.listeners]) {
      listener()
    }
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }
}

export function arraysEqual(a: readonly number[], b: readonly number[]): boolean {
  return a.length === b.length && a.every((value, index) => value === b[index])
}
