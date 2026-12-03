import { useState, type ChangeEvent } from 'react'
import { RobotCanvas } from '../components/RobotCanvas'
import { SimulationPage } from '../components/SimulationPage'
import { jointLimits } from '../simulation'

const jointNames = ['J1', 'J2', 'J3', 'J4', 'J5', 'J6']

export function ManipulatorPage() {
  const [jointAngles, setJointAngles] = useState<number[]>([0, 0, 0, 0, 0, 0])

  const handleJointChange = (jointIndex: number, event: ChangeEvent<HTMLInputElement>) => {
    const nextAngle = Number(event.target.value)
    setJointAngles((currentAngles) =>
      currentAngles.map((angle, index) => (index === jointIndex ? nextAngle : angle)),
    )
  }

  return (
    <SimulationPage
      title="Six degree of freedom manipulator"
      description="Move each joint with its slider. The model keeps the manipulator chain in the provided GLB asset."
      sidebarContent={
        <section className="panel-card" aria-label="Joint positions">
          <h3>Joint positions</h3>
          <div className="control-stack">
            {jointNames.map((jointName, jointIndex) => {
              const limits = jointLimits[jointIndex]
              const angle = jointAngles[jointIndex] ?? 0

              return (
                <label key={jointName} htmlFor={`joint-${jointIndex + 1}`}>
                  <span>
                    {jointName}{' '}
                    <span className="control-value">{angle.toFixed(2)} rad</span>
                  </span>
                  <input
                    id={`joint-${jointIndex + 1}`}
                    aria-label={`${jointName} angle`}
                    type="range"
                    min={limits?.min ?? -Math.PI}
                    max={limits?.max ?? Math.PI}
                    step="0.01"
                    value={angle}
                    onChange={(event) => handleJointChange(jointIndex, event)}
                  />
                </label>
              )
            })}
          </div>
        </section>
      }
    >
      <RobotCanvas page="manipulator" jointAngles={jointAngles} />
    </SimulationPage>
  )
}
