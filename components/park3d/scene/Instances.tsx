'use client'

import { useLayoutEffect, useRef } from 'react'
import * as THREE from 'three'

export interface InstanceItem {
  x: number
  y: number
  z: number
  rotY?: number
  sx?: number
  sy?: number
  sz?: number
}

interface Props {
  geometry: THREE.BufferGeometry
  material: THREE.Material
  items: InstanceItem[]
  colors?: string[]
  castShadow?: boolean
  receiveShadow?: boolean
}

/** Một InstancedMesh dùng chung cho mọi chi tiết lặp lại (vạch, cột, thanh, cây...). */
export function Instances({ geometry, material, items, colors, castShadow, receiveShadow }: Props) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const count = items.length

  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    const dummy = new THREE.Object3D()
    const color = new THREE.Color()
    for (let i = 0; i < count; i++) {
      const it = items[i]
      dummy.position.set(it.x, it.y, it.z)
      dummy.rotation.set(0, it.rotY ?? 0, 0)
      dummy.scale.set(it.sx ?? 1, it.sy ?? 1, it.sz ?? 1)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
      if (colors) mesh.setColorAt(i, color.set(colors[i] ?? '#ffffff'))
    }
    mesh.instanceMatrix.needsUpdate = true
    if (colors && mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [items, colors, count])

  if (count === 0) return null

  return (
    <instancedMesh
      key={count}
      ref={ref}
      args={[geometry, material, count]}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
      frustumCulled={false}
    />
  )
}
