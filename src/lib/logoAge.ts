// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
export function logoAge(): number | null {
  const moving = document.querySelector('.intro__logo')?.getAnimations?.()[0]
  return moving ? Math.max(0, performance.now() - Number(moving.startTime ?? document.timeline.currentTime)) : null
}
