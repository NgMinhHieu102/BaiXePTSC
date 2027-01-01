import { NextResponse } from 'next/server'
import { buildModel } from '@/lib/plan/build'
import { DEFAULT_PARAMS } from '@/lib/plan/defaults'
import { buildB2 } from '@/lib/plan/bai2'
import { PDF_B1, b1PdfMap } from '@/lib/plan/pdf-layout'

export function GET(request:Request){
  const b1=buildModel(DEFAULT_PARAMS),b2=buildB2(),map=b1PdfMap(b1)
  const match=(i:number,j:number)=>Math.hypot(PDF_B1[i].x-b2.poly[j].x-b2.offset.x,PDF_B1[i].y-b2.poly[j].y-b2.offset.y)<1e-8
  const mapped=b1.bikes.map(map)
  return NextResponse.json({
    checks:{sharedTop:match(3,0),sharedKink:match(4,11),sharedBottom:match(5,10),b1Count850:b1.bikes.length===850,b2Count1200:b2.bikes.length===1200,canopy4Rows:b2.canopy.rowIds.length===4,finiteCoordinates:mapped.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y))},
    totals:{b1:b1.bikes.length,b2:b2.bikes.length,all:b1.bikes.length+b2.bikes.length},
    b2:{area:b2.area,stats:b2.stats,issues:b2.issues,rows:b2.rows.map(r=>({id:r.id,count:r.count,access:r.access.status,outside:r.outside}))},
    ...(new URL(request.url).searchParams.has('details')?{details:{bikes:b2.bikes,rows:b2.rows,aisles:b2.aisles,poly:b2.poly}}:{}),
    note:'Shared geometry from vector PDF. Repositioned layout and unconfirmed area/access require verification; no safety certification.',
  })
}
