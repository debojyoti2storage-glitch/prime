// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { readShapes, unzip } from './shapeFile'

self.onmessage = (e: MessageEvent<ArrayBuffer>) =>
  void unzip(e.data).then((file) => {
    const things = readShapes(file)
    const lists = new Set<Transferable>()
    const find = (v: unknown): void => {
      if (ArrayBuffer.isView(v)) lists.add(v.buffer as ArrayBuffer)
      else if (v && typeof v === 'object') Object.values(v).forEach(find)
    }
    find(things)
    self.postMessage(things, { transfer: [...lists] })
  }, () => self.postMessage(null))
