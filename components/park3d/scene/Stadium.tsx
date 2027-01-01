'use client'

import { useMemo } from 'react'
import * as THREE from 'three'
import type { PlanModel } from '@/lib/plan/types'
import { PAL } from '../palette'
import { Instances, type InstanceItem } from './Instances'

/** Khối nhà thi đấu bên trái — chỉ là minh họa bối cảnh, chưa có dữ liệu khảo sát. */
export function Stadium({ model }: { model: PlanModel }) {
  const gap = 6.6 // lối đi bộ giữa ranh trái và mặt đông nhà thi đấu
  const z0 = -6
  const z1 = model.H + 6
  const L = z1 - z0
  const zc = (z0 + z1) / 2
  const yE0 = model.marks.yE0
  const yE1 = model.marks.yE1
  const zE = (yE0 + yE1) / 2

  const unitBox = useMemo(() => new THREE.BoxGeometry(1, 1, 1), [])
  const mats = useMemo(
    () => ({
      stone: new THREE.MeshStandardMaterial({ color: PAL.concreteDark, roughness: 0.94 }),
      wall: new THREE.MeshStandardMaterial({ color: PAL.wall, roughness: 0.9 }),
      shadow: new THREE.MeshStandardMaterial({ color: PAL.wallShadow, roughness: 0.88 }),
      glass: new THREE.MeshStandardMaterial({ color: PAL.glass, roughness: 0.18, metalness: 0.35 }),
      steel: new THREE.MeshStandardMaterial({ color: PAL.steelLight, roughness: 0.42, metalness: 0.6 }),
      frame: new THREE.MeshStandardMaterial({ color: PAL.steel, roughness: 0.45, metalness: 0.65 }),
    }),
    [],
  )

  const finItems = useMemo<InstanceItem[]>(() => {
    const out: InstanceItem[] = []
    const step = 1.55
    const n = Math.max(1, Math.floor((L - 7) / step))
    for (let i = 0; i <= n; i++) {
      out.push({ x: 0.16, y: 5.45, z: z0 + 3.5 + ((L - 7) * i) / n, sx: 0.18, sy: 3.9, sz: 0.34 })
    }
    return out
  }, [L, z0])

  return (
    <group position={[-gap, 0, 0]}>
      {/* bệ + khối chính + diềm mái + khối trên */}
      <mesh material={mats.stone} position={[-7.9, 0.25, zc]} receiveShadow castShadow>
        <boxGeometry args={[15.8, 0.5, L]} />
      </mesh>
      <mesh material={mats.wall} position={[-7.2, 4.0, zc]} castShadow receiveShadow>
        <boxGeometry args={[14.4, 7.0, L - 1.4]} />
      </mesh>
      <mesh material={mats.shadow} position={[-7.3, 7.75, zc]} castShadow receiveShadow>
        <boxGeometry args={[14.9, 0.5, L - 1.0]} />
      </mesh>
      <mesh material={mats.wall} position={[-8.8, 9.2, zc]} castShadow receiveShadow>
        <boxGeometry args={[10.2, 2.4, L * 0.5]} />
      </mesh>
      <mesh material={mats.shadow} position={[-8.8, 10.55, zc]} castShadow receiveShadow>
        <boxGeometry args={[10.6, 0.3, L * 0.5 + 0.4]} />
      </mesh>

      {/* dải cửa kính + diềm thép mặt đông */}
      <mesh material={mats.glass} position={[0.03, 3.35, zc]}>
        <boxGeometry args={[0.12, 1.15, L - 9]} />
      </mesh>
      <mesh material={mats.steel} position={[0.06, 6.82, zc]}>
        <boxGeometry args={[0.16, 0.35, L - 3]} />
      </mesh>
      <Instances geometry={unitBox} material={mats.shadow} items={finItems} castShadow />

      {/* lối vào (cửa trượt) đối diện lối vào nhà thi đấu của bãi */}
      <mesh material={mats.glass} position={[0.06, 1.85, zE]}>
        <boxGeometry args={[0.2, 2.7, 2.2]} />
      </mesh>
      <mesh material={mats.frame} position={[0.16, 1.85, zE - 0.82]}>
        <boxGeometry args={[0.14, 2.7, 0.1]} />
      </mesh>
      <mesh material={mats.frame} position={[0.16, 1.85, zE + 0.82]}>
        <boxGeometry args={[0.14, 2.7, 0.1]} />
      </mesh>
      <mesh material={mats.frame} position={[0.16, 3.14, zE]}>
        <boxGeometry args={[0.14, 0.12, 1.74]} />
      </mesh>
      <mesh material={mats.glass} position={[0.22, 1.72, zE + 1.35]}>
        <boxGeometry args={[0.06, 2.4, 0.95]} />
      </mesh>
      <mesh material={mats.frame} position={[0.24, 1.72, zE + 1.35]}>
        <boxGeometry args={[0.03, 0.07, 0.95]} />
      </mesh>
      <mesh material={mats.steel} position={[1.15, 3.3, zE]} castShadow>
        <boxGeometry args={[2.5, 0.16, 3.4]} />
      </mesh>
      <mesh material={mats.stone} position={[0.85, 0.09, zE]} receiveShadow castShadow>
        <boxGeometry args={[1.8, 0.18, 2.6]} />
      </mesh>
      <mesh material={mats.stone} position={[0.55, 0.27, zE]} receiveShadow castShadow>
        <boxGeometry args={[1.2, 0.18, 2.6]} />
      </mesh>
      <mesh material={mats.stone} position={[0.3, 0.42, zE]} receiveShadow castShadow>
        <boxGeometry args={[0.7, 0.16, 2.6]} />
      </mesh>
    </group>
  )
}
