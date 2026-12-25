/** Decides whether the Christmas and New Year look is on. Everything about it lives in this folder. */
import { project } from '../data'

export interface FestiveSetting {
  show: boolean
  /** Last day it is shown, yyyy-mm-dd. */
  until: string
}

/** `?festive=no` leaves it out and `?festive=yes` shows it, whatever the settings say. */
export function festiveOn({ show, until }: FestiveSetting, now: Date, search: string): boolean {
  const asked = new URLSearchParams(search).get('festive')
  if (asked === 'no' || asked === 'yes') return asked === 'yes'
  return show && now <= new Date(`${until}T23:59:59+05:30`)
}

let answer: boolean | undefined
/** Asked once per visit, so that it never changes under the visitor's eyes. */
export const isFestive = (): boolean => (answer ??= festiveOn(project.festive, new Date(), window.location.search))
