import { JointSliders } from '../components/JointSliders'
import { RobotCanvas } from '../components/RobotCanvas'
import { SimulationPage } from '../components/SimulationPage'
import { ui } from '../state/uiState'
import { useSlice } from '../state/useSlice'

export function ManipulatorPage() {
  const jointAngles = useSlice(ui.manipulatorJoints)
  const endEffector = useSlice(ui.endEffector)

  const handleJointChange = (jointIndex: number, angle: number) => {
    ui.manipulatorJoints.set(
      jointAngles.map((current, index) => (index === jointIndex ? angle : current)),
    )
  }

  return (
    <SimulationPage
      title="Six degree of freedom manipulator"
      description="Move each joint with its slider. The model keeps the manipulator chain in the provided GLB asset."
      sidebarContent={
        <>
          <section className="panel-card" aria-label="Joint positions">
            <h3>Joint positions</h3>
            <JointSliders angles={jointAngles} onChange={handleJointChange} />
          </section>
          <div className="summary-chip">
            Flange position (m):{' '}
            <strong data-testid="end-effector">
              {endEffector.x.toFixed(3)}, {endEffector.y.toFixed(3)}, {endEffector.z.toFixed(3)}
            </strong>
          </div>
        </>
      }
    >
      <RobotCanvas page="manipulator" />
    </SimulationPage>
  )
}
