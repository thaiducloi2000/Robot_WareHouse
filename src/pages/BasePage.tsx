import { FollowToggle } from '../components/FollowToggle'
import { RobotCanvas } from '../components/RobotCanvas'
import { SimulationPage } from '../components/SimulationPage'

export function BasePage() {
  return (
    <SimulationPage
      title="Mobile base with differential drive"
      description="Use the arrow keys to drive the robot. The viewport shows live motion data and renderer counters."
      sidebarContent={
        <>
          <div className="hint-card">
            Use the arrow keys to drive and turn the robot on this page. Drag to orbit and scroll to zoom.
          </div>
          <FollowToggle label="Camera follows the robot" />
        </>
      }
    >
      <RobotCanvas page="base" />
    </SimulationPage>
  )
}
