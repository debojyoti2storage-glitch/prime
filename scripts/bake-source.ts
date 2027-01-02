// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { REVISION } from 'three'
import { project } from '../src/data'
import { TIMES, sunDirection } from '../src/lib/daylight'
import { lookIn } from '../src/lib/weather'

const text = (file: string) => readFileSync(`src/three/${file}.ts`, 'utf8').replace(/\r/g, '')
const sign = (things: unknown) => createHash('sha256').update(JSON.stringify(things)).digest('hex').slice(0, 16)

export const drawnSource = () => sign(['textures', 'interiorTextures', 'roofTextures', 'facadeTextures', 'groundTextures'].map(text))

export function lightSource(): string {
  const looks = TIMES.map((t) => {
    const { zenith, horizon, glow, glowStrength, clouds, cover, shade, disc, discSize, stars } = lookIn(t, null)
    return [zenith, horizon, glow, glowStrength, clouds, cover, shade, disc, discSize, stars, sunDirection(t, project.orientation.roadBearing)]
  })
  return sign([text('skyMaterial'), looks, REVISION])
}
