'use client'

import { useEffect, useMemo, useState } from 'react'
import * as THREE from 'three'

function Label({ text, position, rotation = 0 }: { text: string; position: [number, number, number]; rotation?: number }) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 512; canvas.height = 192
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#102d40'; ctx.fillRect(0, 0, 512, 192)
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.font = 'bold 58px Arial'
    ctx.fillText(text, 256, 116)
    const map = new THREE.CanvasTexture(canvas)
    map.colorSpace = THREE.SRGBColorSpace
    return map
  }, [text])
  useEffect(() => () => texture.dispose(), [texture])
  return <mesh position={position} rotation={[0, rotation, 0]}><planeGeometry args={[.34, .128]}/><meshBasicMaterial map={texture}/></mesh>
}

function Box({ position, size, color }: { position: [number, number, number]; size: [number, number, number]; color: string }) {
  return <mesh position={position} castShadow receiveShadow><boxGeometry args={size}/><meshStandardMaterial color={color} roughness={.4} metalness={.35}/></mesh>
}

/** Local +X is entry, -X exit, +Z points into the parking lot. */
export function GateControl({ position, rotation, width, entrySide = 1 }: {
  position: [number, number, number]; rotation: number; width: number; entrySide?: 1 | -1
}) {
  const [open, setOpen] = useState({ in: false, out: false })
  const armLength = Math.max(.2, (width - .46) / 2 - .12)
  return <group name="gate-ticket-control" position={position} rotation={[0, rotation, 0]}>
    <Box position={[0, .065, 0]} size={[.44, .13, 2.7]} color="#dedbd1"/>
    {[-1, 1].map(side => {
      const mode = side === entrySide ? 'in' : 'out'
      const z = mode === 'in' ? -.58 : .58
      const isOpen = open[mode]
      return <group key={mode} name={`control-${mode}`}>
        <Box position={[0, .53, z]} size={[.32, .94, .38]} color="#e8a131"/>
        <Box position={[0, 1.08, z]} size={[.36, .22, .42]} color="#263e4c"/>
        <group position={[side*.185, .93, z]} rotation={[0, side*Math.PI/2, 0]}>
          <Box position={[0, 0, 0]} size={[.25, .24, .035]} color="#15232d"/>
          <Box position={[0, .025, .022]} size={[.16, .09, .012]} color="#65d9c6"/>
          <Box position={[0, -.075, .022]} size={[.17, .022, .016]} color="#060e15"/>
          <Label text={mode === 'in' ? 'PHÁT VÉ' : 'THU VÉ'} position={[0, .23, .025]}/>
        </group>
        {/* Camera aimed along the approaching lane, mounted on the island. */}
        <Box position={[0, .8, -z]} size={[.045, 1.45, .045]} color="#667983"/>
        <group position={[0, 1.48, -z]} rotation={[0, mode === 'in' ? Math.PI : 0, 0]}>
          <Box position={[0, 0, 0]} size={[.17, .13, .27]} color="#e5e9e9"/>
          <mesh position={[0, 0, .141]} rotation={[Math.PI/2, 0, 0]}><cylinderGeometry args={[.045, .045, .018, 16]}/><meshStandardMaterial color="#0b1e2e" metalness={.6} roughness={.2}/></mesh>
        </group>
        {/* Click a barrier pedestal to toggle its arm. */}
        <group position={[0, 0, mode === 'in' ? .95 : -.95]} onClick={event => { event.stopPropagation(); setOpen(value => ({ ...value, [mode]: !value[mode] })) }}>
          <Box position={[0, .52, 0]} size={[.32, .91, .32]} color="#e8a131"/>
          <group position={[side*.18, .94, 0]} rotation={[0, 0, isOpen ? side*Math.PI/2 : 0]}>
            <Box position={[side*armLength/2, 0, 0]} size={[armLength, .065, .065]} color="#f7f6ec"/>
            {Array.from({ length: Math.max(1, Math.floor(armLength/.32)) }, (_, i) => <Box key={i} position={[side*(.16+i*.32), 0, 0]} size={[.13, .069, .069]} color="#d94735"/>)}
          </group>
        </group>
      </group>
    })}
  </group>
}
