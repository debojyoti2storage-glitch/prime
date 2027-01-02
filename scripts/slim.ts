// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import * as THREE from 'three'

export function threeElements(source: string): string[] {
  const tags = [...source.matchAll(/<([a-z]\w*)/g)].map((m) => m[1]![0]!.toUpperCase() + m[1]!.slice(1))
  return [...new Set(tags)].filter((name) => name in THREE).sort()
}

export function projectElements(): string[] {
  const files = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.tsx'))
  return threeElements(files.map((f) => readFileSync(join('src', f), 'utf8')).join('\n'))
}

export function slimFiber(code: string, names: string[]): string | null {
  if (!code.includes('extend(THREE)')) return null
  return code.replace('extend(THREE)', () => `extend({ ${names.map((n) => `${n}: THREE.${n}`).join(', ')} })`)
}
