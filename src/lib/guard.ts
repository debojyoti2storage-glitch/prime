// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
const TOOLS = ['KeyI', 'KeyJ', 'KeyC']

export function isToolKey(e: Pick<KeyboardEvent, 'code' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'altKey'>): boolean {
  if (e.code === 'F12') return true
  const main = e.ctrlKey || e.metaKey
  if (main && (e.shiftKey || e.altKey) && TOOLS.includes(e.code)) return true
  return main && !e.shiftKey && (e.code === 'KeyU' || e.code === 'KeyS')
}

export function guard(page: Document = document) {
  const typing = (e: Event) => e.target instanceof Element && e.target.closest('input, textarea') !== null
  page.addEventListener('contextmenu', (e) => typing(e) || e.preventDefault())
  page.addEventListener('dragstart', (e) => e.target instanceof HTMLImageElement && e.preventDefault())
  page.addEventListener('keydown', (e) => isToolKey(e) && e.preventDefault())
}
