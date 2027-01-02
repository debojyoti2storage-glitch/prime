// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
export type Photo = 'lawn' | 'paver' | 'asphalt' | 'road' | 'track' | 'leaves'
export const here = new Map<string, ImageBitmap>()

export const photo = (name: Photo) => here.get(name)
export const drawn = (name: string) => here.get(name)
