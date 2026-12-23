/** What still stops the site from being launched. Used by `npm run launch-check` and by the build. */
import type { Project, UnitsFile } from '../src/data/schema'

export interface Blocker {
  id: string
  what: string
}

interface State {
  project: Project
  units: UnitsFile
  /** yyyy-mm-dd */
  today: string
  /** Registration number shown on the pictures in public/share, or null if they show none. */
  shareImagesFor: string | null
}

export function launchBlockers({ project, units, today, shareImagesFor }: State): Blocker[] {
  const { rera } = project
  const found: Blocker[] = []
  const stop = (id: string, what: string) => found.push({ id, what })

  if (!rera.number) stop('rera.number', 'The WBRERA registration number of this block is missing. By law every advertisement must show it.')
  else if (!rera.validUntil) stop('rera.validUntil', 'Nobody has entered the date until which the WBRERA registration is valid.')
  else if (rera.validUntil < today) stop('rera.validUntil', `The WBRERA registration ended on ${rera.validUntil}. Enter the date of the latest extension.`)
  if (rera.number && shareImagesFor !== rera.number)
    stop('share images', 'The pictures for shared links do not show the registration number. Run "npm run share-images".')
  if (units.sampleData || project.pricing.sampleData) stop('units.sampleData', 'Prices or areas are still marked as sample data.')
  if (!project.leads.endpoint) stop('leads.endpoint', 'The enquiry form has nowhere to send enquiries, so it runs in demo mode.')
  if (!project.site.url) stop('site.url', "The site's public address is missing, so shared links show no picture.")
  return found
}
