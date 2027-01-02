// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
export function viewSearch(search: string, furnished: boolean): string {
  const params = new URLSearchParams(search)
  if (furnished) params.delete('furnished')
  else params.set('furnished', 'no')
  const text = params.toString()
  return text ? `?${text.replace(/=(?=&|$)/g, '')}` : ''
}
