import { NextResponse } from 'next/server'
import { buildLot2Scene, LOT2_LAYOUT } from '@/lib/plan/lot2-scene'

export function GET(request:Request){
 const scene=buildLot2Scene(),ids=new Set(scene.bikes.map(b=>b.id))
 return NextResponse.json({
  count:scene.bikes.length,uniqueIds:ids.size,
  clusters:Array.from({length:5},(_,i)=>scene.bikes.filter(b=>b.group===`C${i+1}`).length),
  canopy:scene.bikes.filter(b=>b.zone==='canopy').length,
  sameDimensions:scene.bikes.every(b=>b.w===.5&&b.h===1.7),
  finite:scene.bikes.every(b=>[b.x,b.y,b.angle].every(Number.isFinite)),
  gateOpening:LOT2_LAYOUT.borderY-LOT2_LAYOUT.gateTop,aisleWidth:LOT2_LAYOUT.aisle,
  ...(new URL(request.url).searchParams.has('details')?{bikes:scene.bikes,outline:scene.outline,canopyRect:scene.canopy,wall:scene.wall}:{}),
 })
}
