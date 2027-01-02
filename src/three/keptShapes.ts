// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { hold, keep, take, type Group } from '../lib/kept'
import { pack, unpack } from './packShapes'

export function kept<T>(group: Group, name: string, work: () => T): T {
  const key = `${group}|${name}`
  const old = take(key)
  if (old) {
    keep(key, () => old)
    hold(key, old)
    return unpack(old) as T
  }
  const made = work()
  const plain = pack(made)
  keep(key, () => plain)
  hold(key, plain)
  return made
}
