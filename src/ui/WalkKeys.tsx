// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import type { PointerEvent } from 'react'
import { t } from '../lib/lang'

const press = (type: 'keydown' | 'keyup', code: string) => window.dispatchEvent(new KeyboardEvent(type, { code, cancelable: true }))

const BUTTONS = [
  { code: 'KeyW', label: 'Walk forward', turn: 0 },
  { code: 'KeyQ', label: 'Turn left', turn: -90 },
  { code: 'KeyS', label: 'Walk backward', turn: 180 },
  { code: 'KeyE', label: 'Turn right', turn: 90 },
]

export function WalkKeys() {
  return (
    <div className="walk-keys" role="group" aria-label={t('Walk and turn: hold a key')}>
      {BUTTONS.map(({ code, label, turn }) => {
        const release = () => press('keyup', code)
        return (
          <button
            key={code}
            type="button"
            aria-label={t(label)}
            onPointerDown={(e: PointerEvent<HTMLButtonElement>) => {
              e.currentTarget.setPointerCapture(e.pointerId)
              press('keydown', code)
            }}
            onLostPointerCapture={release}
            onClick={(e) => {
              if (e.detail > 0) return
              press('keydown', code)
              setTimeout(release, 400)
            }}
          >
            <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" style={{ transform: `rotate(${turn}deg)` }}>
              <path d="M5 15.5 12 8.5l7 7" />
            </svg>
          </button>
        )
      })}
    </div>
  )
}
