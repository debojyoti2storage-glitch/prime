// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { useShortlist } from '../state/shortlist'
import { t } from '../lib/lang'
import { Symbol } from './Symbol'

export function SaveButton({ id, compact = false }: { id: string; compact?: boolean }) {
  const saved = useShortlist((s) => s.ids.includes(id))
  const toggle = useShortlist((s) => s.toggle)
  return (
    <button
      type="button"
      className={`btn ${compact ? 'btn--icon' : 'save'}`}
      aria-pressed={saved}
      aria-label={t('Save flat {id}', { id })}
      title={saved ? t('On your shortlist') : t('Save to your shortlist')}
      onClick={() => toggle(id)}
    >
      <Symbol name="heart" filled={saved} />
      {!compact && <span className="save__text">{saved ? t('Saved') : t('Save')}</span>}
    </button>
  )
}
