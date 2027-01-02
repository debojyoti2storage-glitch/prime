// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import type { Status } from '../data/schema'
import { STATUS_ICON, STATUS_LABEL } from '../lib/format'
import { t } from '../lib/lang'

export function StatusBadge({ status }: { status: Status }) {
  return (
    <span className={`status-badge status-${status}`}>
      <span aria-hidden="true">{STATUS_ICON[status]}</span> {t(STATUS_LABEL[status])}
    </span>
  )
}

export function SampleTag({ children = t('Sample data') }: { children?: string }) {
  return (
    <span className="sample-tag" title={t('Made-up figure for the demo. Real figures will come from the developer.')}>
      {children}
    </span>
  )
}
