// Copyright (c) 2026 Mindplus IT Solutions Private Limited. All rights reserved. No licence is granted: do not copy, reuse or train AI on this code. See LICENSE.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { getSlot, getType } from '../data'
import type { Unit, UnitType } from '../data/schema'
import { FestiveRoom } from '../festive/FestiveRoom'
import { festiveRoom } from '../festive/room'
import { isFestive } from '../festive/when'
import { LOOKS, isDark } from '../lib/daylight'
import { contactShadows, type ModelName } from '../lib/interior'
import { useLook, useUi } from '../state/store'
import { arriving, loadModel, modelsHere, type Model } from './assets'
import { surfaces } from './flatMeshes'
import { CUT, partsOf, standingIn } from './flatShapes'
import { readyLight } from './softLight'
import { addScan, castsShadow, isClear, materialFor, mirrorOf, modelMaterial } from './interiorMaterials'
import { elevation, toWorldX, toWorldZ } from './layout'
import { buildMeshes, buildShadows, type Bucket } from './partGeometry'
import { modelMeshes } from './modelMeshes'
import { roomLight, type RoomDials } from './roomLight'

function drop(m: THREE.Material) {
  const { map, normalMap } = m as THREE.MeshStandardMaterial
  map?.dispose()
  normalMap?.dispose()
  m.dispose()
}

const NO_MODELS = new Map<ModelName, Model>()

function useModels(names: string): Map<ModelName, Model> {
  const wanted = useMemo(() => (names ? (names.split(',') as ModelName[]) : []), [names])
  const ready = useMemo(() => modelsHere(wanted), [wanted])
  const [late, setLate] = useState(NO_MODELS)
  const release = useRef(() => {})
  useEffect(() => {
    if (ready) return
    let holding = true
    arriving.count++
    const letGo = () => {
      if (holding) arriving.count--
      holding = false
    }
    release.current = letGo
    let left = false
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
        const redraw = () => arriving.count === 0 && onChange()
        addScan(m, bucket, lite).then((changed) => (gone ? drop(waiting) : changed && redraw()), redraw)
      }
      return m
    },
    lit: (m: THREE.Material) => light.apply(m),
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

export function Interior({ unit, open, lite, groupRef }: { unit: Unit; open: boolean; lite: boolean; groupRef?: React.Ref<THREE.Group> }) {
  const type = getType(unit.type)
  const slot = getSlot(unit.position)
  const invalidate = useThree((s) => s.invalidate)
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const time = useUi((s) => s.time)
  const look = useLook()
  const furnished = useUi((s) => s.furnished)
  const dials = useMemo<RoomDials>(() => ({ outside: { value: 1 }, lamps: { value: 0 }, accents: { value: 0 }, shaping: { value: 1 } }), [])

  const paint = useMemo(() => paintbox(type, lite, dials, invalidate), [type, lite, dials, invalidate])
  const shadeMaterial = useMemo(() => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }), [])
  const festive = furnished && isFestive()
  const parts = useMemo(() => partsOf(type, open, furnished, festive), [type, open, furnished, festive])
  const names = useMemo(() => [...new Set(parts.flatMap((p) => p.model ?? []))].sort().join(), [parts])
  const models = useModels(names)
  const fixed = useMemo(() => ({
    shade: buildShadows(contactShadows(type, furnished)),
    surfaces: surfaces(type, open, furnished, festive, lite),
  }), [type, lite, furnished, festive, open])
  const furniture = useMemo(() => ({ standIns: [...buildMeshes(standingIn(parts, models), lite)], models: modelMeshes(parts, models) }), [parts, models, lite])

  useLayoutEffect(() => {
    dials.outside.value = open ? LOOKS[time].indoors : look.indoors
    dials.lamps.value = LOOKS[time].lamps * (furnished ? 0.6 : 1)
    dials.shaping.value = open ? 0.6 : 1
    dials.accents.value = furnished ? (isDark(time) ? (open ? 3.2 : 2.4) : 1.25) : 0
    ;(paint.get('glow') as THREE.MeshStandardMaterial).emissiveIntensity = isDark(time) ? 2.4 : 0.9
    invalidate()
  }, [time, look, open, furnished, dials, paint, invalidate])

  useLayoutEffect(() => {
    scene.userData.prepared = false
  }, [scene, fixed, furniture])

  useEffect(() => {
    gl.shadowMap.needsUpdate = true
    invalidate()
  }, [fixed, furniture, gl, invalidate])
  useEffect(() => () => {
    fixed.shade.dispose()
    for (const [, geometry] of fixed.surfaces) geometry.dispose()
  }, [fixed])
  useEffect(() => () => {
    for (const [, geometry] of furniture.standIns) geometry.dispose()
    for (const { geometry } of furniture.models) geometry.dispose()
  }, [furniture])
  useEffect(() => () => paint.dispose(), [paint])
  useEffect(() => () => shadeMaterial.dispose(), [shadeMaterial])

  return (
    <group
      ref={groupRef}
      position={[toWorldX(slot.origin[0]), elevation(unit.floor), toWorldZ(slot.origin[1])]}
      rotation-y={(-slot.rotation * Math.PI) / 180}
    >
      <group scale-x={slot.mirrored ? -1 : 1}>
        <mesh name="shade" geometry={fixed.shade} material={shadeMaterial} />
        {[fixed.surfaces, furniture.standIns].map((list, i) =>
          list.map(([bucket, geometry]) => (
            <mesh key={`${bucket}-${i}`} name={bucket} geometry={geometry} material={paint.get(bucket)} castShadow={castsShadow(bucket)} receiveShadow={!isClear(bucket)} />
          )),
        )}
        {festive && <FestiveRoom type={type} open={open} cut={CUT} lite={lite} light={paint.lit} />}
        {furniture.models.map(({ name, geometry, material }) => (
          <mesh key={name} name={name} geometry={geometry} material={paint.ofModel(material)} castShadow receiveShadow />
        ))}
      </group>
    </group>
  )
}

export function SoftLight({ intensity }: { intensity: number }) {
  const { gl, scene, invalidate } = useThree()
  useEffect(() => {
    const ready = readyLight('room')
    if (ready) {
      scene.environment = ready
      invalidate()
      return () => {
        scene.environment = null
        ready.dispose()
      }
    }
    const generator = new THREE.PMREMGenerator(gl)
    const room = new RoomEnvironment()
    const target = generator.fromScene(room, 0.04)
    scene.environment = target.texture
    invalidate()
    return () => {
      scene.environment = null
      target.dispose()
      room.dispose()
      generator.dispose()
    }
  }, [gl, scene, invalidate])
  useEffect(() => {
    scene.environmentIntensity = intensity
    invalidate()
  }, [scene, intensity, invalidate])
  return null
}
