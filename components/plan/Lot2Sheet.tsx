'use client'

import type { B2Model } from '@/lib/plan/bai2'
import { svgNumber } from '@/lib/plan/svg-number'
import { LOT2_LAYOUT } from '@/lib/plan/lot2-scene'
import { LOT2_MID_PER_ROW, LOT2_BORDER_COUNTS, LOT2_MID_TOTAL, LOT2_BORDER_TOTAL, LOT2_RELOCATED } from '@/lib/plan/lot2-distribution'
import { LOT2_SHEET } from '@/lib/plan/lot2-sheet-geometry'
export { LOT2_SHEET } from '@/lib/plan/lot2-sheet-geometry'
import { Chevrons, Arrow, CurveArrow, Tag, DimH, SheetDefs, type SheetView } from './SheetSvg'
import { PALETTE as C, FONT_MONO, FONT_SANS } from './theme'

type Point = {x:number;y:number}
const {W,H,aisle:AISLE,row:ROW,pair:PAIR,midTops,bottom,exitY,borderY,roofY,roofTops,roofEnd,landscapeY,gateTop,gateInY,gateOutY}=LOT2_LAYOUT
const X=4.6,Y=3.6,TX=52.8,TW=10.3
const MID_COUNTS=LOT2_MID_PER_ROW
const points=(ps:Point[])=>ps.map(p=>`${p.x},${p.y}`).join(' ')
const crossRight=(y:number)=>y<10.4?35.6+(y-3.5)*5.2/6.9:41.75

