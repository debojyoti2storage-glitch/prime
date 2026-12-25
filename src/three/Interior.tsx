import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { getSlot, getType } from '../data'
import type { Unit, UnitType } from '../data/schema'
import { FestiveRoom } from '../festive/FestiveRoom'
import { festiveRoom, withoutPlants } from '../festive/room'
import { isFestive } from '../festive/when'
import { LOOKS } from '../lib/daylight'
import { contactShadows, cutAt, interiorParts, slabParts, type ModelName } from '../lib/interior'
import { useUi } from '../state/store'
import { arriving, loadModel, modelsHere, type Model } from './assets'
import { addScan, castsShadow, isClear, materialFor, mirrorOf, modelMaterial } from './interiorMaterials'
import { elevation, toWorldX, toWorldZ } from './layout'
import { buildMeshes, buildShadows, type Bucket } from './partGeometry'
import { modelMeshes } from './modelMeshes'
import { roomLight, type RoomDials } from './roomLight'

/** Height at which the dollhouse is sliced open, metres. */
export const CUT = 1.4

function drop(m: THREE.Material) {
  const { map, normalMap } = m as THREE.MeshStandardMaterial
  map?.dispose()
  normalMap?.dispose()
  m.dispose()
}

const NO_MODELS = new Map<ModelName, Model>()

/**
 * The models of a flat, all at once: the shapes are rebuilt when they come, which is far too much work to do for each one.
 * Models from an earlier visit are there from the first picture on, so nothing is built twice.
 */
function useModels(names: string): Map<ModelName, Model> {
  const wanted = useMemo(() => (names ? (names.split(',') as ModelName[]) : []), [names])
  const ready = useMemo(() => modelsHere(wanted), [wanted])
  const [late, setLate] = useState(NO_MODELS)
  const release = useRef(() => {})
  useEffect(() => {
    if (ready) return
    // The view counts as finished only once the models stand in it, not when their files have come.
    let holding = true
    arriving.count++
    const letGo = () => {
      if (holding) arriving.count--
      holding = false
    }
    release.current = letGo
    let left = false
    // If one fails to load, its drawn stand-in simply stays.
    void Promise.allSettled(wanted.map(loadModel)).then((all) => {
      if (!left) setLate(new Map(all.flatMap((r, i) => (r.status === 'fulfilled' ? [[wanted[i]!, r.value]] : []))))
    })
    return () => {
      left = true
      letGo()
    }
  }, [wanted, ready])
  useEffect(() => {
    if (late !== NO_MODELS) release.current()
  }, [late])
  return ready ?? late
}

/** The surfaces of one flat type, made when first needed and kept while the furniture comes and goes. */
function paintbox(type: UnitType, lite: boolean, dials: RoomDials, onChange: () => void) {
  const made = new Map<Bucket, THREE.Material>()
  const ofModels = new Map<THREE.Material, THREE.Material>()
  let gone = false
  const light = roomLight(type, dials, isFestive() ? festiveRoom(type).lamps : [])
  return {
    get(bucket: Bucket): THREE.Material {
      let m = made.get(bucket)
      if (!m) {
        made.set(bucket, (m = materialFor(bucket, lite)))
        if (!isClear(bucket)) light.apply(m, mirrorOf(bucket, lite))
        const waiting = m
        // One new picture when the last file is in, not one for each: on a slow device every one takes seconds.
        const redraw = () => arriving.count === 0 && onChange()
        // Without the scan the drawn pattern stays.
        addScan(m, bucket, lite).then((changed) => (gone ? drop(waiting) : changed && redraw()), redraw)
      }
      return m
    },
    lit: (m: THREE.Material) => light.apply(m),
    /** A model keeps its own pictures but gets the light of our rooms. */
    ofModel(own: THREE.MeshStandardMaterial): THREE.Material {
      let m = ofModels.get(own)
      if (!m) {
        ofModels.set(own, (m = modelMaterial(own, lite)))
        light.apply(m)
      }
      return m
    },
    dispose() {
      gone = true
      for (const m of ofModels.values()) m.dispose()
      light.dispose()
      for (const m of made.values()) drop(m)
    },
  }
}

