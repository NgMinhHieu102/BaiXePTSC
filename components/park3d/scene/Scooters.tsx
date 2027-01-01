'use client'

import { useLayoutEffect, useMemo, useRef } from 'react'
import { useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Bike } from '@/lib/plan/types'
import { bikeColor } from '../palette'

type MatKey = 'paint' | 'rubber' | 'dark' | 'metal' | 'chrome' | 'light' | 'tail' | 'plate'

const KEYS: MatKey[] = ['paint', 'rubber', 'dark', 'metal', 'chrome', 'light', 'tail', 'plate']

interface Ops {
  rot?: [number, number, number]
  pos?: [number, number, number]
  scale?: [number, number, number]
}

function tf<T extends THREE.BufferGeometry>(geo: T, ops: Ops): T {
  if (ops.scale) geo.scale(ops.scale[0], ops.scale[1], ops.scale[2])
  if (ops.rot) {
    if (ops.rot[0]) geo.rotateX(ops.rot[0])
    if (ops.rot[1]) geo.rotateY(ops.rot[1])
    if (ops.rot[2]) geo.rotateZ(ops.rot[2])
  }
  if (ops.pos) geo.translate(ops.pos[0], ops.pos[1], ops.pos[2])
  return geo
}

/**
 * Xe máy tay ga dựng từ bộ phận nhận diện được: hai bánh có lốp + vành + may ơ,
 * chắn bùn, yếm trước, sàn để chân, ốp thân sau, yên, thanh sau, tay lái, gương,
 * pha, đuôi đỏ, biển số và ống xả. Đầu xe hướng +Z.
 */
function buildScooter(): Record<MatKey, THREE.BufferGeometry> {
  const buckets: Record<MatKey, THREE.BufferGeometry[]> = { paint: [], rubber: [], dark: [], metal: [], chrome: [], light: [], tail: [], plate: [] }
  const add = (key: MatKey, geo: THREE.BufferGeometry) => {
    buckets[key].push(geo.index ? geo.toNonIndexed() : geo)
  }

  // --- hai bánh
  for (const z of [-0.62, 0.62]) {
    add('rubber', tf(new THREE.TorusGeometry(0.155, 0.055, 8, 18), { rot: [0, Math.PI / 2, 0], pos: [0, 0.21, z] }))
    add('metal', tf(new THREE.CylinderGeometry(0.115, 0.115, 0.07, 18), { rot: [0, 0, Math.PI / 2], pos: [0, 0.21, z] }))
    add('dark', tf(new THREE.CylinderGeometry(0.045, 0.045, 0.085, 10), { rot: [0, 0, Math.PI / 2], pos: [0, 0.21, z] }))
  }

  // --- chắn bùn trước (vành khuyên ôm bánh trước)
  const frontFender = new THREE.TorusGeometry(0.235, 0.042, 8, 16, 2.7)
  frontFender.rotateZ(0.3)
  frontFender.rotateY(Math.PI / 2)
  frontFender.translate(0, 0.21, 0.62)
  add('paint', frontFender)

  // --- chắn bùn sau
  const rearFender = new THREE.TorusGeometry(0.235, 0.04, 8, 14, 1.7)
  rearFender.rotateZ(0.55)
  rearFender.rotateY(Math.PI / 2)
  rearFender.translate(0, 0.21, -0.62)
  add('dark', rearFender)

  // --- thân sau (ốp đuôi) + yên
  add('paint', tf(new THREE.CapsuleGeometry(0.155, 0.56, 6, 14), { rot: [Math.PI / 2, 0, 0], scale: [1.05, 1, 1], pos: [0, 0.6, -0.3] }))
  add('dark', tf(new THREE.CapsuleGeometry(0.09, 0.42, 6, 12), { rot: [Math.PI / 2 - 0.05, 0, 0], scale: [1.7, 1, 1], pos: [0, 0.835, -0.27] }))

  // --- thanh sau, đèn đuôi, biển số
  add('metal', tf(new THREE.BoxGeometry(0.24, 0.03, 0.36), { pos: [0, 0.8, -0.64] }))
  add('tail', tf(new THREE.BoxGeometry(0.17, 0.06, 0.045), { pos: [0, 0.68, -0.752] }))
  add('plate', tf(new THREE.BoxGeometry(0.165, 0.1, 0.02), { pos: [0, 0.52, -0.75] }))

  // --- sàn để chân, yếm trước, mũi xe, pha
  add('dark', tf(new THREE.BoxGeometry(0.34, 0.055, 0.52), { pos: [0, 0.315, 0.06] }))
  add('paint', tf(new THREE.BoxGeometry(0.36, 0.62, 0.055), { rot: [-0.18, 0, 0], pos: [0, 0.66, 0.42] }))
  add('paint', tf(new THREE.SphereGeometry(0.115, 18, 12), { scale: [1.55, 1.85, 1.15], pos: [0, 0.78, 0.5] }))
  add('light', tf(new THREE.SphereGeometry(0.062, 14, 10), { scale: [1.45, 0.85, 0.55], pos: [0, 0.85, 0.585] }))

  // --- cụm lái: trục lái, tay lái, tay nắm, gương
  add('dark', tf(new THREE.CylinderGeometry(0.03, 0.045, 0.4, 10), { rot: [0.18, 0, 0], pos: [0, 0.82, 0.44] }))
  add('metal', tf(new THREE.CylinderGeometry(0.018, 0.018, 0.42, 10), { rot: [0, 0, Math.PI / 2], pos: [0, 1.02, 0.46] }))
  for (const sx of [-1, 1]) {
    add('rubber', tf(new THREE.CylinderGeometry(0.03, 0.03, 0.09, 10), { rot: [0, 0, Math.PI / 2], pos: [sx * 0.185, 1.02, 0.46] }))
    add('metal', tf(new THREE.CylinderGeometry(0.011, 0.011, 0.17, 6), { rot: [0, 0, sx * 0.32], pos: [sx * 0.178, 1.08, 0.46] }))
    add('dark', tf(new THREE.SphereGeometry(0.05, 12, 8), { scale: [1.25, 0.82, 0.36], pos: [sx * 0.205, 1.16, 0.455] }))
    add('metal', tf(new THREE.CylinderGeometry(0.022, 0.022, 0.5, 8), { rot: [0.3, 0, 0], pos: [sx * 0.07, 0.44, 0.58] }))
  }

  // --- ống xả
  add('chrome', tf(new THREE.CylinderGeometry(0.042, 0.048, 0.42, 10), { rot: [Math.PI / 2, 0, 0], pos: [0.145, 0.27, -0.4] }))
  add('dark', tf(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 10), { rot: [Math.PI / 2, 0, 0], pos: [0.145, 0.27, -0.625] }))

  const merged = {} as Record<MatKey, THREE.BufferGeometry>
  for (const key of KEYS) {
    const list = buckets[key]
    const g = list.length === 1 ? list[0] : mergeGeometries(list, false)
    merged[key] = g ?? new THREE.BufferGeometry()
    list.forEach((item) => {
      if (item !== merged[key]) item.dispose()
    })
  }
  return merged
}

