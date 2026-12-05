import { ui } from '../state/uiState'
import { useSlice } from '../state/useSlice'

export function FollowToggle({ label }: { label: string }) {
  const follow = useSlice(ui.follow)

  return (
    <label className="toggle-row">
      <input
        type="checkbox"
        checked={follow}
        onChange={(event) => ui.follow.set(event.target.checked)}
      />
      {label}
    </label>
  )
}
