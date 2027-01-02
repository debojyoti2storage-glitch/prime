// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { project } from '../data'

export interface FestiveSetting {
  show: boolean
  until: string
}

export function festiveOn({ show, until }: FestiveSetting, now: Date, search: string): boolean {
  const asked = new URLSearchParams(search).get('festive')
  if (asked === 'no' || asked === 'yes') return asked === 'yes'
  return show && now <= new Date(`${until}T23:59:59+05:30`)
}

let answer: boolean | undefined
export const isFestive = (): boolean => (answer ??= festiveOn(project.festive, new Date(), window.location.search))
