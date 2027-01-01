'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import { ArrowUp, Download, Eye, Move3d, Route } from 'lucide-react'
import type { PlanModel } from '@/lib/plan/types'
import { buildCombinedScene } from '@/lib/plan/combined-scene'
import { LOT2_LAYOUT } from '@/lib/plan/lot2-scene'
import { downloadBlob } from '@/lib/plan/export'
import { CameraDirector, ExportBridge, SceneErrorBoundary, type CameraGoal, type ExportApi } from './Park3D'
import { Lot2Yard, Lot2Fence, Lot2CanopyWall } from './Lot2Park3D'
import { Yard } from './scene/Yard'
import { Boundary } from './scene/Boundary'
import { Stadium } from './scene/Stadium'
import { Scooters } from './scene/Scooters'
import { Canopy, type CanopyMode } from './scene/Canopy'
import { Planters } from './scene/Planters'
import { cn } from '@/lib/utils'

type View='overview'|'top'|'b1'|'b2'|'join'
type Data=ReturnType<typeof buildCombinedScene>
function cameraGoal(view:View,d:Data):CameraGoal {
 const {width:W,height:H,offset,b1,passage}=d,up=new THREE.Vector3(0,1,0),cx=(W-18)/2,cy=H/2
 switch(view){
  case 'top':return {pos:new THREE.Vector3(cx,114,cy+.01),target:new THREE.Vector3(cx,0,cy),up:new THREE.Vector3(0,0,-1)}
  case 'b1':return {pos:new THREE.Vector3(b1.W/2+10,40,b1.H+22),target:new THREE.Vector3(b1.W/2,.5,b1.H/2),up}
  case 'b2':return {pos:new THREE.Vector3(offset.x+LOT2_LAYOUT.W+23,43,offset.y+LOT2_LAYOUT.H+22),target:new THREE.Vector3(offset.x+LOT2_LAYOUT.W/2,.5,offset.y+LOT2_LAYOUT.H/2),up}
  case 'join':return {pos:new THREE.Vector3(offset.x+6,13,passage.y1+14),target:new THREE.Vector3(offset.x-1,.5,(passage.y0+passage.y1)/2),up}
  default:return {pos:new THREE.Vector3(W+50,85,H+58),target:new THREE.Vector3(cx,.7,cy+1),up}
 }
}
function FirstFrame({ready}:{ready:()=>void}){
 const n=useRef(0);useFrame(()=>{if(++n.current===3)ready()});return null
}
const nextRoof=(m:CanopyMode):CanopyMode=>m==='solid'?'ghost':m==='ghost'?'hidden':'solid'
const roofLabel=(m:CanopyMode)=>m==='solid'?'đặc':m==='ghost'?'trong suốt':'ẩn'

