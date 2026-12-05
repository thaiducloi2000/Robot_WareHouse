import { manipulatorConfig } from '../config'

type JointSlidersProps = {
  angles: readonly number[]
  onChange: (jointIndex: number, angle: number) => void
  idPrefix?: string
}

export function JointSliders({ angles, onChange, idPrefix = 'joint' }: JointSlidersProps) {
  return (
    <div className="control-stack">
      {manipulatorConfig.joints.map((joint, jointIndex) => {
        const angle = angles[jointIndex] ?? 0
        const id = `${idPrefix}-${jointIndex + 1}`

        return (
          <label key={joint.name} htmlFor={id}>
            <span>
              {joint.name} <span className="control-value">{angle.toFixed(2)} rad</span>
            </span>
            <input
              id={id}
              aria-label={`${joint.name} angle`}
              type="range"
              min={joint.min}
              max={joint.max}
              step="0.01"
              value={angle}
              onChange={(event) => onChange(jointIndex, Number(event.target.value))}
            />
          </label>
        )
      })}
    </div>
  )
}
