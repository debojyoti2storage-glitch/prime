// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { project, unitTypesFile } from '../data'
import { sunDirection } from '../lib/daylight'
import { bakeDaylight } from '../lib/daylightMap'
import { block7Geometry } from './block7'
import { SHED_CARS } from './carShed'
import { buildCars, type CarPlace } from './carShape'
import type { GroundKind } from './groundTextures'
import { BAY_CARS } from './grounds'
import { buildDeck, buildRoof } from './roofParts'
import { PARKED_CARS } from './stiltLayout'
import { buildFloor, buildStilt, underBuilding } from './stiltParts'
import { drawBlocks } from './streetBlocks'
import { drawStreet, wireGeometry } from './streetFurniture'
import { groundGeometry, shadeGeometry } from './streetGround'
import { Paint } from './streetKit'
import { TRAFFIC } from './streetLayout'
import { townGeometry } from './streetTown'
import { far } from './treesLayout'

export const LAID: GroundKind[] = ['grass', 'earth', 'track', 'paver', 'drive', 'asphalt', 'road']
export const CARS: CarPlace[] = TRAFFIC.filter((v) => v.kind === 'car').map((v) => ({ x: v.x, y: 0.03, z: v.z, turn: v.heading > 0 ? 0 : Math.PI, colour: v.colour, kind: v.body ?? 0 }))

export const buildStreet = (lite: boolean) => {
  const paint = new Paint()
  drawBlocks(paint, lite)
  const lights = drawStreet(paint, lite)
  return {
    site: paint.build(),
    seven: block7Geometry(lite),
    lights,
    land: groundGeometry('land'),
    laid: LAID.map(groundGeometry),
    water: groundGeometry('water'),
    town: townGeometry(lite),
    wires: wireGeometry(lite),
    shade: shadeGeometry(far(lite), sunDirection('day', project.orientation.roadBearing)),
  }
}
export const buildRooftop = (lite: boolean) => ({ walls: buildRoof(lite), deck: buildDeck(lite) })
export const buildParking = (lite: boolean) => ({ frame: buildStilt(lite), floor: buildFloor(lite) })

export const readyShapes = (lite: boolean): Record<string, unknown> => ({
  [`street|ground-${lite ? 'lite' : 'full'}`]: buildStreet(lite),
  [`street|roof-${lite}`]: buildRooftop(lite),
  [`street|stilt-${lite}`]: buildParking(lite),
  [`street|cars-road-${lite}`]: buildCars(CARS, lite),
  [`street|cars-parked-${lite}`]: buildCars(PARKED_CARS, lite, underBuilding),
  'street|cars-shed-true': buildCars(SHED_CARS, true),
  'street|cars-bays-true': buildCars(BAY_CARS, true),
})

export const readyRooms = (): Record<string, unknown> => Object.fromEntries(unitTypesFile.types.map((t) => [`flat-${t.id}|daylight`, bakeDaylight(t)]))
