// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { project } from '../data'
import type { Unit } from '../data/schema'
import { t } from '../lib/lang'

export function OfferNote({ flats }: { flats: Unit[] }) {
  const { offer } = project
  if (!offer?.show || !flats.some((u) => u.status === 'available' && u.type === offer.type)) return null
  return (
    <p className="offer">
      <span className="offer__label">{t('Offer:')}</span> {t(offer.text)}{t('.')} <span className="offer__terms">{t(offer.terms)}{t('.')}</span>
    </p>
  )
}
