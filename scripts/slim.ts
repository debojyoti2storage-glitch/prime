/**
 * React Three Fiber takes in the whole of Three.js, in case a page uses any of it. This finds the parts
 * our pages draw with, so that the build can leave out the rest (about a fifth of the largest file).
 */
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

/** Null when the library has changed and the line to replace is not there. */
export function slimFiber(code: string, names: string[]): string | null {
  if (!code.includes('extend(THREE)')) return null
  return code.replace('extend(THREE)', () => `extend({ ${names.map((n) => `${n}: THREE.${n}`).join(', ')} })`)
}
