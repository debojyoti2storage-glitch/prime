// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import MADE from './woods.json'

const tree = ([x, z, s]: number[]) => ({ x: x!, z: z!, s: s! })
export const TREES = MADE.trees.map(tree)
export const WOODS = MADE.woods.map(tree)
