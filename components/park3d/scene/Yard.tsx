'use client'

import { useMemo } from 'react'
import * as THREE from 'three'
import type { EdgeRun, LotShape } from '@/lib/plan/lot'
import type { PlanModel, Rect } from '@/lib/plan/types'
import { PAL } from '../palette'
import { asphaltTexture, concreteTexture } from '../textures'
import { Instances, type InstanceItem } from './Instances'

type Dir = 'up' | 'down' | 'left' | 'right'
const DIR_ANGLE: Record<Dir, number> = { up: 0, right: -Math.PI / 2, down: Math.PI, left: Math.PI / 2 }

function arrowGeometry(): THREE.BufferGeometry {
  const len = 1.9
  const shaft = 0.085
  const head = 0.27
  const shoulder = len / 2 - 0.58
  const s = new THREE.Shape()
  s.moveTo(-shaft, -len / 2)
  s.lineTo(shaft, -len / 2)
  s.lineTo(shaft, shoulder)
  s.lineTo(head, shoulder)
  s.lineTo(0, len / 2)
  s.lineTo(-head, shoulder)
  s.lineTo(-shaft, shoulder)
  s.closePath()
  const g = new THREE.ShapeGeometry(s)
  g.rotateX(-Math.PI / 2)
  return g
}

function alongArrows(rect: Rect, dirAt: (i: number, n: number) => Dir, spacing: number, out: InstanceItem[]) {
  const horizontal = rect.w >= rect.h
  const span = horizontal ? rect.w : rect.h
  const n = Math.max(1, Math.floor((span - 0.9) / spacing))
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n
    const dir = dirAt(i, n)
    if (horizontal) {
      out.push({ x: rect.x + rect.w * t, y: 0.014, z: rect.y + rect.h / 2, rotY: DIR_ANGLE[dir] })
    } else {
      out.push({ x: rect.x + rect.w / 2, y: 0.014, z: rect.y + rect.h * t, rotY: DIR_ANGLE[dir] })
    }
  }
}

interface Props {
  model: PlanModel
  shape: LotShape
  runs: EdgeRun[]
  showLines: boolean
  showArrows: boolean
  flaggedIds: string[]
}

