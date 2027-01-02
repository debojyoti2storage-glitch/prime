// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { t } from './lang'
export function driveTime(km: number): string {
  const raw = (km / (km < 15 ? 19 : 30)) * 60
  const minutes = raw < 10 ? Math.max(1, Math.round(raw)) : Math.round(raw / 5) * 5
  const h = Math.floor(minutes / 60)
  return [h && t('{n} h', { n: h }), minutes % 60 && t('{n} min', { n: minutes % 60 })].filter(Boolean).join(' ')
}
