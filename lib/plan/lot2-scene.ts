import type { Bike, Pt, Rect } from './types'
import { LOT2_MID_PER_ROW, LOT2_BORDER_COUNTS } from './lot2-distribution'

/** The latest independent 2D drawing coordinates, also used by the 3D scene. */
const row=1.85,aisle=1.5,pair=row*2,start=3.6,pitch=pair+aisle
const midTops=LOT2_MID_PER_ROW.map((_,i)=>start+i*pitch)
const bottom=midTops[4]+pair,exitY=bottom,borderY=bottom+aisle
const gateTop=bottom-aisle,gateInY=bottom-aisle/2,gateOutY=bottom+aisle/2
// The border row backs onto the canopy wall; there is no aisle between them.
const roofY=borderY+row
const roofTops=Array.from({length:4},(_,i)=>roofY+i*(row+aisle))
const roofEnd=roofTops[3]+row,landscapeY=roofEnd+aisle,H=landscapeY+1
export const LOT2_LAYOUT={W:44.751,H,row,aisle,pair,start,pitch,midTops,bottom,exitY,borderY,roofY,roofTops,roofEnd,landscapeY,gateTop,gateInY,gateOutY,
  bevelA:{x:36.85,y:2.25},bevelB:{x:43.2,y:10.6},
} as const
export interface Lot2Scene {
  bikes:Bike[]
  outline:Pt[]
  fenceRuns:{a:Pt;b:Pt}[]
  canopy:Rect
  wall:{y:number;height:number;thickness:number;openingX:number;openingWidth:number}
  aislePaths:Pt[][]
  arrows:{x:number;y:number;angle:number;color:'in'|'out'}[]
}

export function buildLot2Scene():Lot2Scene {
 const {W,H}=LOT2_LAYOUT,bikes:Bike[]=[]
 const put=(rowId:string,i:number,x:number,y:number,angle:number)=>{
  const group=rowId.replace(/^B2-/,'').replace(/[AB]$/,'')
  bikes.push({id:`${rowId}-${String(i+1).padStart(2,'0')}`,code:String(i+1).padStart(2,'0'),rowId,group,index:i,
   zone:rowId.startsWith('B2-C')?'mid':rowId.startsWith('B2-MC')&&/^B2-MC\d/.test(rowId)?'canopy':rowId==='B2-TR'?'top':rowId.startsWith('B2-LT')?'left':'right',
   x,y,angle,facing:angle===180?'down':angle===270?'left':angle===90?'right':'up',w:.5,h:1.7})
 }
 const horizontal=(id:string,n:number,x:number,y:number,w:number,angle:number)=>{for(let i=0;i<n;i++)put(id,i,x+(i+.5)*w/n,y+row/2,angle)}
 const vertical=(id:string,n:number,x:number,y:number,len:number,angle:number)=>{for(let i=0;i<n;i++)put(id,i,x+row/2,y+(i+.5)*len/n,angle)}
 horizontal('B2-TR',LOT2_BORDER_COUNTS.TR,2.55,.25,33.6,0)
 vertical('B2-LT1',LOT2_BORDER_COUNTS.LT1,.2,3.6,14.1,270)
 vertical('B2-LT2',LOT2_BORDER_COUNTS.LT2,.2,19.2,8.9,270)
 vertical('B2-PR',LOT2_BORDER_COUNTS.PR,42.5,11.2,gateTop-11.2,90)
 const a=LOT2_LAYOUT.bevelA,b=LOT2_LAYOUT.bevelB,angle=Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI
 for(let i=0;i<LOT2_BORDER_COUNTS.BV;i++){const t=(i+.5)/LOT2_BORDER_COUNTS.BV;put('B2-BV',i,a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t,angle)}
 LOT2_MID_PER_ROW.forEach((n,i)=>{
  horizontal(`B2-C${i+1}A`,n,3.55,midTops[i],n*.535,180)
  horizontal(`B2-C${i+1}B`,n,3.55,midTops[i]+row,n*.535,0)
 })
 horizontal('B2-MCL',16,.25,borderY,8.56,180)
 horizontal('B2-MCR',64,10.5,borderY,33.75,180)
 roofTops.forEach((y,k)=>{
  const id=`B2-MC${k+1}`
  for(let i=0;i<80;i++)put(id,i,i<16?.25+(i+.5)*8.56/16:10.5+(i-16+.5)*33.75/64,y+row/2,k%2?180:0)
 })
 const outline=[{x:0,y:0},{x:36.9,y:0},{x:W,y:11},{x:W,y:H},{x:0,y:H}]
 const fenceRuns=[
  {a:outline[0],b:outline[1]},{a:outline[1],b:outline[2]},
  {a:outline[2],b:{x:W,y:gateTop}},{a:{x:W,y:borderY},b:outline[3]},
  {a:outline[3],b:outline[4]},
  {a:outline[4],b:{x:0,y:19.2}},{a:{x:0,y:17.7},b:outline[0]},
 ]
 const crossRight=(y:number)=>y<10.4?35.6+(y-3.5)*5.2/6.9:41.75
 const aislePaths:Pt[][]=[
  [{x:2.8,y:bottom+.75},{x:2.8,y:2.85},{x:34.8,y:2.85},{x:35.6,y:3.5},{x:40.8,y:10.4},{x:41.75,y:12.7},{x:41.75,y:gateInY},{x:W,y:gateInY}],
  [{x:2.8,y:gateOutY},{x:W,y:gateOutY}],
  [{x:9.75,y:exitY+.75},{x:9.75,y:roofEnd+.75}],
  ...midTops.slice(1).map((y,i)=>[{x:i===2?-.6:2.8,y:y-.75},{x:crossRight(y-.75),y:y-.75}]),
  ...[...roofTops.slice(1).map(y=>y-.75),roofEnd+.75].map(y=>[{x:.25,y},{x:44.25,y}]),
 ]
 const arrows:Lot2Scene['arrows']=[]
 for(let x=6;x<34;x+=5)arrows.push({x,y:2.85,angle:270,color:'in'})
 for(let y=6;y<27;y+=4.5)arrows.push({x:2.8,y,angle:180,color:'in'})
 for(let y=13;y<27;y+=4)arrows.push({x:41.75,y,angle:0,color:'in'})
 for(let x=6;x<36;x+=5)arrows.push({x,y:exitY+.75,angle:90,color:'in'})
 arrows.push({x:W-.4,y:gateInY,angle:270,color:'in'},{x:W-.4,y:exitY+.75,angle:90,color:'out'},{x:9.75,y:roofY-.65,angle:180,color:'in'})
 return {bikes,outline,fenceRuns,canopy:{x:0,y:roofY-.05,w:W,h:roofEnd-roofY+.1},wall:{y:roofY,height:2.7,thickness:.12,openingX:9,openingWidth:aisle},aislePaths,arrows}
}
