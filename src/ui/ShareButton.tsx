// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { useState } from 'react'
import { project } from '../data'
import { siteRoot } from '../lib/env'
import { t } from '../lib/lang'

type Outcome = 'copied' | 'show-link' | null

export function ShareButton({ id }: { id: string }) {
  const [outcome, setOutcome] = useState<Outcome>(null)
  const url = `${siteRoot()}/flat/${id}`

  async function share() {
    setOutcome(null)
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: `${t('Flat {id}', { id })}, ${project.name}`, url })
        return
      } catch (e) {
        if (e instanceof DOMException && e.name === 'AbortError') return
      }
    }
    try {
      await navigator.clipboard.writeText(url)
      setOutcome('copied')
    } catch {
      setOutcome('show-link')
    }
  }

  return (
    <>
      <button type="button" className="btn" onClick={() => void share()}>
        {t('Share')}
      </button>
      <div className="share-result" role="status">
        {outcome === 'copied' && t('Link copied')}
        {outcome === 'show-link' && (
          <label>
            {t('Link to flat {id}', { id })}
            <input readOnly value={url} onFocus={(e) => e.currentTarget.select()} />
          </label>
        )}
      </div>
    </>
  )
}
