import { useState } from 'react'
import { FollowToggle } from '../components/FollowToggle'
import { JointSliders } from '../components/JointSliders'
import { RobotCanvas } from '../components/RobotCanvas'
import { SimulationPage } from '../components/SimulationPage'
import { simulationConfig } from '../config'
import { ui } from '../state/uiState'
import { useSlice } from '../state/useSlice'

const fleetSizes = [simulationConfig.fleetRobotCount, simulationConfig.bonusRobotCount]

export function FleetPage() {
  const [robotCount, setRobotCount] = useState(simulationConfig.fleetRobotCount)
  const selection = useSlice(ui.selection)
  const hasSelection = selection.robotId >= 0

  const handleJointChange = (jointIndex: number, angle: number) => {
    ui.selection.set({
      ...selection,
      jointAngles: selection.jointAngles.map((current, index) =>
        index === jointIndex ? angle : current,
      ),
    })
  }

  return (
    <SimulationPage
      title="Robot fleet"
      description="Click a robot to select it. Arrow keys drive the selected robot and its joints can be edited separately."
      sidebarContent={
        <>
          <div className="fleet-summary">
            <div className="summary-chip">
              Robots in scene: <strong data-testid="robot-count">{robotCount}</strong>
            </div>
            <div className="summary-chip">
              Selection:{' '}
              <strong data-testid="selected-robot">
                {hasSelection ? `#${selection.robotId}` : 'none'}
              </strong>
            </div>
          </div>
          <div className="size-toggle" role="group" aria-label="Fleet size">
            {fleetSizes.map((size) => (
              <button
                key={size}
                type="button"
                className={size === robotCount ? 'nav-button active' : 'nav-button'}
                aria-pressed={size === robotCount}
                onClick={() => setRobotCount(size)}
              >
                {size} robots
              </button>
            ))}
          </div>
          <FollowToggle label="Camera follows the selected robot" />
          {hasSelection && (
            <section className="panel-card" aria-label="Selected robot joints">
              <h3>Robot #{selection.robotId} joints</h3>
              <JointSliders
                angles={selection.jointAngles}
                onChange={handleJointChange}
                idPrefix="fleet-joint"
              />
            </section>
          )}
        </>
      }
    >
      <RobotCanvas page="fleet" robotCount={robotCount} />
    </SimulationPage>
  )
}
