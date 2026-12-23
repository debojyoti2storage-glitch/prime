import { useShortlist } from '../state/shortlist'

/** Heart that puts a flat on the shortlist or takes it off. `compact` shows only the heart. */
export function SaveButton({ id, compact = false }: { id: string; compact?: boolean }) {
  const saved = useShortlist((s) => s.ids.includes(id))
  const toggle = useShortlist((s) => s.toggle)
  return (
    // The name stays the same in both states: aria-pressed already says which one it is.
    <button
      type="button"
      className={`btn save${compact ? ' save--compact' : ''}`}
      aria-pressed={saved}
      aria-label={`Save flat ${id}`}
      title={saved ? 'On your shortlist' : 'Save to your shortlist'}
      onClick={() => toggle(id)}
    >
      <span className="save__heart" aria-hidden="true">
        {saved ? '♥' : '♡'}
      </span>
      {!compact && <span className="save__text">{saved ? 'Saved' : 'Save'}</span>}
    </button>
  )
}
