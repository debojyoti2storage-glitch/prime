import type { Status } from '../data/schema'
import { STATUS_ICON, STATUS_LABEL } from '../lib/format'

export function StatusBadge({ status }: { status: Status }) {
  return (
    <span className={`status-badge status-${status}`}>
      <span aria-hidden="true">{STATUS_ICON[status]}</span> {STATUS_LABEL[status]}
    </span>
  )
}

export function SampleTag({ children = 'Sample data' }: { children?: string }) {
  return (
    <span className="sample-tag" title="Made-up figure for the demo. Real figures will come from the developer.">
      {children}
    </span>
  )
}
