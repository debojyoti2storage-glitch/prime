// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { existsSync, readFileSync } from 'node:fs'
import { project, unitsFile } from '../src/data'
import { launchBlockers } from './launch'

const label = 'public/share/registration.txt'
const blockers = launchBlockers({
  project,
  units: unitsFile,
  today: new Date().toISOString().slice(0, 10),
  shareImagesFor: (existsSync(label) && readFileSync(label, 'utf8').trim()) || null,
})
if (blockers.length) {
  console.log(`\n✖ Not ready to launch. ${blockers.length} thing${blockers.length > 1 ? 's' : ''} to settle:\n`)
  for (const b of blockers) console.log(`  • ${b.id}: ${b.what}`)
} else console.log('\n✔ Nothing in the data stops the launch.')
if (!project.pricing.show) console.log('\nNote: prices are hidden ("Price on request").')
console.log("\nA computer cannot check this: has the developer's legal adviser read the final text?\n")
process.exitCode = blockers.length ? 1 : 0
