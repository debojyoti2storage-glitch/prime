// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { here, type Photo } from './photos'

const PHOTOS: Record<Photo, string> = {
  lawn: new URL('../assets/ground/lawn.webp', import.meta.url).href,
  paver: new URL('../assets/ground/paver.webp', import.meta.url).href,
  asphalt: new URL('../assets/ground/asphalt.webp', import.meta.url).href,
  road: new URL('../assets/ground/road.webp', import.meta.url).href,
  track: new URL('../assets/ground/track.webp', import.meta.url).href,
  leaves: new URL('../assets/ground/leaves.webp', import.meta.url).href,
}
const DRAWN = Object.fromEntries(
  Object.entries(import.meta.glob<string>('../assets/drawn/*.webp', { eager: true, query: '?url', import: 'default' })).map(([path, url]) => [path.split('/').pop()!.replace('.webp', ''), url]),
)

async function one(name: string, url: string): Promise<void> {
  const answer = await fetch(url)
  if (!answer.ok) return
  const turned = name === 'leaves' ? 'from-image' : 'flipY'
  here.set(name, await createImageBitmap(await answer.blob(), { imageOrientation: turned, premultiplyAlpha: name === 'leaves' ? 'default' : 'none', colorSpaceConversion: 'none' }))
}

const asked = new Map<string, Promise<void>>()
export function fetchPhotos(group: 'street' | 'rooms'): Promise<void> {
  let p = asked.get(group)
  if (!p) {
    const files = [...(group === 'street' ? Object.entries(PHOTOS) : []), ...Object.entries(DRAWN).filter(([name]) => name.startsWith(group))]
    p = Promise.race([Promise.allSettled(files.map(([name, url]) => one(name, url))).then(() => {}), new Promise<void>((r) => setTimeout(r, 6000))])
    asked.set(group, p)
  }
  return p
}
