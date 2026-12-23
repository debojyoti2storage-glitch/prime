import { useUi } from '../state/store'

/** Day or evening light in the 3D views. `compact` shows only the picture. */
export function TimeSwitch({ compact = false }: { compact?: boolean }) {
  const evening = useUi((s) => s.time === 'evening')
  const setTime = useUi((s) => s.setTime)
  return (
    <button
      type="button"
      className={`btn btn--ghost time-switch${compact ? ' time-switch--compact' : ''}`}
      aria-pressed={evening}
      aria-label="Evening light"
      title={evening ? 'Back to daylight' : 'See it in the evening'}
      onClick={() => setTime(evening ? 'day' : 'evening')}
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18">
        <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z" fill={evening ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      </svg>
      {!compact && 'Evening'}
    </button>
  )
}
