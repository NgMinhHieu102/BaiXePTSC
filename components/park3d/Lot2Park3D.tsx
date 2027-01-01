'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import { ArrowUp, DoorOpen, Download, Eye, Move3d, Warehouse } from 'lucide-react'
import { buildLot2Scene, LOT2_LAYOUT, type Lot2Scene } from '@/lib/plan/lot2-scene'
import { downloadBlob } from '@/lib/plan/export'
import { CameraDirector, ExportBridge, SceneErrorBoundary, type CameraGoal, type ExportApi } from './Park3D'
import { Scooters } from './scene/Scooters'
import { Canopy, type CanopyMode } from './scene/Canopy'
import { Planters } from './scene/Planters'
import { Instances, type InstanceItem } from './scene/Instances'
import { asphaltTexture, concreteTexture, fenceTexture, signTexture } from './textures'
import { PAL } from './palette'
import { cn } from '@/lib/utils'
import { GateControl } from './scene/GateControl'

type View='overview'|'top'|'gate'|'inside'|'canopy'
function goal(view:View):CameraGoal {
 const {W,H,bottom,roofY}=LOT2_LAYOUT
 const up=new THREE.Vector3(0,1,0)
 switch(view){
  case 'top':return {pos:new THREE.Vector3(W/2,80,H/2+.01),target:new THREE.Vector3(W/2,0,H/2),up:new THREE.Vector3(0,0,-1)}
  case 'gate':return {pos:new THREE.Vector3(W+10,4.2,bottom+3),target:new THREE.Vector3(W-9,1,bottom),up}
  case 'inside':return {pos:new THREE.Vector3(W-9,2.8,bottom-5),target:new THREE.Vector3(W+3,1.2,bottom),up}
  case 'canopy':return {pos:new THREE.Vector3(W+4,6,roofY-4),target:new THREE.Vector3(W/2,1.6,roofY+5),up}
  default:return {pos:new THREE.Vector3(W+29,48,H+32),target:new THREE.Vector3(W/2,.6,H/2),up}
 }
}
function Ready({onReady}:{onReady:()=>void}){
 const count=useRef(0)
 useFrame(()=>{if(++count.current===3)onReady()})
 return null
}
function Yard({data,lines,arrows,ground=true}:{data:Lot2Scene;lines:boolean;arrows:boolean;ground?:boolean}){
 const {W,H}=LOT2_LAYOUT
 const slab=useMemo(()=>{
  const s=new THREE.Shape();data.outline.forEach((p,i)=>i?s.lineTo(p.x,p.y):s.moveTo(p.x,p.y));s.closePath()
  const g=new THREE.ExtrudeGeometry(s,{depth:.2,bevelEnabled:false});g.rotateX(Math.PI/2);return g
 },[data])
 const concrete=useMemo(()=>new THREE.MeshStandardMaterial({map:concreteTexture(10,12),color:PAL.concrete,roughness:.93}),[])
 const asphalt=useMemo(()=>new THREE.MeshStandardMaterial({map:asphaltTexture(4,16),color:PAL.road,roughness:.95}),[])
 const marking=useMemo(()=>{
  const vertices:number[]=[]
  data.bikes.forEach(b=>{
   const t=b.angle*Math.PI/180,c=Math.cos(t),s=Math.sin(t),hw=.535/2,hl=1.85/2
   const ps=[[-hw,-hl],[hw,-hl],[hw,hl],[-hw,hl]].map(([x,y])=>[b.x+x*c-y*s,.013,b.y+x*s+y*c])
   ps.forEach((p,i)=>vertices.push(...p,...ps[(i+1)%4]))
  })
  return new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(vertices,3))
 },[data])
 const arrowGeo=useMemo(()=>{
  const s=new THREE.Shape();s.moveTo(0,-.85);s.lineTo(-.28,-.28);s.lineTo(-.085,-.28);s.lineTo(-.085,.8);s.lineTo(.085,.8);s.lineTo(.085,-.28);s.lineTo(.28,-.28);s.closePath()
  const g=new THREE.ShapeGeometry(s);g.rotateX(Math.PI/2);return g
 },[])
 const arrowMat=useMemo(()=>new THREE.MeshBasicMaterial({color:'#ffffff',side:THREE.DoubleSide}),[])
 const arrowItems=useMemo(()=>data.arrows.map(a=>({x:a.x,y:.025,z:a.y,rotY:-a.angle*Math.PI/180})),[data])
 useEffect(()=>()=>{slab.dispose();concrete.dispose();asphalt.dispose();marking.dispose();arrowGeo.dispose();arrowMat.dispose()},[slab,concrete,asphalt,marking,arrowGeo,arrowMat])
 return <group>
  <mesh geometry={slab} material={concrete} receiveShadow/>
  {ground&&<mesh position={[W/2,-.28,H/2]} receiveShadow><boxGeometry args={[W+55,.2,H+50]}/><meshStandardMaterial color="#b8b8a6" roughness={1}/></mesh>}
  <mesh position={[W+5,-.08,H/2]} receiveShadow material={asphalt}><boxGeometry args={[8,.12,H+32]}/></mesh>
  <mesh position={[W+5.1,-.007,H/2]}><boxGeometry args={[.1,.012,H+32]}/><meshBasicMaterial color="#e8e4d7"/></mesh>
  {Array.from({length:13},(_,i)=><mesh key={i} position={[W+5.1,.002,-13+i*6]}><boxGeometry args={[.12,.016,2.8]}/><meshBasicMaterial color="#f3eee0"/></mesh>)}
  {lines&&<lineSegments geometry={marking}><lineBasicMaterial color="#f8f6e8" transparent opacity={.9}/></lineSegments>}
  {arrows&&<Instances geometry={arrowGeo} material={arrowMat} items={arrowItems} colors={data.arrows.map(a=>a.color==='out'?'#c75f42':'#e8f2e2')}/>}
 </group>
}
function Fence({data}:{data:Lot2Scene}){
 const {W,gateTop,borderY}=LOT2_LAYOUT
 const box=useMemo(()=>new THREE.BoxGeometry(1,1,1),[])
 const material=useMemo(()=>new THREE.MeshStandardMaterial({color:PAL.steel,roughness:.5,metalness:.7}),[])
 const meshMat=useMemo(()=>new THREE.MeshStandardMaterial({map:fenceTexture(5,3),color:'#d5d9d3',transparent:true,alphaTest:.25,side:THREE.DoubleSide,roughness:.7,metalness:.35}),[])
 const sign=useMemo(()=>new THREE.MeshStandardMaterial({map:signTexture('BÃI 2 · 1.200 XE'),side:THREE.DoubleSide,roughness:.7}),[])
 const {items,panels}=useMemo(()=>{
  const items:InstanceItem[]=[],panels:{x:number;z:number;angle:number;len:number}[]=[]
  data.fenceRuns.forEach(({a,b})=>{
   const dx=b.x-a.x,dz=b.y-a.y,len=Math.hypot(dx,dz),angle=Math.atan2(-dz,dx),n=Math.ceil(len/2.25)
   for(let i=0;i<=n;i++)items.push({x:a.x+dx*i/n,y:.78,z:a.y+dz*i/n,sx:.085,sy:1.56,sz:.085})
   for(const y of [.25,1.4])items.push({x:(a.x+b.x)/2,y,z:(a.y+b.y)/2,rotY:angle,sx:len,sy:.045,sz:.045})
   // Fence panels use repeating sections to keep the wire mesh at a natural scale.
   for(let i=0;i<n;i++)panels.push({x:a.x+dx*(i+.5)/n,z:a.y+dz*(i+.5)/n,angle,len:len/n})
  })
  for(const z of [gateTop-.12,borderY+.12])items.push({x:W,y:1.6,z,sx:.16,sy:3.2,sz:.16})
  items.push({x:W,y:3.15,z:(gateTop+borderY)/2,sx:.16,sy:.18,sz:3.35})
  return {items,panels}
 },[data,W,gateTop,borderY])
 useEffect(()=>()=>{box.dispose();material.dispose();meshMat.dispose();sign.dispose()},[box,material,meshMat,sign])
 return <group>
  <Instances geometry={box} material={material} items={items} castShadow/>
  <GateControl position={[W-.4,0,(gateTop+borderY)/2]} rotation={-Math.PI/2} width={borderY-gateTop} entrySide={-1}/>
  {panels.map((p,i)=><mesh key={i} position={[p.x,.82,p.z]} rotation={[0,p.angle,0]} material={meshMat}><planeGeometry args={[p.len,1.15]}/></mesh>)}
  <mesh position={[W+.02,2.8,(gateTop+borderY)/2]} rotation={[0,Math.PI/2,0]} material={sign}><planeGeometry args={[2.7,.5]}/></mesh>
 </group>
}

