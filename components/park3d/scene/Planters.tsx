'use client'

import { useMemo } from 'react'
import * as THREE from 'three'
import type { Planter } from '@/lib/plan/types'
import { PAL, hashString } from '../palette'
import { soilTexture } from '../textures'
import { Instances, type InstanceItem } from './Instances'

const CURB = 0.13
const CURB_H = 0.34
const SOIL_TOP = 0.27
const BED_INSET = CURB + 0.08

function rng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function Planters({ planters }: { planters: Planter[] }) {
  const unitBox = useMemo(() => new THREE.BoxGeometry(1, 1, 1), [])
  const plantGeo = useMemo(() => new THREE.IcosahedronGeometry(0.2, 1), [])
  const flowerGeo = useMemo(() => new THREE.SphereGeometry(0.048, 7, 5), [])

  const curbMat = useMemo(() => new THREE.MeshStandardMaterial({ color: PAL.kerb, roughness: 0.9 }), [])
  const soilMat = useMemo(
    () => new THREE.MeshStandardMaterial({ map: soilTexture(2, 6), color: '#ffffff', roughness: 0.98 }),
    [],
  )
  const plantMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.88, flatShading: true }),
    [],
  )
  const flowerMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.72 }), [])

  const { curbItems, soilItems, plantItems, plantColors, flowerItems, flowerColors } = useMemo(() => {
    const curbItems: InstanceItem[] = []
    const soilItems: InstanceItem[] = []
    const plantItems: InstanceItem[] = []
    const plantColors: string[] = []
    const flowerItems: InstanceItem[] = []
    const flowerColors: string[] = []

    for (const pl of planters) {
      const r = pl.rect
      curbItems.push(
        { x: r.x + r.w / 2, y: CURB_H / 2, z: r.y + CURB / 2, sx: r.w, sy: CURB_H, sz: CURB },
        { x: r.x + r.w / 2, y: CURB_H / 2, z: r.y + r.h - CURB / 2, sx: r.w, sy: CURB_H, sz: CURB },
        { x: r.x + CURB / 2, y: CURB_H / 2, z: r.y + r.h / 2, sx: CURB, sy: CURB_H, sz: Math.max(0.05, r.h - 2 * CURB) },
        { x: r.x + r.w - CURB / 2, y: CURB_H / 2, z: r.y + r.h / 2, sx: CURB, sy: CURB_H, sz: Math.max(0.05, r.h - 2 * CURB) },
      )

      const bx = r.x + BED_INSET
      const bz = r.y + BED_INSET
      const bw = Math.max(0.1, r.w - 2 * BED_INSET)
      const bh = Math.max(0.1, r.h - 2 * BED_INSET)
      soilItems.push({ x: bx + bw / 2, y: SOIL_TOP / 2, z: bz + bh / 2, sx: bw, sy: SOIL_TOP, sz: bh })

      const rand = rng(hashString(pl.id) + 11)
      const longX = bw >= bh
      const longLen = longX ? bw : bh
      const shortLen = longX ? bh : bw
      const n = Math.max(2, Math.round(longLen / 0.5))
      for (let i = 0; i < n; i++) {
        const tLong = Math.min(1, Math.max(0, (i + 0.5) / n + (rand() - 0.5) * (0.35 / n)))
        const jitter = rand() - 0.5
        const shortPos = shortLen / 2 + jitter * Math.max(0, shortLen - 0.24)
        const along = tLong * longLen
        const px = longX ? bx + along : bx + shortPos
        const pz = longX ? bz + shortPos : bz + along
        const sy = 0.55 + rand() * 0.5
        const sx = 0.8 + rand() * 0.5
        const sz = 0.8 + rand() * 0.5
        plantItems.push({ x: px, y: SOIL_TOP + 0.14 * sy, z: pz, rotY: rand() * Math.PI, sx, sy, sz })
        plantColors.push(PAL.foliage[Math.floor(rand() * PAL.foliage.length) % PAL.foliage.length])

        const flowerCount = 1 + Math.floor(rand() * 2)
        for (let f = 0; f < flowerCount; f++) {
          const jx = (rand() - 0.5) * 0.16
          const jz = (rand() - 0.5) * 0.16
          const fx = Math.min(bx + bw - 0.04, Math.max(bx + 0.04, px + jx))
          const fz = Math.min(bz + bh - 0.04, Math.max(bz + 0.04, pz + jz))
          flowerItems.push({ x: fx, y: SOIL_TOP + 0.2 * sy + 0.08 + rand() * 0.06, z: fz, sx: 1, sy: 1, sz: 1 })
          flowerColors.push(PAL.flowers[Math.floor(rand() * PAL.flowers.length) % PAL.flowers.length])
        }
      }
    }
    return { curbItems, soilItems, plantItems, plantColors, flowerItems, flowerColors }
  }, [planters])

  return (
    <group>
      <Instances geometry={unitBox} material={curbMat} items={curbItems} castShadow receiveShadow />
      <Instances geometry={unitBox} material={soilMat} items={soilItems} receiveShadow />
      <Instances geometry={plantGeo} material={plantMat} items={plantItems} colors={plantColors} castShadow receiveShadow />
      <Instances geometry={flowerGeo} material={flowerMat} items={flowerItems} colors={flowerColors} />
    </group>
  )
}