export function CombinedPark3D({model,registerExport}:{model:PlanModel;registerExport?:(fn:(()=>Promise<void>)|null)=>void}){
 const data=useMemo(()=>buildCombinedScene(model),[model])
 const [view,setView]=useState<View>('overview'),[roof1,setRoof1]=useState<CanopyMode>('solid'),[roof2,setRoof2]=useState<CanopyMode>('solid')
 const [lines,setLines]=useState(true),[arrows,setArrows]=useState(true),[ready,setReady]=useState(false),[error,setError]=useState(false),[busy,setBusy]=useState(false)
 const api=useRef<ExportApi|null>(null),camera=useMemo(()=>cameraGoal(view,data),[view,data])
 const onReady=useCallback(()=>setReady(true),[])
 const b2Canopy=useMemo(()=>({canopy:data.b2.canopy}),[data])
 const b2Planters=useMemo(()=>[{id:'b2-bottom',label:'Bồn hoa Bãi 2',rect:{x:.1,y:LOT2_LAYOUT.landscapeY,w:LOT2_LAYOUT.W-.2,h:.9}}],[])
 const exportPng=useCallback(async()=>{
  if(busy)return
  setBusy(true)
  try{const blob=await api.current?.exportPng(4096);if(blob)downloadBlob(blob,`tong-the-bai-1-bai-2-${data.total}-xe-3d-${view}.png`)}finally{setBusy(false)}
 },[busy,view,data.total])
 useEffect(()=>{registerExport?.(exportPng);return ()=>registerExport?.(null)},[registerExport,exportPng])
 useEffect(()=>{try{const c=document.createElement('canvas'),gl=c.getContext('webgl2');if(!gl)setError(true);else gl.getExtension('WEBGL_lose_context')?.loseContext()}catch{setError(true)}},[])
 if(error)return <div role="alert" className="flex flex-1 items-center justify-center bg-panel-2 p-8 text-center"><div><h2 className="font-semibold">Không khởi tạo được 3D tổng thể</h2><p className="mt-2 text-sm text-ink-2">Bật tăng tốc phần cứng của trình duyệt rồi tải lại trang.</p></div></div>
 const buttons:[View,string][]=[['overview','Toàn bộ hai bãi'],['top','Nhìn từ trên'],['b1','Cận Bãi 1'],['b2','Cận Bãi 2'],['join','Lối nối hai bãi']]
 return <div className="relative min-h-0 flex-1 overflow-hidden bg-[#dce7ec]" data-combined-3d="true" data-total={data.total} data-status={ready?'ready':'loading'}>
  <SceneErrorBoundary onError={()=>setError(true)}>
   <Canvas shadows="percentage" dpr={[1,1.3]} camera={{position:[data.width+50,85,data.height+58],fov:38,near:.1,far:650}} gl={{antialias:true,preserveDrawingBuffer:true,toneMapping:THREE.ACESFilmicToneMapping,toneMappingExposure:1.05}}>
    <color attach="background" args={['#dce7ec']}/><fog attach="fog" args={['#dce7ec',180,390]}/>
    <hemisphereLight args={['#e2ecf5','#827864',2]}/>
    <directionalLight position={[25,78,20]} intensity={3.2} castShadow shadow-mapSize={[2048,2048]} shadow-camera-left={-85} shadow-camera-right={85} shadow-camera-top={80} shadow-camera-bottom={-80} shadow-camera-near={.1} shadow-camera-far={180} shadow-bias={-.0003}/>
    <directionalLight position={[110,35,80]} intensity={.6} color="#d5e8f5"/>
    <group name="bai-1" userData={{lot:'B1',count:model.bikes.length}}>
     <Yard model={model} shape={data.shape} runs={data.runs} showLines={lines} showArrows={arrows} flaggedIds={[]}/>
     <Scooters bikes={model.bikes}/><Planters planters={model.planters}/><Canopy model={model} mode={roof1}/>
     <Boundary model={model} shape={data.shape} runs={data.runs}/><Stadium model={model}/>
    </group>
    <group name="bai-2" position={[data.offset.x,0,data.offset.y]} userData={{lot:'B2',count:data.b2.bikes.length}}>
     <Lot2Yard data={data.b2} lines={lines} arrows={arrows} ground={false}/>
     <Scooters bikes={data.b2.bikes}/><Canopy model={b2Canopy} mode={roof2}/><Lot2CanopyWall data={data.b2}/>
     <Lot2Fence data={data.b2}/><Planters planters={b2Planters}/>
    </group>
    <OrbitControls makeDefault enableDamping dampingFactor={.085} minDistance={3} maxDistance={300} maxPolarAngle={Math.PI/2-.02} screenSpacePanning/>
    <CameraDirector goal={camera}/><ExportBridge api={api}/><FirstFrame ready={onReady}/>
   </Canvas>
  </SceneErrorBoundary>
  <div className="absolute inset-x-3 top-3 z-10 flex flex-wrap items-center gap-1 rounded-lg border border-line bg-panel/95 p-1.5 shadow-sm backdrop-blur">
   {buttons.map(([id,label])=><button key={id} onClick={()=>setView(id)} aria-pressed={view===id} className={cn('inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-xs font-medium',view===id?'bg-ink text-panel':'text-ink-2 hover:bg-line-2')}>{id==='top'?<ArrowUp className="h-4 w-4"/>:id==='join'?<Route className="h-4 w-4"/>:<Move3d className="h-4 w-4"/>}{label}</button>)}
   <span className="mx-1 h-6 border-l border-line"/>
   <button onClick={()=>setRoof1(nextRoof)} className="inline-flex items-center gap-1.5 rounded-md px-2 py-2 text-xs hover:bg-line-2"><Eye className="h-4 w-4"/>Mái Bãi 1: {roofLabel(roof1)}</button>
   <button onClick={()=>setRoof2(nextRoof)} className="inline-flex items-center gap-1.5 rounded-md px-2 py-2 text-xs hover:bg-line-2"><Eye className="h-4 w-4"/>Mái Bãi 2: {roofLabel(roof2)}</button>
   <label className="flex gap-1.5 px-2 text-xs"><input type="checkbox" checked={lines} onChange={e=>setLines(e.target.checked)}/>Vạch đỗ</label>
   <label className="flex gap-1.5 px-2 text-xs"><input type="checkbox" checked={arrows} onChange={e=>setArrows(e.target.checked)}/>Hướng đi</label>
   <button disabled={!ready||busy} onClick={exportPng} className="ml-auto inline-flex items-center gap-1.5 rounded-md bg-ink px-3 py-2 text-xs text-panel disabled:opacity-50"><Download className="h-4 w-4"/>{busy?'Đang xuất…':'Xuất PNG tổng thể'}</button>
  </div>
  <div className="pointer-events-none absolute bottom-3 left-3 rounded-lg border border-line bg-panel/95 px-3 py-2 text-xs text-ink-2 shadow-sm">Bãi 1: <b>{model.bikes.length} xe</b> · Bãi 2: <b>{data.b2.bikes.length} xe</b> · Tổng: <b>{data.total.toLocaleString('vi-VN')} xe</b> · Rê để xoay · Cuộn để phóng to · Mô hình minh họa ghép hai bản hiện tại.</div>
  {!ready&&<div className="absolute bottom-4 right-4 rounded-lg bg-panel/95 px-3 py-2 text-xs">Đang dựng hai bãi…</div>}
 </div>
}