export function Yard({ model, shape, runs, showLines, showArrows, flaggedIds }: Props) {
  const slab = useMemo(() => {
    const s = new THREE.Shape()
    shape.points.forEach((p, i) => (i === 0 ? s.moveTo(p.x, p.y) : s.lineTo(p.x, p.y)))
    s.closePath()
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.24, bevelEnabled: false })
    g.rotateX(Math.PI / 2)
    return g
  }, [shape])

  const slabMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: concreteTexture(0.5, 0.5),
        color: '#ffffff',
        roughness: 0.95,
        metalness: 0.0,
        side: THREE.DoubleSide,
      }),
    [],
  )
  const kerbMat = useMemo(() => new THREE.MeshStandardMaterial({ color: PAL.kerb, roughness: 0.9 }), [])
  const paintMat = useMemo(() => new THREE.MeshStandardMaterial({ color: PAL.paint, roughness: 0.8 }), [])
  const arrowMat = useMemo(() => new THREE.MeshStandardMaterial({ color: PAL.paint, roughness: 0.8 }), [])
  const ringMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: PAL.alert, transparent: true, opacity: 0.85, side: THREE.DoubleSide }),
    [],
  )
  const unitBox = useMemo(() => new THREE.BoxGeometry(1, 1, 1), [])
  const arrowGeo = useMemo(() => arrowGeometry(), [])
  const ringGeo = useMemo(() => {
    const g = new THREE.RingGeometry(0.33, 0.45, 28)
    g.rotateX(-Math.PI / 2)
    return g
  }, [])

  const kerbItems = useMemo<InstanceItem[]>(
    () =>
      runs.map((r) => {
        const dx = r.x1 - r.x0
        const dz = r.y1 - r.y0
        const len = Math.hypot(dx, dz)
        return {
          x: (r.x0 + r.x1) / 2,
          y: 0.055,
          z: (r.y0 + r.y1) / 2,
          rotY: Math.atan2(-dz, dx),
          sx: len + 0.12,
          sy: 0.11,
          sz: 0.13,
        }
      }),
    [runs],
  )

  const lineItems = useMemo<InstanceItem[]>(() => {
    const out: InstanceItem[] = []
    const bayW = model.params.bayW
    for (const row of model.rows) {
      if (row.count <= 0) continue
      const offset = (row.span - row.count * bayW) / 2
      for (let k = 0; k <= row.count; k++) {
        const along = offset + k * bayW
        if (row.orient === 'v') {
          out.push({ x: row.rect.x + along, y: 0.007, z: row.rect.y + row.rect.h / 2, sx: 0.045, sy: 0.012, sz: row.rect.h })
        } else {
          out.push({ x: row.rect.x + row.rect.w / 2, y: 0.007, z: row.rect.y + along, sx: row.rect.w, sy: 0.012, sz: 0.045 })
        }
      }
    }
    const main = model.gates.find((g) => g.id === 'main')
    if (main) {
      for (const lane of main.lanes) {
        if (!lane.poly?.length) continue
        for (let i = 0; i < lane.poly.length; i++) {
          const a = lane.poly[i]
          const b = lane.poly[(i + 1) % lane.poly.length]
          const dx = b.x - a.x
          const dz = b.y - a.y
          const len = Math.hypot(dx, dz)
          if (len < 0.05) continue
          out.push({ x: (a.x + b.x) / 2, y: 0.007, z: (a.y + b.y) / 2, rotY: Math.atan2(-dz, dx), sx: len, sy: 0.012, sz: 0.055 })
        }
      }
    }
    return out
  }, [model])

  const arrowItems = useMemo<InstanceItem[]>(() => {
    const out: InstanceItem[] = []
    for (const a of model.aisles) {
      const r = a.rect
      if (a.id === 'top') alongArrows(r, () => 'right', 5.4, out)
      else if (a.id === 'bottom') alongArrows(r, () => 'left', 5.4, out)
      else if (a.id === 'left') alongArrows(r, () => 'up', 5.4, out)
      else if (a.id === 'right') alongArrows(r, () => 'down', 5.4, out)
      else if (a.id === 'entrance') alongArrows(r, (i) => (i % 2 === 0 ? 'left' : 'right'), 5.0, out)
      else if (a.id === 'canopy') alongArrows(r, () => 'right', 6.0, out)
      else if (a.kind === 'cross') alongArrows(r, (i, n) => (i < n / 2 ? 'left' : 'right'), 6.0, out)
      else if (a.kind === 'break') alongArrows(r, () => 'right', 4.0, out)
    }
    const main = model.gates.find((g) => g.id === 'main')
    if (main) {
      for (const lane of main.lanes) {
        if (!lane.axis?.length) continue
        for (let i = 0; i + 1 < lane.axis.length; i++) {
          const a = lane.axis[i]
          const b = lane.axis[i + 1]
          const dx = b.x - a.x
          const dz = b.y - a.y
          const len = Math.hypot(dx, dz)
          if (len < 0.5) continue
          const rotY = Math.atan2(-dx, -dz)
          const n = Math.max(1, Math.round(len / 2.2))
          for (let k = 0; k < n; k++) {
            const t = (k + 0.5) / n
            out.push({ x: a.x + dx * t, y: 0.014, z: a.y + dz * t, rotY, sx: 0.85, sy: 1, sz: 0.85 })
          }
        }
      }
    }
    const rear = model.gates.find((g) => g.id === 'rear')
    if (rear) {
      const app = model.rearApproach
      out.push({
        x: app.x + app.w / 2,
        y: 0.014,
        z: app.y + app.h / 2,
        rotY: DIR_ANGLE.left,
      })
    }
    return out
  }, [model])

  const ringItems = useMemo<InstanceItem[]>(() => {
    const set = new Set(flaggedIds)
    return model.bikes
      .filter((b) => set.has(b.id))
      .map((b) => ({ x: b.x, y: 0.02, z: b.y }))
  }, [model.bikes, flaggedIds])

  const groundTex = useMemo(() => asphaltTexture(48, 2), [])
  const roadItems = useMemo<InstanceItem[]>(() => {
    const out: InstanceItem[] = []
    for (let x = -120; x <= 120; x += 6) out.push({ x, y: -0.234, z: -6.8, sx: 2.4, sy: 0.01, sz: 0.14 })
    return out
  }, [])

  return (
    <group>
      {/* sân bê tông theo ranh đa giác (có cạnh xiên) */}
      <mesh geometry={slab} material={slabMat} receiveShadow />
      <Instances geometry={unitBox} material={kerbMat} items={kerbItems} castShadow receiveShadow />

      {/* vạch đỗ + vạch chia làn cổng */}
      {showLines && <Instances geometry={unitBox} material={paintMat} items={lineItems} />}

      {/* mũi tên lưu thông sơn trên sân */}
      {showArrows && <Instances geometry={arrowGeo} material={arrowMat} items={arrowItems} />}

      {/* vòng đỏ đánh dấu xe cần kiểm tra */}
      {ringItems.length > 0 && <Instances geometry={ringGeo} material={ringMat} items={ringItems} />}

      {/* bối cảnh: nền, vỉa hè, mặt đường phía cổng trên phải */}
      <mesh position={[0, -0.255, 30]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[520, 520]} />
        <meshStandardMaterial color={PAL.ground} roughness={0.98} />
      </mesh>
      <mesh position={[0, -0.242, -6.8]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[320, 7.2]} />
        <meshStandardMaterial map={groundTex} color="#ffffff" roughness={0.95} />
      </mesh>
      <mesh position={[0, -0.236, -1.7]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[320, 3.0]} />
        <meshStandardMaterial color={PAL.sidewalk} roughness={0.92} />
      </mesh>
      <Instances geometry={unitBox} material={paintMat} items={roadItems} />
    </group>
  )
}
