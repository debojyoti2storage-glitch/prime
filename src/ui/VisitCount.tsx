// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { useEffect, useState } from 'react'
import { bookingsUrl } from '../lib/env'
import { countVisit } from '../lib/visits'
import { t } from '../lib/lang'

let asked: Promise<number | null> | undefined

export function VisitCount() {
  const [visits, setVisits] = useState<number | null>(null)
  useEffect(() => {
    let here = true
    if (!bookingsUrl || (navigator.webdriver && !bookingsUrl.includes('.test/'))) return
    asked ??= countVisit(bookingsUrl, new Date().toDateString(), localStorage)
    void asked.then((n) => here && setVisits(n))
    return () => {
      here = false
    }
  }, [])
  if (!visits) return null
  return <span className="legal__visits">{visits === 1 ? t('1 visit') : t('{n} visits', { n: visits.toLocaleString('en-IN') })}</span>
}
