import { type Engine } from './engine'

// Behaviour with Unity-style lifecycle hooks. The engine calls only the hooks a subclass defines.
export abstract class Component {
  enabled = true
  destroyed = false
  protected readonly engine: Engine

  constructor(engine: Engine) {
    this.engine = engine
  }

  // Runs when the component is added.
  awake?(): void
  // Runs once, before the first update of an enabled component.
  start?(): void
  fixedUpdate?(deltaSeconds: number): void
  update?(deltaSeconds: number): void
  lateUpdate?(deltaSeconds: number): void
  // Runs at the end of the frame in which destroy was requested, or when the engine is disposed.
  onDestroy?(): void
}
