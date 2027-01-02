// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { validateData } from '../src/data/validate'

function load(name: string): unknown {
  const path = resolve(import.meta.dirname, '..', 'data', name)
  try {
    return JSON.parse(readFileSync(path, 'utf8'))
  } catch (err) {
    console.error(`✖ data/${name} could not be read as JSON: ${(err as Error).message}`)
    process.exit(1)
  }
}

const { errors, data } = validateData({
  project: load('project.json'),
  unitTypes: load('unit-types.json'),
  units: load('units.json'),
})

if (errors.length) {
  console.error(`\n✖ Data validation failed (${errors.length} problem${errors.length > 1 ? 's' : ''}):\n`)
  for (const e of errors) console.error(`  • ${e}`)
  console.error('\nFix the files in /data and run "npm run validate" again.\n')
  process.exit(1)
}

const n = data!.units.units.length
console.log(`✔ Data OK: ${n} flats, ${data!.unitTypes.types.length} flat types, project "${data!.project.name}".`)
