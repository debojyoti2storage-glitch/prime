import { useUi } from '../state/store'
import { isFestive } from './when'

/** Good wishes under the page's hint, with a way to see the lights glow. */
export function Greeting() {
  const evening = useUi((s) => s.time === 'evening')
  const setTime = useUi((s) => s.setTime)
  if (!isFestive()) return null
  return (
    <p className="greeting">
      <span aria-hidden="true">🎄</span> Merry Christmas<span className="greeting__more"> and a Happy New Year</span>!{' '}
      {!evening && (
        <button type="button" onClick={() => setTime('evening')}>
          See the lights
        </button>
      )}
    </p>
  )
}
