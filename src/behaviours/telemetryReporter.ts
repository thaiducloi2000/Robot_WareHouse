import { uiConfig } from '../config'
import { Component } from '../engine/component'
import { type Engine } from '../engine/engine'
import { getTelemetry } from '../simulation'
import { ui } from '../state/uiState'
import { type DifferentialDrive } from './differentialDrive'

// Publishes telemetry at a limited rate. Values are already rounded, so an unchanged robot does not repaint the panel.
export class TelemetryReporter extends Component {
  private readonly drive: DifferentialDrive
  private lastPublishSeconds = Number.NEGATIVE_INFINITY

  constructor(engine: Engine, drive: DifferentialDrive) {
    super(engine)
    this.drive = drive
  }

  lateUpdate(): void {
    const { elapsed } = this.engine.time
    if ((elapsed - this.lastPublishSeconds) * 1000 < uiConfig.telemetryIntervalMs) {
      return
    }
    this.lastPublishSeconds = elapsed
    ui.telemetry.set(getTelemetry(this.drive.state))
  }
}
