import { type RenderMetrics, type Telemetry } from '../types'

type PerformancePanelProps = {
  metrics: RenderMetrics
  telemetry?: Telemetry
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

export function PerformancePanel({
  metrics,
  telemetry,
}: PerformancePanelProps) {
  return (
    <section className="panel-card" aria-label="Performance panel">
      <h3>Live diagnostics</h3>
      <dl className="metric-list">
        <div className="metric-row">
          <dt>FPS</dt>
          <dd data-testid="fps-value">{formatInteger(Math.round(metrics.fps))}</dd>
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
        {telemetry && (
          <>
            <div className="metric-row">
              <dt>Position</dt>
              <dd>
                {formatNumber(telemetry.positionX)}, {formatNumber(telemetry.positionZ)}
              </dd>
            </div>
            <div className="metric-row">
              <dt>Heading</dt>
              <dd>{formatNumber(telemetry.headingDegrees)}°</dd>
            </div>
            <div className="metric-row">
              <dt>Linear velocity</dt>
              <dd>{formatNumber(telemetry.linearVelocity)} m/s</dd>
            </div>
            <div className="metric-row">
              <dt>Angular velocity</dt>
              <dd>{formatNumber(telemetry.angularVelocity)} rad/s</dd>
            </div>
          </>
        )}
      </dl>
    </section>
  )
}
