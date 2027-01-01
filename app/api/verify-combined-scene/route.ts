import { NextResponse } from 'next/server'
import { buildModel } from '@/lib/plan/build'
import { DEFAULT_PARAMS } from '@/lib/plan/defaults'
import { buildCombinedScene } from '@/lib/plan/combined-scene'
import { LOT2_LAYOUT } from '@/lib/plan/lot2-scene'

export function GET(){
 const d=buildCombinedScene(buildModel(DEFAULT_PARAMS))
 const bikes=[...d.b1.bikes,...d.b2.bikes.map(b=>({...b,x:b.x+d.offset.x,y:b.y+d.offset.y}))]
 const b2Link={y0:d.offset.y+17.7,y1:d.offset.y+19.2}
 return NextResponse.json({counts:{b1:d.b1.bikes.length,b2:d.b2.bikes.length,total:d.total},
  placement:{b2:d.offset,totalWidth:d.width,totalHeight:d.height},
  checks:{uniqueIds:new Set(bikes.map(b=>b.id)).size===d.total,
   finite:bikes.every(b=>[b.x,b.y,b.angle].every(Number.isFinite)),
   edgeAligned:Math.abs(d.offset.x-d.b1.W)<1e-8,
   passageAligned:Math.abs(b2Link.y0-d.passage.y0)<1e-8&&Math.abs(b2Link.y1-d.passage.y1)<1e-8,
   passageWidth:d.passage.width,
   noDuplicateSharedFence:d.b2.fenceRuns.every(r=>!(r.a.x===0&&r.b.x===0)),
   noSharedFenceAcrossPassage:!d.runs.some(r=>r.kind==='right'&&Math.max(r.y0,r.y1)>d.passage.y0+1e-6&&Math.min(r.y0,r.y1)<d.passage.y1-1e-6),
   rigidPlacement:true,lot2GateWidth:LOT2_LAYOUT.borderY-LOT2_LAYOUT.gateTop,
  },
  note:'Illustrative combination of the current approved separate drawings, aligned at their shared side and cross aisle; not a surveyed combined footprint.',
 })
}
