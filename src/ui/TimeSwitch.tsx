// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { useRef, type PointerEvent } from 'react'
import { TIMES, type TimeOfDay } from '../lib/daylight'
import { useUi } from '../state/store'
import { t } from '../lib/lang'

const NAMES: Record<TimeOfDay, string> = { day: 'Day', evening: 'Evening', night: 'Night' }
const SIGNS: Record<TimeOfDay, string> = {
  day: 'M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9ZM12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  evening: 'M6.5 17a5.5 5.5 0 0 1 11 0M2 17h20M6 21h12M12 5v3M4.2 9.2l1.6 1.6M19.8 9.2l-1.6 1.6',
  night: 'M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z',
}

const SKIES = {
  day: <path fill="#fff" d="M-4 40v-9a8 8 0 0 1 11-6 10 10 0 0 1 18 2 7 7 0 0 1 9 6 6 6 0 0 1 8 7ZM12 11a4 4 0 0 1 7-2 5 5 0 0 1 8 2 2.5 2.5 0 0 1 0 5H13a2.5 2.5 0 0 1-1-5Z" />,
  evening: (
    <>
      <circle cx="40" cy="28" r="19" fill="#ffd27a" opacity=".45" />
      <path fill="#6b2f6e" d="M0 40V30q11-8 22-1t20-2 20 1 18-3v15Z" />
      <path fill="#43204f" d="M0 40v-5q20-6 40-1t40-2v8Z" />
    </>
  ),
  night: (
    <>
      <path fill="#8d3fb8" opacity=".75" d="M38 40a7 7 0 0 1 9-6 9 9 0 0 1 16-2 8 8 0 0 1 17-1v9Z" />
      <path fill="#fff" d="m47 7 1.3 3.7L52 12l-3.7 1.3L47 17l-1.3-3.7L42 12l3.7-1.3ZM66 14l.9 2.1 2.1.9-2.1.9L66 20l-.9-2.1L63 17l2.1-.9Z" />
      <path stroke="#fff" strokeWidth="2" strokeLinecap="round" d="M58 7v.01M73 8v.01M56 21v.01M43 25v.01" />
    </>
  ),
}

export function TimeSwitch({ compact = false }: { compact?: boolean }) {
  const time = useUi((s) => s.time)
  const setTime = useUi((s) => s.setTime)
  const next = TIMES[(TIMES.indexOf(time) + 1) % TIMES.length]!
  const pull = useRef({ from: 0, done: false })
  const letGo = (e: PointerEvent<HTMLButtonElement>) => {
    if (Math.abs(e.clientX - pull.current.from) < 10) return
    pull.current.done = true
    const box = e.currentTarget.getBoundingClientRect()
    const third = Math.floor(((e.clientX - box.left) / box.width) * 3)
    setTime(third < 1 ? 'night' : third > 1 ? 'day' : 'evening')
  }
  return (
    <button
      type="button"
      className={`sky sky--${time}${compact ? ' sky--compact' : ''}`}
      aria-label={t('{now} light. Change to {next}', { now: t(NAMES[time]), next: t(NAMES[next]).toLowerCase() })}
      title={t('Change to {next}', { next: t(NAMES[next]).toLowerCase() })}
      onPointerDown={(e) => {
        pull.current = { from: e.clientX, done: false }
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerUp={letGo}
      onClick={() => {
        if (!pull.current.done) setTime(next)
        pull.current.done = false
      }}
    >
      <span className="sky__track" aria-hidden="true">
        {TIMES.map((s) => (
          <svg key={s} className={`sky__view sky__view--${s}`} viewBox="0 0 80 40" preserveAspectRatio="xMidYMid slice">
            {SKIES[s]}
          </svg>
        ))}
        <span className="sky__knob">
          <svg viewBox="0 0 24 24" width="18" height="18" fill={time === 'night' ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
            <path d={SIGNS[time]} />
          </svg>
        </span>
      </span>
    </button>
  )
}