function Note({x,y,text,size=.35,bold=false,tone=C.inkSoft}:{x:number;y:number;text:string;size?:number;bold?:boolean;tone?:string}){
 return <text x={x} y={y} fontFamily={FONT_MONO} fontSize={size} fontWeight={bold?700:400} fill={tone}>{text}</text>
}
function Metric({x,y,label,value}:{x:number;y:number;label:string;value:string}){
 return <g><Note x={x} y={y} text={label} size={.28}/><text x={x} y={y+1.4} fontSize={1.48} fontFamily={FONT_SANS} fontWeight={800} fill={C.ink}>{value}</text></g>
}
function SidePanel({model}:{model:B2Model}){
 const x=TX+.55,w=TW-1.1
 const rows:[string,number][]=[['Khu giữa · 5 cụm',model.stats.mid],['Viền trên',LOT2_BORDER_COUNTS.TR],['Viền trái · 2 đoạn',LOT2_BORDER_COUNTS.LT1+LOT2_BORDER_COUNTS.LT2],['Viền chéo trên',LOT2_BORDER_COUNTS.BV],['Viền phải',LOT2_BORDER_COUNTS.PR],['Viền giáp mái che',80],['Trong mái che · 4 hàng',320]]
 const rule=(y:number)=><line x1={x} y1={y} x2={x+w} y2={y} stroke={C.line} strokeWidth={.035}/>
 return <g>
  <rect x={TX} y={Y} width={TW} height={H} fill={C.paper} stroke={C.inkSoft} strokeOpacity={.5} strokeWidth={.045}/>
  <Note x={x} y={Y+.65} text="PTSC M&C · BÃI XE MÁY 2" size={.31}/>
  <text x={x} y={Y+1.65} fontFamily={FONT_SANS} fontSize={.9} fontWeight={800} fill={C.ink}>MẶT BẰNG 1.700 m²</text>
  <text x={x} y={Y+2.28} fontFamily={FONT_SANS} fontSize={.4} fill={C.inkSoft}>Sơ đồ kiểm đếm và bố trí xe máy</text>
  {rule(Y+2.9)}
  <Metric x={x} y={Y+3.7} label="TỔNG XE" value="1.200"/>
  <Metric x={x+5.25} y={Y+3.7} label="KHU GIỮA" value={String(model.stats.mid)}/>
  <Note x={x} y={Y+5.8} text="Theo phác thảo đã chốt · đủ 1.200 ký hiệu" size={.27}/>
  {rule(Y+6.5)}
  <Note x={x} y={Y+7.25} text="BẢNG ĐẾM THEO KHU" size={.3}/>
  {rows.map(([label,count],i)=><g key={label}>
   <text x={x} y={Y+8.1+i*.88} fontFamily={FONT_SANS} fontSize={.45} fill={C.ink}>{label}</text>
   <text x={x+w} y={Y+8.1+i*.88} textAnchor="end" fontFamily={FONT_MONO} fontSize={.48} fontWeight={700} fill={C.ink}>{count}</text>
   <line x1={x} x2={x+w} y1={Y+8.38+i*.88} y2={Y+8.38+i*.88} stroke={C.line} strokeWidth={.025}/>
  </g>)}
  <text x={x} y={Y+14.55} fontFamily={FONT_SANS} fontSize={.52} fontWeight={800} fill={C.ink}>TỔNG CỘNG</text>
  <text x={x+w} y={Y+14.55} textAnchor="end" fontFamily={FONT_MONO} fontSize={.66} fontWeight={800} fill={C.ink}>{model.bikes.length.toLocaleString('vi-VN')}</text>
  {rule(Y+15.2)}
  <Note x={x} y={Y+16} text="SO VỚI MỤC TIÊU 1.200 XE" size={.28}/>
  <rect x={x} y={Y+16.6} width={w} height={.26} fill={C.green} fillOpacity={.78}/>
  <line x1={x+w} x2={x+w} y1={Y+16.4} y2={Y+17} stroke={C.ink} strokeWidth={.055}/>
  <Note x={x} y={Y+17.5} text="0" size={.27}/><Note x={x+w-1.25} y={Y+17.5} text="1.200" size={.27}/>
  {rule(Y+18.15)}
  <Note x={x} y={Y+18.95} text="KÝ HIỆU / PHÂN LUỒNG" size={.3}/>
  <rect x={x} y={Y+19.65} width={.7} height={.45} fill={C.strip} stroke={C.stripLine} strokeWidth={.035}/>
  <text x={x+1} y={Y+20} fontFamily={FONT_SANS} fontSize={.38} fill={C.ink}>Xe máy · 1 ký hiệu = 1 xe</text>
  <Chevrons x0={x} y0={Y+21.1} x1={x+.8} y1={Y+21.1} size={.23} step={.4}/>
  <text x={x+1} y={Y+21.25} fontFamily={FONT_SANS} fontSize={.38} fill={C.ink}>Hướng lưu thông một chiều</text>
  <rect x={x} y={Y+22} width={.7} height={.45} fill="#e4efdf"/>
  <text x={x+1} y={Y+22.35} fontFamily={FONT_SANS} fontSize={.38} fill={C.ink}>Lối đi · rộng đều 1,50 m</text>
  <text x={x} y={Y+23.6} fontFamily={FONT_SANS} fontSize={.39} fill={C.ink}>Mái che: nét đứt, lớp phủ trong suốt.</text>
  <text x={x} y={Y+24.5} fontFamily={FONT_SANS} fontSize={.39} fill={C.ink}>Cổng chung: 2 làn × 1,50 m.</text>
  <text x={x} y={Y+25.4} fontFamily={FONT_SANS} fontSize={.39} fill={C.ink}>Cửa mái che riêng, nằm lệch trái.</text>
  {rule(Y+26.25)}
  <Note x={x} y={Y+27.05} text="CẤU TRÚC BỐ TRÍ" size={.3}/>
  {['C1: 2 hàng × 53 = 106 xe','C2: 2 hàng × 63 = 126 xe','C3–C5: mỗi cụm 2 × 70 = 140 xe','Mái che: 4 hàng × 80 = 320 xe'].map((t,i)=><text key={t} x={x} y={Y+28+i*.9} fontFamily={FONT_SANS} fontSize={.39} fill={C.ink}>{t}</text>)}
  {rule(Y+32)}
  <Note x={x} y={Y+32.85} text="PHẠM VI BẢN VẼ" size={.3}/>
  {['Bản phác thảo bố cục, trình bày thẳng.','Dùng chung nét vẽ và ký hiệu với Bãi 1.','Lối đi biểu diễn đồng đều 1,50 m.','Kích thước tổng thể ghi tham chiếu PDF.','Chưa xác nhận sức chứa tại hiện trường.','Hàng viền đỗ sát tường mái che.'].map((t,i)=><text key={t} x={x} y={Y+33.8+i*.86} fontFamily={FONT_SANS} fontSize={.37} fill={C.inkSoft}>{t}</text>)}
  {rule(Y+39.4)}
  <Note x={x} y={Y+40.2} text="ĐIỀU CHỈNH XE VIỀN CÙNG KÍCH THƯỚC" size={.29} bold tone={C.red}/>
  <text x={x} y={Y+41.15} fontFamily={FONT_SANS} fontSize={.38} fill={C.ink}>{`${LOT2_MID_TOTAL} khu giữa + ${LOT2_BORDER_TOTAL} viền + 320 mái che.`}</text>
  <text x={x} y={Y+42.05} fontFamily={FONT_SANS} fontSize={.38} fill={C.ink}>{`Chuyển ${LOT2_RELOCATED} xe từ viền vào C1 và C2.`}</text>
  <text x={x} y={Y+43} fontFamily={FONT_SANS} fontSize={.38} fill={C.ink}>Bản vẽ riêng Bãi 2 · 1.200 xe.</text>
  <text x={x} y={Y+44.2} fontFamily={FONT_SANS} fontSize={.38} fontWeight={700} fill={C.red}>Chưa phải bản CAD đã thẩm định.</text>
  <Note x={x} y={Y+45.1} text="KIỂM TRA NỘI BỘ · BÃI 2" size={.28}/>
 </g>
}

