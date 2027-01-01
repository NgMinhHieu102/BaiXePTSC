'use client'

import { useMemo } from 'react'
import * as THREE from 'three'
import type { PlanModel } from '@/lib/plan/types'
import { PAL } from '../palette'
import { corrugatedTexture } from '../textures'
import { Instances, type InstanceItem } from './Instances'

export type CanopyMode = 'solid' | 'ghost' | 'hidden'

export function Canopy({ model, mode }: { model: Pick<PlanModel, 'canopy'>; mode: CanopyMode }) {
  const c = model.canopy
  const over = 0.3
  const roofY = 3.64
  const colH = 3.5
  const unitBox = useMemo(() => new THREE.BoxGeometry(1, 1, 1), [])
  const roofGeo = useMemo(() => new THREE.BoxGeometry(1, 1, 1), [])

  const colItems = useMemo<InstanceItem[]>(() => {
    const bays = 6
    const out: InstanceItem[] = []
    for (let i = 0; i <= bays; i++) {
      const x = 0.24 + ((c.w - 0.48) * i) / bays
      for (const z of [c.y + 0.22, c.y + c.h - 0.22]) {
        out.push({ x, y: colH / 2, z, sx: 0.18, sy: colH, sz: 0.18 })
      }
    }
    return out
  }, [c])

  const frameItems = useMemo<InstanceItem[]>(() => {
    const bays = 6
    const out: InstanceItem[] = []
    for (let i = 0; i <= bays; i++) {
      const x = 0.24 + ((c.w - 0.48) * i) / bays
      out.push({ x, y: roofY - 0.12, z: c.y + c.h / 2, sx: 0.12, sy: 0.2, sz: c.h + over * 2 })
    }
    return out
  }, [c, roofY])

  const edgeItems = useMemo<InstanceItem[]>(() => {
    return [c.y + 0.22, c.y + c.h - 0.22].map((z) => ({
      x: c.w / 2,
      y: roofY - 0.1,
      z,
      sx: c.w + over * 2,
      sy: 0.22,
      sz: 0.12,
    }))
  }, [c])

  const purlinItems = useMemo<InstanceItem[]>(() => {
    const out: InstanceItem[] = []
    const step = 1.18
    const n = Math.max(2, Math.floor(c.w / step))
    for (let i = 0; i <= n; i++) {
      const x = (c.w * i) / n
      out.push({ x, y: roofY + 0.06, z: c.y + c.h / 2, sx: 0.07, sy: 0.09, sz: c.h + over * 2 })
    }
    return out
  }, [c])

  const steelMat = useMemo(() => {
    const transparent = mode === 'ghost'
    return new THREE.MeshStandardMaterial({
      color: PAL.steel,
      roughness: 0.42,
      metalness: 0.72,
      transparent,
      opacity: transparent ? 0.4 : 1,
      depthWrite: !transparent,
    })
  }, [mode])

  const columnMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: PAL.steel, roughness: 0.45, metalness: 0.7 }),
    [],
  )

  const roofMat = useMemo(() => {
    const ghost = mode === 'ghost'
    return new THREE.MeshStandardMaterial({
      map: corrugatedTexture(30, 1),
      color: '#ffffff',
      roughness: 0.52,
      metalness: 0.34,
      side: THREE.DoubleSide,
      transparent: ghost,
      opacity: ghost ? 0.16 : 1,
      depthWrite: !ghost,
    })
  }, [mode])

  return (
    <group>
      <Instances geometry={unitBox} material={columnMat} items={colItems} castShadow receiveShadow />
      {mode !== 'hidden' && (
        <>
          <Instances geometry={unitBox} material={steelMat} items={frameItems} castShadow={mode === 'solid'} />
          <Instances geometry={unitBox} material={steelMat} items={edgeItems} castShadow={mode === 'solid'} />
          <Instances geometry={unitBox} material={steelMat} items={purlinItems} castShadow={mode === 'solid'} />
          <mesh
            geometry={roofGeo}
            material={roofMat}
            position={[c.w / 2, roofY + 0.16, c.y + c.h / 2]}
            scale={[c.w + over * 2, 0.07, c.h + over * 2]}
            castShadow={mode === 'solid'}
            receiveShadow={mode === 'solid'}
          />
        </>
      )}
    </group>
  )
}
