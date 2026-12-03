import { RobotCanvas } from '../components/RobotCanvas'
import { simulationConfig } from '../config'
import { SimulationPage } from '../components/SimulationPage'

export function FleetPage() {
  return (
    <SimulationPage
      title="Robot fleet"
      description="This page shows the current fleet size and provides the scene for multi-robot interaction work."
      sidebarContent={
        <>
          <div className="fleet-summary">
            <div className="summary-chip">
              Robots in scene:{' '}
              <strong data-testid="robot-count">{simulationConfig.fleetRobotCount}</strong>
            </div>
            <div className="summary-chip">
              Selection: <strong data-testid="selected-robot">none</strong>
            </div>
            <div className="summary-chip">
              Camera follow: <strong>off</strong>
            </div>
          </div>
        </>
      }
    >
      <RobotCanvas page="fleet" robotCount={simulationConfig.fleetRobotCount} />
    </SimulationPage>
  )
}