export function Lot2Sheet({model,view,p}:{model:B2Model;view:SheetView;p:string}){
 const rowIds=(id:string)=>model.rows.find(r=>r.id===id)!.bikeIds
 const row=(id:string,x:number,y:number,width:number,angle=0)=>{
  const ids=rowIds(id)
  return <g key={id}>
   <rect x={x} y={y} width={width} height={ROW} fill={C.strip} stroke={C.stripLine} strokeWidth={.025}/>
   {ids.map((bikeId,i)=><use key={bikeId} data-bike-id={bikeId} href={`#${p}bike`} transform={`translate(${x+(i+.5)*width/ids.length} ${y+ROW/2}) rotate(${angle})`} color={C.ink}/>)}
  </g>
 }
 const vertical=(id:string,x:number,y:number,len:number,angle:number)=>{
  const ids=rowIds(id)
  return <g key={id}><rect x={x} y={y} width={ROW} height={len} fill={C.strip} stroke={C.stripLine} strokeWidth={.025}/>
   {ids.map((id,i)=><use key={id} data-bike-id={id} href={`#${p}bike`} transform={`translate(${x+ROW/2} ${y+(i+.5)*len/ids.length}) rotate(${angle})`} color={C.ink}/>)}
  </g>
 }
 const bA=LOT2_LAYOUT.bevelA,bB=LOT2_LAYOUT.bevelB,dx=bB.x-bA.x,dy=bB.y-bA.y,bLen=Math.hypot(dx,dy),normal={x:-dy/bLen,y:dx/bLen},bIds=rowIds('B2-BV')
 const bevelBand=[{x:bA.x-normal.x*ROW/2,y:bA.y-normal.y*ROW/2},{x:bB.x-normal.x*ROW/2,y:bB.y-normal.y*ROW/2},{x:bB.x+normal.x*ROW/2,y:bB.y+normal.y*ROW/2},{x:bA.x+normal.x*ROW/2,y:bA.y+normal.y*ROW/2}]
 return <>
  <SheetDefs p={p}/>
  <rect width={LOT2_SHEET.SW} height={LOT2_SHEET.SH} fill={C.sheet}/>
  <rect x={.3} y={.3} width={LOT2_SHEET.SW-.6} height={LOT2_SHEET.SH-.6} fill="none" stroke={C.ink} strokeOpacity={.3} strokeWidth={.05}/>
  <rect x={.55} y={Y} width={2.8} height={H} fill={C.context} stroke={C.line} strokeWidth={.045}/>
  <rect x={.55} y={Y} width={2.8} height={H} fill={`url(#${p}ctx)`}/>
  <text x={1.95} y={Y+H/2} transform={`rotate(-90 1.95 ${Y+H/2})`} textAnchor="middle" fontFamily={FONT_SANS} fontSize={.64} fontWeight={700} letterSpacing={.13} fill={C.inkSoft}>GIÁP BÃI 1 · 1.524 m²</text>
  <rect x={X+W+1.1} y={Y} width={1.1} height={H} fill={C.context} stroke={C.line} strokeWidth={.035}/>
  <rect x={X+W+1.1} y={Y} width={1.1} height={H} fill={`url(#${p}ctx)`}/>
  <text x={X+W+1.65} y={Y+H*.63} transform={`rotate(90 ${X+W+1.65} ${Y+H*.63})`} textAnchor="middle" fontFamily={FONT_MONO} fontSize={.36} fill={C.inkSoft}>ĐƯỜNG 30/4</text>
  <g data-lot2-redraw="true" transform={`translate(${X} ${Y})`}>
   <path d={`M 0 0 H 36.9 L ${W} 11 V ${H} H 0 Z`} fill={C.ground} stroke={C.ink} strokeWidth={.1} strokeLinejoin="round"/>
   {/* Shared 1.50 m aisle network. Single stroke width avoids varying bands. */}
   <g data-aisle-width="1.5" stroke="#e3efdf" strokeWidth={AISLE} fill="none" strokeLinejoin="round">
    <path d={`M 2.8 ${bottom+.75} V 2.85 H 34.8 Q 35.1 2.85 35.6 3.5 L 40.8 10.4 Q 41.75 11.6 41.75 12.7 V ${gateInY} H ${W}`}/>
    <path d={`M 2.8 ${gateOutY} H ${W}`}/>
    {midTops.slice(1).map((y,i)=><path data-cross-aisle={i+1} key={y} d={`M ${i===2?-.6:2.8} ${y-.75} H ${crossRight(y-.75)}`}/>)}
    <path d={`M 9.75 ${exitY+.75} V ${roofEnd+.75}`}/>
    {[...roofTops.slice(1).map(y=>y-.75),roofEnd+.75].map(y=><path key={y} d={`M .25 ${y} H 44.25`}/>)}
   </g>
   {row('B2-TR',2.55,.25,33.6,0)}
   {vertical('B2-LT1',.2,3.6,14.1,270)}
   {vertical('B2-LT2',.2,19.2,8.9,270)}
   {vertical('B2-PR',42.5,11.2,gateTop-11.2,90)}
   <polygon points={points(bevelBand)} fill={C.strip} stroke={C.stripLine} strokeWidth={.025}/>
   {bIds.map((id,i)=>{const t=(i+.5)/bIds.length;return <use key={id} data-bike-id={id} href={`#${p}bike`} transform={`translate(${bA.x+dx*t} ${bA.y+dy*t}) rotate(${svgNumber(Math.atan2(dy,dx)*180/Math.PI)})`} color={C.ink}/>})}
   {MID_COUNTS.map((n,i)=><g key={i} data-mid-cluster={i+1}>
    {row(`B2-C${i+1}A`,3.55,midTops[i],n*.535,180)}
    {row(`B2-C${i+1}B`,3.55,midTops[i]+ROW,n*.535,0)}
    <Note x={3.75} y={midTops[i]+PAIR+.95} text={`C${i+1} · ${n*2} XE`} size={.35} bold tone={C.ink}/>
   </g>)}
   {row('B2-MCL',.25,borderY,8.56,180)}
   {row('B2-MCR',10.5,borderY,33.75,180)}
   {roofTops.map((y,k)=>{
    const ids=rowIds(`B2-MC${k+1}`)
    return <g key={k}>
     {[[.25,8.56,ids.slice(0,16)],[10.5,33.75,ids.slice(16)]].map(([x,w,list],j)=><g key={j}>
      <rect x={x as number} y={y} width={w as number} height={ROW} fill={C.strip} stroke={C.stripLine} strokeWidth={.025}/>
      {(list as string[]).map((id,i)=><use key={id} data-bike-id={id} href={`#${p}bike`} transform={`translate(${(x as number)+(i+.5)*(w as number)/(list as string[]).length} ${y+ROW/2}) rotate(${k%2?180:0})`} color={C.ink}/>)}
     </g>)}
    </g>
   })}
   {view.canopy&&<g><rect x={.1} y={roofY-.05} width={W-.2} height={roofEnd-roofY+.1} fill={C.paper} fillOpacity={.12}/><rect x={.1} y={roofY-.05} width={W-.2} height={roofEnd-roofY+.1} fill={`url(#${p}canopy)`} stroke={C.inkSoft} strokeWidth={.055} strokeDasharray=".5 .3"/></g>}
   <g data-canopy-wall="true" data-door-width="1.5" stroke={C.inkSoft} strokeWidth={.12}>
    <line x1={0} y1={roofY} x2={9} y2={roofY}/>
    <line x1={10.5} y1={roofY} x2={W} y2={roofY}/>
   </g>
   <rect x={.1} y={landscapeY} width={W-.2} height={.9} fill={C.dark}/><rect x={.1} y={landscapeY} width={W-.2} height={.9} fill={`url(#${p}shrub)`}/>
   <Chevrons x0={33} y0={2.85} x1={6} y1={2.85} step={4}/>
   <Chevrons x0={2.8} y0={4.1} x1={2.8} y1={27.3} step={4}/>
   <Chevrons x0={41.75} y0={26.5} x1={41.75} y1={11.7} step={3.5}/>
   <Chevrons x0={5} y0={exitY+.75} x1={34.8} y1={exitY+.75} step={4}/>
   {midTops.slice(1).map(y=>{const end=crossRight(y-.75);return <g key={y}><Arrow x0={end-1.65} y0={y-.75} x1={end-1} y1={y-.75} width={.075} head={.32}/><Arrow x0={end-1.95} y0={y-.75} x1={end-2.6} y1={y-.75} width={.075} head={.32}/></g>})}
   <CurveArrow d={`M ${W+.8} ${gateInY} H 43.1 Q 41.75 ${gateInY} 41.75 ${gateInY-1.35} V ${gateInY-2}`} tip={{x:41.75,y:gateInY-2}} dir={{x:0,y:-1}} color={C.green} width={.12} head={.52}/>
   <CurveArrow d={`M 35.5 ${exitY+.75} H ${W+.8}`} tip={{x:W+.8,y:exitY+.75}} dir={{x:1,y:0}} color={C.red} width={.12} head={.52}/>
   <CurveArrow d={`M 7.7 ${exitY+.75} H 8.4 Q 9.75 ${exitY+.75} 9.75 ${exitY+2.1} V ${roofY+.4}`} tip={{x:9.75,y:roofY+.4}} dir={{x:0,y:1}} color={C.green} width={.1} head={.44}/>
   <line x1={W} y1={gateTop} x2={W} y2={borderY} stroke={C.ground} strokeWidth={.22}/>
   <circle cx={W} cy={gateTop} r={.095} fill={C.ink}/><circle cx={W} cy={borderY} r={.095} fill={C.ink}/>
   <line x1={0} y1={17.7} x2={0} y2={19.2} stroke={C.ground} strokeWidth={.22}/>
   <Arrow x0={1.5} y0={18.45} x1={-.6} y1={18.45} width={.1} head={.4}/>
   <Arrow x0={-.4} y0={18.45} x1={.9} y1={18.45} width={.1} head={.4}/>
   <Tag x={2.7} y={2.35} text="VIỀN TRÊN · 1 HÀNG · 60 XE" size={.35}/>
   <Tag x={.35} y={12.2} text={`VIỀN TRÁI · ${LOT2_BORDER_COUNTS.LT1+LOT2_BORDER_COUNTS.LT2} XE`} size={.33} rotate={-90}/>
   <Tag x={42.65} y={23.4} text={`VIỀN PHẢI · ${LOT2_BORDER_COUNTS.PR} XE`} size={.33} rotate={-90}/>
   <Tag x={37.9} y={5.2} text={`${LOT2_BORDER_COUNTS.BV} XE`} size={.31} rotate={48}/>
   <Tag x={9.6} y={18.02} text="LỐI GIỮA / QUA BÃI 1 · 1,5 m" size={.35}/>
   <Tag x={26} y={18.02} text={`KHU GIỮA · ${LOT2_MID_TOTAL} XE`} size={.35} tone={C.greenInk}/>
   <Tag x={17} y={borderY+.65} text="VIỀN GIÁP MÁI CHE · 80 XE" size={.35}/>
   <Tag x={16.6} y={roofTops[2]-.95} text="MÁI CHE · 4 HÀNG · 320 XE" size={.38}/>
   <Note x={9.95} y={roofY-.35} text="RA / VÀO MÁI CHE" size={.29} tone={C.greenInk}/>
   <Note x={W+.25} y={gateInY-.3} text="VÀO · 1,5 m" size={.28} tone={C.greenInk}/>
   <Note x={W+.25} y={exitY+.45} text="RA · 1,5 m" size={.28} tone={C.red}/>
   {view.dims&&<>
    <DimH x0={0} x1={W} y={-1.65} label="44,751 m · kích thước PDF tham chiếu"/>
    <DimH x0={.2} x1={2.05} y={-1} label="1 hàng"/>
    <DimH x0={2.05} x1={3.55} y={-1} label="1,50"/>
    <DimH x0={3.55} x1={41} y={-1} label="KHU GIỮA"/>
    <DimH x0={41} x1={42.5} y={-1} label="1,50"/>
    <Note x={0} y={H+.58} text="PHÁC THẢO BỐ CỤC · CHƯA XÁC NHẬN KÍCH THƯỚC VÀ SỨC CHỨA THỰC TẾ" size={.27}/>
   </>}
  </g>
  <SidePanel model={model}/>
 </>
}
