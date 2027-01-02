// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { Suspense, lazy, useCallback, useState } from 'react'
import { getUnit, isDivided } from '../data'
import { t } from '../lib/lang'
import { Symbol } from './Symbol'

const PrintSheet = lazy(() => import('./PrintSheet'))

export function PrintButton({ id }: { id: string }) {
  const [step, setStep] = useState<'idle' | 'loading' | 'ready' | 'failed'>('idle')
  const unit = getUnit(id)
  const ready = useCallback(() => {
    setStep('ready')
    window.print()
  }, [])
  const fail = useCallback(() => setStep('failed'), [])
  if (!unit || isDivided(unit)) return null
  return (
    <>
      <button
        type="button"
        className="btn btn--icon print-btn"
        aria-label={t('Print flat {id}', { id })}
        title={t('Print, or save as PDF')}
        aria-busy={step === 'loading'}
        onClick={() => (step === 'ready' ? window.print() : setStep('loading'))}
      >
        <Symbol name="printer" />
      </button>
      <span className="print-btn__note" role="status">
        {step === 'loading' && t('Preparing the pages…')}
        {step === 'failed' && t('The pages could not be loaded. Please try again.')}
      </span>
      {(step === 'loading' || step === 'ready') && (
        <Suspense>
          <PrintSheet unit={unit} onReady={ready} onFail={fail} />
        </Suspense>
      )}
    </>
  )
}
