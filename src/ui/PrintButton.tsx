import { Suspense, lazy, useCallback, useState } from 'react'
import { getUnit, isDivided } from '../data'

const PrintSheet = lazy(() => import('./PrintSheet'))

/** Printer icon: prints four pages about a flat, or saves them as a PDF. A divided flat has no drawing to print. */
export function PrintButton({ id }: { id: string }) {
  const [step, setStep] = useState<'idle' | 'loading' | 'ready' | 'failed'>('idle')
  const unit = getUnit(id)
  const ready = useCallback(() => {
    setStep('ready')
    // The pages stay in place, hidden, because phones read them after print() has returned.
    window.print()
  }, [])
  const fail = useCallback(() => setStep('failed'), [])
  if (!unit || isDivided(unit)) return null
  return (
    <>
      <button
        type="button"
        className="btn print-btn"
        aria-label={`Print flat ${id}`}
        title="Print, or save as PDF"
        aria-busy={step === 'loading'}
        onClick={() => (step === 'ready' ? window.print() : setStep('loading'))}
      >
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
          <path d="M7 8V3h10v5M7 17H4V8h16v9h-3M7 13.5h10V21H7z" />
        </svg>
      </button>
      <span className="print-btn__note" role="status">
        {step === 'loading' && 'Preparing the pages…'}
        {step === 'failed' && 'The pages could not be loaded. Please try again.'}
      </span>
      {(step === 'loading' || step === 'ready') && (
        <Suspense>
          <PrintSheet unit={unit} onReady={ready} onFail={fail} />
        </Suspense>
      )}
    </>
  )
}
