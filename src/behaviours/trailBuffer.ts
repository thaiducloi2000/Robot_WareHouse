// Fixed-size ring of 3D points. Every point is stored twice, N slots apart,
// so the newest `count` points are always one contiguous run for drawRange.
export class TrailBuffer {
  readonly positions: Float32Array
  readonly capacity: number
  count = 0
  private head = 0

  constructor(capacity: number) {
    this.capacity = capacity
    this.positions = new Float32Array(capacity * 2 * 3)
  }

  // First point of the contiguous run, oldest first.
  get start(): number {
    return (this.head - this.count + this.capacity) % this.capacity
  }

  // Returns the slot that was written. Its mirror is at slot + capacity.
  push(x: number, y: number, z: number): number {
    const slot = this.head
    this.positions.set([x, y, z], slot * 3)
    this.positions.set([x, y, z], (slot + this.capacity) * 3)
    this.head = (slot + 1) % this.capacity
    this.count = Math.min(this.count + 1, this.capacity)
    return slot
  }
}