function createMaterials(): Record<MatKey, THREE.MeshStandardMaterial> {
  return {
    paint: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.42, metalness: 0.16 }),
    rubber: new THREE.MeshStandardMaterial({ color: '#23252a', roughness: 0.93, metalness: 0.0 }),
    dark: new THREE.MeshStandardMaterial({ color: '#2e3134', roughness: 0.68, metalness: 0.08 }),
    metal: new THREE.MeshStandardMaterial({ color: '#9aa2a1', roughness: 0.36, metalness: 0.82 }),
    chrome: new THREE.MeshStandardMaterial({ color: '#cdd3d4', roughness: 0.18, metalness: 1.0 }),
    light: new THREE.MeshStandardMaterial({ color: '#e9dfc6', roughness: 0.3, metalness: 0.1, emissive: new THREE.Color('#ffe6ad'), emissiveIntensity: 0.12 }),
    tail: new THREE.MeshStandardMaterial({ color: '#a6332b', roughness: 0.35, emissive: new THREE.Color('#ff3d2e'), emissiveIntensity: 0.3 }),
    plate: new THREE.MeshStandardMaterial({ color: '#eae8e0', roughness: 0.8 }),
  }
}

const CAST_SHADOW: Record<MatKey, boolean> = {
  paint: true,
  rubber: true,
  dark: true,
  metal: true,
  chrome: false,
  light: false,
  tail: false,
  plate: false,
}

export function Scooters({ bikes }: { bikes: Bike[] }) {
  const geometry = useMemo(() => buildScooter(), [])
  const materials = useMemo(() => createMaterials(), [])
  const refs = useRef<Partial<Record<MatKey, THREE.InstancedMesh | null>>>({})
  const gl = useThree((state) => state.gl)

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D()
    const color = new THREE.Color()
    const count = bikes.length
    for (const key of KEYS) {
      const mesh = refs.current[key]
      if (!mesh) continue
      for (let i = 0; i < count; i++) {
        const b = bikes[i]
        dummy.position.set(b.x, 0, b.y)
        // Đầu xe cục bộ hướng +Z; góc 0° trong dữ liệu là hướng bắc (−Z).
        dummy.rotation.set(0, Math.PI - THREE.MathUtils.degToRad(b.angle), 0)
        dummy.scale.setScalar(1)
        dummy.updateMatrix()
        mesh.setMatrixAt(i, dummy.matrix)
      }
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
    }
    const paint = refs.current.paint
    if (paint) {
      for (let i = 0; i < count; i++) {
        paint.setColorAt(i, color.set(bikeColor(bikes[i].id)))
      }
      if (paint.instanceColor) paint.instanceColor.needsUpdate = true
    }
    gl.domElement.dataset.bikes3d = String(paint?.count ?? 0)
  }, [bikes, geometry, materials, gl])

  if (bikes.length === 0) return null

  return (
    <group>
      {KEYS.map((key) => (
        <instancedMesh
          key={key}
          ref={(m) => {
            refs.current[key] = m
          }}
          args={[geometry[key], materials[key], bikes.length]}
          castShadow={CAST_SHADOW[key]}
          receiveShadow={key === 'paint'}
          frustumCulled={false}
        />
      ))}
    </group>
  )
}
