// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { SphereGeometry } from 'three'

export function pictureSphere(): SphereGeometry {
  const ball = new SphereGeometry(10, 64, 32)
  ball.scale(-1, 1, 1)
  ball.rotateY(-Math.PI / 2)
  return ball
}
