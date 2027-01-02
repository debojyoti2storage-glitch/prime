// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { LOOKS } from '../lib/daylight'
import type { Light } from '../lib/light'
import { plasterTexture } from './facadeTextures'
import { groundTexture } from './groundTextures'
import { INTERIOR } from './interiorTextures'
import { KIT_TEXTURES } from './roofTextures'
import { skyLight } from './skyMaterial'
import { watch } from './textures'

class Half extends THREE.PMREMGenerator {
  _setSize() {
    ;(this as unknown as { _cubeSize: number })._cubeSize = 128
  }
}

export function bakeLight(name: Light): { size: number; levels: Float32Array[] } {
  const gl = new THREE.WebGLRenderer()
  const target = name === 'room' ? new Half(gl).fromScene(new RoomEnvironment(), 0.04) : skyLight(gl, name, LOOKS[name])
  const g = gl.getContext() as WebGL2RenderingContext
  const texture = (gl.properties.get(target.texture) as { __webglTexture: WebGLTexture }).__webglTexture
  g.bindFramebuffer(g.FRAMEBUFFER, g.createFramebuffer())
  const levels: Float32Array[] = []
  target.texture.mipmaps!.forEach(({ width }, level) => {
    for (const side of [1, 0, 2, 3, 4, 5]) {
      g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_CUBE_MAP_POSITIVE_X + side, texture, level)
      const a = new Float32Array(width * width * 4)
      g.readPixels(0, 0, width, width, g.RGBA, g.FLOAT, a)
      const mirrored = a.map((_, i) => a[(Math.floor(i / 4 / width) * width + (width - 1 - (Math.floor(i / 4) % width))) * 4 + (i % 4)]!)
      levels.push(mirrored)
    }
  })
  if (g.getError()) throw new Error('the graphics chip reports an error')
  return { size: target.width, levels }
}

export function bakeDrawn(): { name: string; width: number; height: number; points: Uint8ClampedArray }[] {
  const out: ReturnType<typeof bakeDrawn> = []
  watch((name, canvas) => out.push({ name, width: canvas.width, height: canvas.height, points: canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data }))
  for (const draw of [...Object.values(INTERIOR), ...Object.values(KIT_TEXTURES), plasterTexture, () => groundTexture.earth(false)]) draw()
  return out
}
