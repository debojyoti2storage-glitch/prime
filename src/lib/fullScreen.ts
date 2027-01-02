// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
const LEFT = 'left-full-screen'

export function fullScreenOnTap() {
  const page = document.documentElement
  if (!document.fullscreenEnabled || !page.requestFullscreen) return

  const fill = (event: Event) => {
    const target = event.target as Element
    if (event.type === 'pointerup' && target.tagName !== 'CANVAS') return
    if (document.fullscreenElement || sessionStorage.getItem(LEFT)) return
    const link = target.closest?.('a')
    if (link && (link.target === '_blank' || link.origin !== location.origin)) return
    if (document.querySelector('dialog[open]')) return
    page.requestFullscreen({ navigationUI: 'hide' }).catch(() => {})
  }
  window.addEventListener('click', fill)
  window.addEventListener('pointerup', fill)
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement) sessionStorage.setItem(LEFT, '1')
  })
}