/** One flat at its true place in the building, furnished or empty. Each type is built once and mirrored or turned. */
export function Interior({ unit, open, lite, groupRef }: { unit: Unit; open: boolean; lite: boolean; groupRef?: React.Ref<THREE.Group> }) {
  const type = getType(unit.type)
  const slot = getSlot(unit.position)
  const invalidate = useThree((s) => s.invalidate)
  const gl = useThree((s) => s.gl)
  const time = useUi((s) => s.time)
  const furnished = useUi((s) => s.furnished)
  const dials = useMemo<RoomDials>(() => ({ outside: { value: 1 }, lamps: { value: 0 }, accents: { value: 0 }, shaping: { value: 1 } }), [])

  const paint = useMemo(() => paintbox(type, lite, dials, invalidate), [type, lite, dials, invalidate])
  const shadeMaterial = useMemo(() => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }), [])
  const festive = furnished && isFestive()
  const parts = useMemo(() => {
    const all = festive ? [...interiorParts(withoutPlants(type)), ...festiveRoom(type).parts] : interiorParts(type, furnished)
    return open ? [...cutAt(all, CUT), ...slabParts(type)] : all
  }, [type, open, furnished, festive])
  const names = useMemo(() => [...new Set(parts.flatMap((p) => p.model ?? []))].sort().join(), [parts])
  const models = useModels(names)
  const shapes = useMemo(() => ({
    shade: buildShadows(contactShadows(type, furnished)),
    surfaces: [...buildMeshes(parts.filter((p) => !(p.standIn && models.has(p.standIn))), lite)],
    models: modelMeshes(parts, models),
  }), [type, parts, models, lite, furnished])

  useLayoutEffect(() => {
    dials.outside.value = LOOKS[time].indoors
    // With table lamps on, the ceiling lamps are turned down: pools of light instead of an even glow.
    dials.lamps.value = LOOKS[time].lamps * (furnished ? 0.6 : 1)
    // With the ceiling off, light falls in from above as well.
    dials.shaping.value = open ? 0.6 : 1
    dials.accents.value = furnished ? (time === 'evening' ? (open ? 3.2 : 2.4) : 1.25) : 0
    ;(paint.get('glow') as THREE.MeshStandardMaterial).emissiveIntensity = time === 'evening' ? 2.4 : 0.9
    invalidate()
  }, [time, open, furnished, dials, paint, invalidate])

  // Give the memory back when the furniture changes or the visitor leaves the flat.
  useEffect(() => {
    gl.shadowMap.needsUpdate = true
    invalidate()
    return () => {
      shapes.shade.dispose()
      for (const [, geometry] of shapes.surfaces) geometry.dispose()
      for (const { geometry } of shapes.models) geometry.dispose()
    }
  }, [shapes, gl, invalidate])
  useEffect(() => () => paint.dispose(), [paint])
  useEffect(() => () => shadeMaterial.dispose(), [shadeMaterial])

  return (
    <group
      ref={groupRef}
      position={[toWorldX(slot.origin[0]), elevation(unit.floor), toWorldZ(slot.origin[1])]}
      rotation-y={(-slot.rotation * Math.PI) / 180}
    >
      <group scale-x={slot.mirrored ? -1 : 1}>
        <mesh name="shade" geometry={shapes.shade} material={shadeMaterial} />
        {shapes.surfaces.map(([bucket, geometry]) => (
          <mesh key={bucket} name={bucket} geometry={geometry} material={paint.get(bucket)} castShadow={castsShadow(bucket)} receiveShadow={!isClear(bucket)} />
        ))}
        {festive && <FestiveRoom type={type} open={open} cut={CUT} lite={lite} light={paint.lit} />}
        {shapes.models.map(({ name, geometry, material }) => (
          <mesh key={name} name={name} geometry={geometry} material={paint.ofModel(material)} castShadow receiveShadow />
        ))}
      </group>
    </group>
  )
}

/** Soft all-round light, so floors and tiles shine a little. */
export function SoftLight({ intensity }: { intensity: number }) {
  const { gl, scene, invalidate } = useThree()
  useEffect(() => {
    const generator = new THREE.PMREMGenerator(gl)
    const room = new RoomEnvironment()
    const target = generator.fromScene(room, 0.04)
    scene.environment = target.texture
    scene.environmentIntensity = intensity
    invalidate()
    return () => {
      scene.environment = null
      target.dispose()
      room.dispose()
      generator.dispose()
    }
  }, [gl, scene, intensity, invalidate])
  return null
}
