import { ui } from '../state/uiState'
import { useSlice } from '../state/useSlice'

type PerformancePanelProps = {
  showTelemetry?: boolean
}

// Group large values so renderer metrics stay easy to scan.
const integerFormatter = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 0,
})
const decimalFormatter = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 1,
  minimumFractionDigits: 1,
})

function formatInteger(value: number): string {
  return Number.isFinite(value) ? integerFormatter.format(value) : '0'
}

function formatNumber(value: number): string {
  return Number.isFinite(value) ? decimalFormatter.format(value) : '0.0'
}

export function PerformancePanel({ showTelemetry = false }: PerformancePanelProps) {
  const metrics = useSlice(ui.metrics)
  const telemetry = useSlice(ui.telemetry)

  return (
    <section className="panel-card" aria-label="Performance panel">
      <h3>Live diagnostics</h3>
      <dl className="metric-list">
        <div className="metric-row">
          <dt>FPS</dt>
          <dd data-testid="fps-value">{formatInteger(Math.round(metrics.fps))}</dd>
        </div>
        <div className="metric-row">
          <dt>Rendering</dt>
          <dd data-testid="render-state">{metrics.idle ? 'idle' : 'active'}</dd>
        </div>
        <div className="metric-row">
          <dt>Draw calls</dt>
          <dd data-testid="draw-calls-value">{formatInteger(metrics.drawCalls)}</dd>
        </div>
        <div className="metric-row">
          <dt>Rendered triangles</dt>
          <dd data-testid="triangles-value">{formatInteger(metrics.triangles)}</dd>
        </div>
        <div className="metric-row">
          <dt>Geometries</dt>
          <dd data-testid="geometries-value">{formatInteger(metrics.geometries)}</dd>
        </div>
        <div className="metric-row">
          <dt>Textures</dt>
          <dd data-testid="textures-value">{formatInteger(metrics.textures)}</dd>
        </div>
        <div className="metric-row">
          <dt>JS heap</dt>
          <dd data-testid="memory-value">
            {metrics.memoryMegabytes > 0 ? `${formatNumber(metrics.memoryMegabytes)} MB` : 'n/a'}
          </dd>
        </div>
        {showTelemetry && (
          <>
            <div className="metric-row">
              <dt>Position</dt>
              <dd data-testid="position-value">
                {formatNumber(telemetry.positionX)}, {formatNumber(telemetry.positionZ)}
              </dd>
            </div>
            <div className="metric-row">
              <dt>Heading</dt>
              <dd data-testid="heading-value">{formatNumber(telemetry.headingDegrees)}Â°</dd>
            </div>
            <div className="metric-row">
              <dt>Linear velocity</dt>
              <dd data-testid="linear-velocity-value">
                {formatNumber(telemetry.linearVelocity)} m/s
              </dd>
            </div>
            <div className="metric-row">
              <dt>Angular velocity</dt>
              <dd data-testid="angular-velocity-value">
                {formatNumber(telemetry.angularVelocity)} rad/s
              </dd>
            </div>
          </>
        )}
      </dl>
    </section>
  )
}
