import type { PlanModel } from './types'
import { lotRuns, lotShape, type EdgeRun } from './lot'
import { buildLot2Scene, LOT2_LAYOUT } from './lot2-scene'

/** Rigid placement of the approved drawings: share the edge and align the 1.5 m passage. */
export function buildCombinedScene(b1:PlanModel){
 const shape=lotShape(b1),b2=buildLot2Scene()
 const offset={x:b1.W,y:b1.marks.yE0-17.7}
 const passage={y0:b1.marks.yE0,y1:b1.marks.yE1,width:b1.marks.yE1-b1.marks.yE0}
 // The shared fence belongs to Bãi 1. Open it at the aligned cross passage.
 const runs:EdgeRun[]=lotRuns(b1,shape).flatMap(r=>{
  if(r.kind!=='right')return [r]
  const lo=Math.min(r.y0,r.y1),hi=Math.max(r.y0,r.y1)
  if(hi<=passage.y0||lo>=passage.y1)return [r]
  const out:EdgeRun[]=[]
  if(lo<passage.y0)out.push({...r,y0:lo,y1:passage.y0})
  if(hi>passage.y1)out.push({...r,y0:passage.y1,y1:hi})
  return out
 })
 const b2Joined={...b2,fenceRuns:b2.fenceRuns.filter(r=>!(Math.abs(r.a.x)<1e-8&&Math.abs(r.b.x)<1e-8))}
 const total=b1.bikes.length+b2.bikes.length
 return {b1,shape,runs,b2:b2Joined,offset,passage,total,
  width:b1.W+LOT2_LAYOUT.W,height:Math.max(shape.height,b1.H,offset.y+LOT2_LAYOUT.H),
 }
}
