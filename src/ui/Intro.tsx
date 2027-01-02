// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { useState } from 'react'
import '../styles/intro.css'
import { project } from '../data'
import { logoAge } from '../lib/logoAge'
import { INTRO } from './introMarkup'

export function Intro({ leaving = false, goesIn }: { leaving?: boolean; goesIn?: number }) {
  const [since] = useState(() => logoAge() ?? 0)
  return (
    <div
      className={`intro${leaving ? ' is-leaving' : goesIn !== undefined ? ' is-going' : ''}`}
      role="status"
      aria-label={project.name}
      style={{ '--since': `${Math.round(since)}ms`, '--wait': `${Math.round(goesIn ?? 0)}ms` } as React.CSSProperties}
      dangerouslySetInnerHTML={{ __html: INTRO }}
    />
  )
}
