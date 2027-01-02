// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { isDark } from '../lib/daylight'
import { useUi } from '../state/store'
import { isFestive } from './when'
import { t } from '../lib/lang'

export function Greeting() {
  const evening = useUi((s) => isDark(s.time))
  const setTime = useUi((s) => s.setTime)
  if (!isFestive()) return null
  return (
    <p className="greeting">
      <span aria-hidden="true">🎄</span> {t('Merry Christmas')}<span className="greeting__more"> {t('and a Happy New Year')}</span>!{' '}
      {!evening && (
        <button type="button" onClick={() => setTime('evening')}>
          {t('See the lights')}
        </button>
      )}
    </p>
  )
}
