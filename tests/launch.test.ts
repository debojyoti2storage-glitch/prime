import { describe, expect, it } from 'vitest'
import { launchBlockers } from '../scripts/launch'
import { project, unitsFile } from '../src/data'
import type { Project } from '../src/data/schema'

const ready: Project = {
  ...project,
  site: { url: 'https://example.in' },
  leads: { endpoint: 'https://example.in/lead' },
  rera: { ...project.rera, number: 'TEST/1', validUntil: '2030-01-31' },
}
const today = '2026-12-23'
const blockers = (change: Partial<Project> = {}, image = 'TEST/1', units = unitsFile) => launchBlockers({ project: { ...ready, ...change }, units, today, shareImagesFor: image }).map((b) => b.id)

describe('launch check', () => {
  it('passes when everything is there', () => {
    expect(blockers()).toEqual([])
  })
  it('stops a site without an address, enquiry receiver or registration number', () => {
    expect(blockers({ site: { url: null } })).toEqual(['site.url'])
    expect(blockers({ leads: { endpoint: null } })).toEqual(['leads.endpoint'])
    expect(blockers({ rera: { ...ready.rera, number: null } })).toContain('rera.number')
  })
  it('stops a registration that has run out, or whose end date nobody has given', () => {
    expect(blockers({ rera: { ...ready.rera, validUntil: '2023-12-31' } })).toEqual(['rera.validUntil'])
    expect(blockers({ rera: { ...ready.rera, validUntil: null } })).toEqual(['rera.validUntil'])
    expect(blockers({ rera: { ...ready.rera, validUntil: today } })).toEqual([])
  })
  it('stops sample figures, and share pictures made with another registration number', () => {
    expect(blockers({}, 'TEST/1', { ...unitsFile, sampleData: true })).toEqual(['units.sampleData'])
    expect(blockers({}, 'OLD/9')).toEqual(['share images'])
  })
  it('stops the site as it is today, for the reasons in PLACEHOLDERS.md', () => {
    expect(launchBlockers({ project, units: unitsFile, today, shareImagesFor: null }).map((b) => b.id)).toEqual(['rera.number', 'leads.endpoint'])
  })
})
