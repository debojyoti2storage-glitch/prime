import { useState } from 'react'
import { project } from '../data'
import { siteRoot } from '../lib/env'

type Outcome = 'copied' | 'show-link' | null

/** Shares a flat's address: the device's share menu, else the clipboard, else a field to copy from. */
export function ShareButton({ id }: { id: string }) {
  const [outcome, setOutcome] = useState<Outcome>(null)
  const url = `${siteRoot()}/flat/${id}`

  async function share() {
    setOutcome(null)
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: `Flat ${id}, ${project.name}`, url })
        return
      } catch (e) {
        // The visitor closed the share menu: nothing more to do.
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
        Share
      </button>
      <div className="share-result" role="status">
        {outcome === 'copied' && 'Link copied'}
        {outcome === 'show-link' && (
          <label>
            Link to flat {id}
            <input readOnly value={url} onFocus={(e) => e.currentTarget.select()} />
          </label>
        )}
      </div>
    </>
  )
}