function CanopyWall({data}:{data:Lot2Scene}){
 const {y,height,thickness,openingX,openingWidth}=data.wall
 const right=openingX+openingWidth,W=LOT2_LAYOUT.W,doorHeight=2.35
 return <group name="canopy-wall">
  <mesh position={[openingX/2,height/2,y]} castShadow receiveShadow><boxGeometry args={[openingX,height,thickness]}/><meshStandardMaterial color={PAL.wall} roughness={.9}/></mesh>
  <mesh position={[(right+W)/2,height/2,y]} castShadow receiveShadow><boxGeometry args={[W-right,height,thickness]}/><meshStandardMaterial color={PAL.wall} roughness={.9}/></mesh>
  <mesh position={[openingX+openingWidth/2,(height+doorHeight)/2,y]} castShadow><boxGeometry args={[openingWidth,height-doorHeight,thickness]}/><meshStandardMaterial color={PAL.wall} roughness={.9}/></mesh>
 </group>
}

export function Lot2Park3D({registerExport}:{registerExport?:(fn:(()=>Promise<void>)|null)=>void}){
 const data=useMemo(()=>buildLot2Scene(),[])
 const [view,setView]=useState<View>('overview'),[canopy,setCanopy]=useState<CanopyMode>('ghost'),[lines,setLines]=useState(true),[arrows,setArrows]=useState(true),[ready,setReady]=useState(false),[error,setError]=useState(false),[busy,setBusy]=useState(false)
 const api=useRef<ExportApi|null>(null)
 const camera=useMemo(()=>goal(view),[view])
 const markReady=useCallback(()=>setReady(true),[])
 const exportPng=useCallback(async()=>{
  if(busy)return
  setBusy(true)
  try{const blob=await api.current?.exportPng(4096);if(blob)downloadBlob(blob,`bai-2-1200-xe-3d-${view}.png`)}finally{setBusy(false)}
 },[busy,view])
 useEffect(()=>{registerExport?.(exportPng);return ()=>registerExport?.(null)},[registerExport,exportPng])
 useEffect(()=>{try{const c=document.createElement('canvas'),gl=c.getContext('webgl2');if(!gl)setError(true);else gl.getExtension('WEBGL_lose_context')?.loseContext()}catch{setError(true)}},[])
 const canopyModel=useMemo(()=>({canopy:data.canopy}),[data])
 const planters=useMemo(()=>[{id:'b2-bottom',label:'Bồn hoa Bãi 2',rect:{x:.1,y:LOT2_LAYOUT.landscapeY,w:LOT2_LAYOUT.W-.2,h:.9}}],[])
 if(error)return <div role="alert" className="flex flex-1 items-center justify-center bg-panel-2 p-8 text-center"><div><h2 className="font-semibold">Không khởi tạo được 3D Bãi 2</h2><p className="mt-2 text-sm text-ink-2">Hãy bật tăng tốc phần cứng của trình duyệt rồi tải lại trang.</p></div></div>
 const buttons:[View,string,typeof Move3d][]=[['overview','Toàn bãi',Move3d],['top','Nhìn từ trên',ArrowUp],['gate','Cổng · ngoài',DoorOpen],['inside','Cổng · trong',DoorOpen],['canopy','Mái che',Warehouse]]
 return <div className="relative min-h-0 flex-1 overflow-hidden bg-[#dce7ec]" data-lot2-3d="true" data-bike-count={data.bikes.length} data-status={ready?'ready':'loading'}>
  <SceneErrorBoundary onError={()=>setError(true)}>
   <Canvas shadows="percentage" dpr={[1,1.4]} camera={{position:[LOT2_LAYOUT.W+29,48,LOT2_LAYOUT.H+32],fov:38,near:.1,far:500}} gl={{antialias:true,preserveDrawingBuffer:true,toneMapping:THREE.ACESFilmicToneMapping,toneMappingExposure:1.05}} fallback={<div>Trình duyệt không hỗ trợ WebGL.</div>}>
    <color attach="background" args={['#dce7ec']}/><fog attach="fog" args={['#dce7ec',130,290]}/>
    <hemisphereLight args={['#dfeaf4','#827864',2]}/>
    <directionalLight position={[12,58,12]} intensity={3.2} castShadow shadow-mapSize={[2048,2048]} shadow-camera-left={-55} shadow-camera-right={55} shadow-camera-top={55} shadow-camera-bottom={-55} shadow-camera-near={.1} shadow-camera-far={130} shadow-bias={-.0003}/>
    <directionalLight position={[70,25,55]} intensity={.6} color="#d7e9f6"/>
    <Yard data={data} lines={lines} arrows={arrows}/>
    <Scooters bikes={data.bikes}/><Canopy model={canopyModel} mode={canopy}/><CanopyWall data={data}/><Fence data={data}/><Planters planters={planters}/>
    <OrbitControls makeDefault enableDamping dampingFactor={.085} minDistance={2.5} maxDistance={200} maxPolarAngle={Math.PI/2-.02} screenSpacePanning/>
    <CameraDirector goal={camera}/><ExportBridge api={api}/><Ready onReady={markReady}/>
   </Canvas>
  </SceneErrorBoundary>
  <div className="absolute inset-x-3 top-3 z-10 flex flex-wrap items-center gap-1 rounded-lg border border-line bg-panel/95 p-1.5 shadow-sm backdrop-blur">
   {buttons.map(([id,label,Icon])=><button key={id} onClick={()=>setView(id)} aria-pressed={view===id} title={label} className={cn('inline-flex h-8 items-center gap-1.5 rounded-md px-2 sm:px-3 text-xs font-medium transition-colors',view===id?'bg-ink text-panel':'text-ink-2 hover:bg-line-2')}><Icon className="h-3.5 w-3.5"/><span className="hidden sm:inline">{label}</span></button>)}
   <span className="mx-1 h-5 w-px bg-line hidden sm:block"/>
   <button onClick={()=>setCanopy(c=>c==='ghost'?'solid':c==='solid'?'hidden':'ghost')} title={`Mái: ${canopy==='solid'?'đặc':canopy==='ghost'?'trong suốt':'ẩn'}`} className="inline-flex h-8 items-center gap-1.5 rounded-md px-2 sm:px-3 text-xs font-medium text-ink-2 hover:bg-line-2"><Eye className="h-3.5 w-3.5"/><span className="hidden sm:inline">Mái: {canopy==='solid'?'đặc':canopy==='ghost'?'trong suốt':'ẩn'}</span></button>
   <label className="hidden md:flex items-center gap-1.5 px-2 text-xs text-ink-2"><input type="checkbox" checked={lines} onChange={e=>setLines(e.target.checked)} className="h-3.5 w-3.5"/>Vạch đỗ</label>
   <label className="hidden md:flex items-center gap-1.5 px-2 text-xs text-ink-2"><input type="checkbox" checked={arrows} onChange={e=>setArrows(e.target.checked)} className="h-3.5 w-3.5"/>Hướng đi</label>
   <button disabled={!ready||busy} onClick={exportPng} title="Xuất PNG 3D" className={cn('ml-auto inline-flex h-8 items-center gap-1.5 rounded-md px-2 sm:px-3 text-xs font-medium transition-colors',busy||!ready?'bg-ink/50 text-panel':'bg-ink text-panel hover:bg-ink/85')}><Download className="h-3.5 w-3.5"/><span className="hidden sm:inline">{busy?'Đang xuất…':'Xuất PNG'}</span></button>
  </div>
  <div className="pointer-events-none absolute bottom-3 left-3 rounded-lg border border-line bg-panel/95 px-2 sm:px-3 py-1.5 sm:py-2 text-[10px] sm:text-xs text-ink-2 shadow-sm">Bãi 2 · <b>1.200 xe</b> <span className="hidden sm:inline">· Rê để xoay · Cuộn để phóng to · Chuột phải để di chuyển · Phối cảnh minh họa theo bản 2D.</span></div>
  {!ready&&<div className="pointer-events-none absolute bottom-4 right-4 rounded-lg bg-panel/95 px-2 sm:px-3 py-1.5 sm:py-2 text-[10px] sm:text-xs">Đang dựng 1.200 xe…</div>}
 </div>
}

export { Yard as Lot2Yard, Fence as Lot2Fence, CanopyWall as Lot2CanopyWall }
