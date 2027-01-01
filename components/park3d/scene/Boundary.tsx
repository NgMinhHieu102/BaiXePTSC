'use client'

import { useMemo } from 'react'
import * as THREE from 'three'
import type { EdgeRun, LotShape } from '@/lib/plan/lot'
import type { PlanModel } from '@/lib/plan/types'
import { PAL } from '../palette'
import { fenceTexture, signTexture } from '../textures'
import { Instances, type InstanceItem } from './Instances'
import { GateControl } from './GateControl'

const FENCE_H = 1.25
const FENCE_BASE = 0.25
const POST_H = 1.62

interface Props {
  model: PlanModel
  shape: LotShape
  runs: EdgeRun[]
}

export function Boundary({ model, shape, runs }: Props) {
  const unitBox = useMemo(() => new THREE.BoxGeometry(1, 1, 1), [])

  const mats = useMemo(
    () => ({
      post: new THREE.MeshStandardMaterial({ color: PAL.steel, roughness: 0.45, metalness: 0.72 }),
      rail: new THREE.MeshStandardMaterial({ color: PAL.steelLight, roughness: 0.4, metalness: 0.75 }),
      concrete: new THREE.MeshStandardMaterial({ color: PAL.stone, roughness: 0.92 }),
      steel: new THREE.MeshStandardMaterial({ color: PAL.steel, roughness: 0.42, metalness: 0.7 }),
      glass: new THREE.MeshStandardMaterial({ color: PAL.glass, roughness: 0.2, metalness: 0.3 }),
      walkway: new THREE.MeshStandardMaterial({ color: PAL.concrete, roughness: 0.93 }),
    }),
    [],
  )

  const { postItems, railItems, panels } = useMemo(() => {
    const postItems: InstanceItem[] = []
    const railItems: InstanceItem[] = []
    const panels: { x: number; z: number; len: number; rotY: number; mat: THREE.MeshStandardMaterial }[] = []
    for (const r of runs) {
      const dx = r.x1 - r.x0
      const dz = r.y1 - r.y0
      const len = Math.hypot(dx, dz)
      if (len < 0.05) continue
      const rotY = Math.atan2(-dz, dx)
      const n = Math.max(1, Math.round(len / 2.2))
      for (let i = 0; i <= n; i++) {
        const t = i / n
        postItems.push({ x: r.x0 + dx * t, y: POST_H / 2, z: r.y0 + dz * t, rotY, sx: 0.09, sy: POST_H, sz: 0.09 })
      }
      for (const y of [FENCE_BASE + FENCE_H, FENCE_BASE]) {
        railItems.push({ x: (r.x0 + r.x1) / 2, y, z: (r.y0 + r.y1) / 2, rotY, sx: len, sy: 0.05, sz: 0.06 })
      }
      const tex = fenceTexture(Math.max(1, Math.round(len / 0.4)), Math.round(FENCE_H / 0.4))
      const mat = new THREE.MeshStandardMaterial({
        map: tex,
        color: '#ffffff',
        transparent: true,
        alphaTest: 0.28,
        side: THREE.DoubleSide,
        roughness: 0.55,
        metalness: 0.35,
      })
      panels.push({ x: (r.x0 + r.x1) / 2, z: (r.y0 + r.y1) / 2, len, rotY, mat })
    }
    return { postItems, railItems, panels }
  }, [runs])

  const main = model.gates.find((g) => g.id === 'main')
  const signMat = useMemo(
    () => new THREE.MeshStandardMaterial({ map: signTexture('BÃI XE MÁY · 1.524 m²'), roughness: 0.7, side: THREE.DoubleSide }),
    [],
  )

  // cổng sau: cùng khoảng mở với bản 2D (model.gates 'rear'), trên cạnh trái (x = 0)
  const rear = model.gates.find((g) => g.id === 'rear')
  const rearY0 = rear ? rear.rect.y : model.marks.yAB0
  const rearY1 = rear ? rear.rect.y + rear.rect.h : model.marks.yAB1
  const rearW = rearY1 - rearY0
  const rearA = { x: 0, z: rearY0 }
  const rearB = { x: 0, z: rearY1 }
  const rearDx = rearB.x - rearA.x
  const rearDz = rearB.z - rearA.z
  const rearLen = Math.hypot(rearDx, rearDz) || 1
  const dirAB = { x: rearDx / rearLen, z: rearDz / rearLen }
  // pháp tuyến hướng ra ngoài ranh (bên trái)
  const outN = { x: -dirAB.z, z: dirAB.x }
  const swing = 1.75
  const leafLen = Math.max(0.3, rearW / 2 - 0.03)
  const leafDirA = {
    x: dirAB.x * Math.cos(swing) + outN.x * Math.sin(swing),
    z: dirAB.z * Math.cos(swing) + outN.z * Math.sin(swing),
  }
  const leafDirB = {
    x: -dirAB.x * Math.cos(swing) + outN.x * Math.sin(swing),
    z: -dirAB.z * Math.cos(swing) + outN.z * Math.sin(swing),
  }
  const approach = model.rearApproach

  const walkLen = 6.6 + 0.4
  const walkCx = -6.6 + walkLen / 2

  return (
    <group>
      {/* hàng rào thép + lưới */}
      <Instances geometry={unitBox} material={mats.post} items={postItems} castShadow />
      <Instances geometry={unitBox} material={mats.rail} items={railItems} castShadow />
      {panels.map((p, i) => (
        <mesh key={i} position={[p.x, FENCE_BASE + FENCE_H / 2, p.z]} rotation={[0, p.rotY, 0]} material={p.mat} castShadow={false}>
          <planeGeometry args={[p.len, FENCE_H]} />
        </mesh>
      ))}

      {main?.center && main.edge && main.opening && <GateControl
        position={[main.center.x + main.edge.inward.x*.4, 0, main.center.y + main.edge.inward.y*.4]}
        rotation={-main.edge.angle} width={main.opening.width}/>}
      {/* Khung cổng xoay theo cạnh vát. */}
      {main?.edge && main.opening && main.center && main.posts && (
        <group>
          {main.posts.map((post, i) => (
            <mesh key={i} material={mats.concrete} position={[post.x, 1.55, post.y]} rotation={[0, -post.angle, 0]} castShadow receiveShadow>
              <boxGeometry args={[post.w, 3.1, post.d]} />
            </mesh>
          ))}
          <mesh
            material={mats.steel}
            position={[main.center.x, 3.24, main.center.y]}
            rotation={[0, -main.edge.angle, 0]}
            castShadow
          >
            <boxGeometry args={[main.opening.width + 2 * (main.posts[0]?.w ?? 0.25), 0.26, 0.22]} />
          </mesh>
          <mesh material={mats.steel} position={[main.center.x, 2.92, main.center.y]} rotation={[0, -main.edge.angle, 0]} castShadow>
            <boxGeometry args={[main.opening.width, 0.09, 0.12]} />
          </mesh>
          <mesh
            material={signMat}
            position={[main.center.x + main.edge.outward.x * 0.14, 3.02, main.center.y + main.edge.outward.y * 0.14]}
            rotation={[0, Math.PI - main.edge.angle, 0]}
          >
            <planeGeometry args={[Math.min(3.2, main.opening.width * 0.9), 0.44]} />
          </mesh>
          <mesh
            material={signMat}
            position={[main.center.x - main.edge.outward.x * 0.14, 3.02, main.center.y - main.edge.outward.y * 0.14]}
            rotation={[0, -main.edge.angle, 0]}
          >
            <planeGeometry args={[Math.min(3.2, main.opening.width * 0.9), 0.44]} />
          </mesh>
        </group>
      )}

      {/* cổng sau trên cạnh trái, ngay phía trên mái che: trụ + hai cánh mở ra ngoài */}
      <group>
        <mesh material={mats.steel} position={[rearA.x, 1.0, rearA.z]} castShadow>
          <boxGeometry args={[0.2, 2.0, 0.2]} />
        </mesh>
        <mesh material={mats.steel} position={[rearB.x, 1.0, rearB.z]} castShadow>
          <boxGeometry args={[0.2, 2.0, 0.2]} />
        </mesh>
        {[
          { hinge: rearA, dir: leafDirA },
          { hinge: rearB, dir: leafDirB },
        ].map((leaf, k) => {
          const cx = leaf.hinge.x + leaf.dir.x * (leafLen / 2)
          const cz = leaf.hinge.z + leaf.dir.z * (leafLen / 2)
          const rotY = Math.atan2(-leaf.dir.z, leaf.dir.x)
          const diag = Math.hypot(leafLen, 1.06)
          const diagA = Math.atan2(leafLen, 1.06)
          return (
            <group key={k} position={[cx, 0, cz]} rotation={[0, rotY, 0]}>
              {[0.38, 1.44].map((y, i) => (
                <mesh key={`h${i}`} material={mats.steel} position={[0, y, 0]} castShadow>
                  <boxGeometry args={[leafLen, 0.06, 0.05]} />
                </mesh>
              ))}
              {[-leafLen / 2 + 0.04, leafLen / 2 - 0.04].map((x, i) => (
                <mesh key={`v${i}`} material={mats.steel} position={[x, 0.91, 0]} castShadow>
                  <boxGeometry args={[0.07, 1.12, 0.055]} />
                </mesh>
              ))}
              {[-0.34, -0.17, 0, 0.17, 0.34].map((f, i) => (
                <mesh key={`b${i}`} material={mats.steel} position={[f * leafLen, 0.91, 0]} castShadow>
                  <boxGeometry args={[0.035, 1.04, 0.035]} />
                </mesh>
              ))}
              <mesh material={mats.steel} position={[0, 0.91, 0]} rotation={[0, 0, diagA]} castShadow>
                <boxGeometry args={[0.045, diag, 0.03]} />
              </mesh>
            </group>
          )
        })}
      </group>

      {/* lối dẫn từ cửa cổng sau ra phía nhà thi đấu, cùng bề rộng cửa */}
      <mesh
        position={[approach.x + approach.w / 2, 0.012, approach.y + approach.h / 2]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={mats.walkway}
        receiveShadow
      >
        <planeGeometry args={[approach.w, approach.h]} />
      </mesh>
      {[approach.y, approach.y + approach.h].map((z, i) => (
        <mesh key={`ak${i}`} material={mats.concrete} position={[approach.x / 2, 0.05, z]} castShadow receiveShadow>
          <boxGeometry args={[approach.w, 0.1, 0.1]} />
        </mesh>
      ))}

      {/* lối đi bộ sang nhà thi đấu đúng vị trí lối vào */}
      <mesh position={[walkCx, 0.012, (model.marks.yE0 + model.marks.yE1) / 2]} rotation={[-Math.PI / 2, 0, 0]} material={mats.walkway} receiveShadow>
        <planeGeometry args={[walkLen, model.params.aisleEntrance]} />
      </mesh>
    </group>
  )
}
