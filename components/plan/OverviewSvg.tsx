'use client'

import type { CSSProperties, Ref } from 'react'
import type { CheckReport } from '@/lib/plan/checks'
import { fmt, fmtInt } from '@/lib/plan/checks'
import type { B2Model, B2Zone } from '@/lib/plan/bai2'
import type { Pt, PlanModel } from '@/lib/plan/types'
import { SheetDefs, type SheetView } from './SheetSvg'
import { PdfB1Layer } from './PdfB1Layer'
import { Lot2Sheet, LOT2_SHEET } from './Lot2Sheet'
import { PDF_B1, PDF_B2_BOTTOM, PDF_SHARED, pdfB2Gate } from '@/lib/plan/pdf-layout'
import { PALETTE as C, FONT_MONO, FONT_SANS, monoWidth } from './theme'

/** Màu nhận diện Bãi 2 (theo nét viền xanh trên ảnh phác thảo). */
const B2_BLUE = '#2b5f9e'

// Tọa độ bố cục cho phác thảo riêng; hướng trình bày theo ảnh tham chiếu.
// Chỉ dùng để trình bày, không thay thế đường bao đo trong bản tổng thể.
function standaloneModel(model: B2Model): B2Model {
  const poly: Pt[] = [
    {x:0,y:2.04},{x:5.4,y:0},{x:36,y:0},{x:39,y:1.1},
    {x:41.5,y:3},{x:42.6,y:4.5},{x:43.7,y:7},
    {x:44.4,y:10},{x:44.751,y:14.745},
    {x:44.751,y:46.148},{x:0,y:46.148},{x:0,y:40.294},
  ]
  // Chuyển hàng viền sang cạnh tương ứng, giữ kích thước từng ký hiệu.
  const map = (p: Pt): Pt => {
    let best = {i:0,t:0,d:Infinity,signed:0}
    model.poly.forEach((a,i)=>{
      const b=model.poly[(i+1)%model.poly.length],dx=b.x-a.x,dy=b.y-a.y
      const len=Math.hypot(dx,dy), t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(len*len)))
      const x=a.x+t*dx,y=a.y+t*dy,d=Math.hypot(p.x-x,p.y-y)
      if(d<best.d)best={i,t,d,signed:((p.x-x)*(-dy)+(p.y-y)*dx)/len}
    })
    const a=poly[best.i],b=poly[(best.i+1)%poly.length],dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)
    return {x:a.x+best.t*dx-dy/len*best.signed,y:a.y+best.t*dy+dx/len*best.signed}
  }
  const along=(path:Pt[],fraction:number):{p:Pt;angle:number}=>{
    const lengths=path.slice(1).map((p,i)=>Math.hypot(p.x-path[i].x,p.y-path[i].y))
    let left=fraction*lengths.reduce((s,n)=>s+n,0)
    let i=0
    while(i<lengths.length-1&&left>lengths[i])left-=lengths[i++]
    const a=path[i],b=path[i+1],len=lengths[i],t=left/len
    return {p:{x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t},angle:Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI}
  }
  const bikes=model.bikes.map(b=>{
    const row=model.rows.find(r=>r.id===b.rowId)!,f=(b.index+.5)/row.count
    if(b.zone==='mid'){
      const cluster=Number(b.group.slice(1))-1,lower=b.rowId.endsWith('B')
      return {...b,x:5.8+(b.index+.5)*.5,y:3.6+cluster*6.3+(lower?3.6:1.2)}
    }
    if(b.zone==='canopy')return {...b,x:b.index<16?.65+(b.index+.5)*.5:10.55+(b.index-16+.5)*.5}
    if(b.rowId==='B2-MCL')return {...b,x:.65+(b.index+.5)*.5}
    if(b.rowId==='B2-MCR')return {...b,x:10.55+(b.index+.5)*.5}
    if(b.rowId==='B2-TR')return {...b,x:5.6+f*29.8,y:1.175,angle:0}
    if(b.rowId==='B2-LT1')return {...b,x:1,y:2.9+f*15.4,angle:270}
    if(b.rowId==='B2-LT2')return {...b,x:1,y:22.5+f*10.7,angle:270}
    if(b.rowId==='B2-PR')return {...b,x:43.75,y:15.2+f*17.7,angle:90}
    if(b.rowId==='B2-BV'){
      const at=along(poly.slice(2,9),f),t=at.angle*Math.PI/180
      return {...b,x:at.p.x-Math.sin(t)*.95,y:at.p.y+Math.cos(t)*.95,angle:at.angle}
    }
    return {...b,...map(b)}
  })
  const box=(x:number,y:number,w:number,h:number):Pt[]=>[{x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h}]
  const rows=model.rows.map(r=>{
    const bs=bikes.filter(b=>b.rowId===r.id)
    if(r.zone==='mid'){
      const x=Math.min(...bs.map(b=>b.x))-.25
      return {...r,strip:box(x,bs[0].y-1.2,r.count*.5,2.4),stripParts:undefined}
    }
    if(r.zone==='canopy'||['B2-MCL','B2-MCR'].includes(r.id)){
      const pieces=r.zone==='canopy'?[bs.slice(0,16),bs.slice(16)]:[bs]
      const parts=pieces.map(bs=>box(Math.min(...bs.map(b=>b.x))-.25,bs[0].y-.75,Math.max(...bs.map(b=>b.x))-Math.min(...bs.map(b=>b.x))+.5,1.5))
      return {...r,strip:parts[0],stripParts:parts}
    }
    if(r.id==='B2-TR')return {...r,strip:box(5.6,.25,29.8,1.85)}
    if(r.id==='B2-LT1')return {...r,strip:box(.25,2.9,1.5,15.4)}
    if(r.id==='B2-LT2')return {...r,strip:box(.25,22.5,1.5,10.7)}
    if(r.id==='B2-PR')return {...r,strip:box(43,15.2,1.5,17.7)}
    if(r.id==='B2-BV'){
      const at=Array.from({length:36},(_,i)=>along(poly.slice(2,9),i/35))
      const side=(d:number)=>at.map(a=>({x:a.p.x-Math.sin(a.angle*Math.PI/180)*d,y:a.p.y+Math.cos(a.angle*Math.PI/180)*d}))
      return {...r,strip:[...side(.2),...side(1.7).reverse()]}
    }
    return {...r,strip:r.strip.map(map),stripParts:undefined}
  })
  return {...model,poly,bikes,rows,
    aisles:[
      {id:'topLane',label:'Lối bao trên · 1,5 m',kind:'ring',poly:box(3.75,2.1,31.25,1.5)},
      {id:'leftLane',label:'Lối bao trái · 1,5 m',kind:'ring',poly:box(3.75,2.1,1.5,33)},
      {id:'rightLane',label:'Lối bao phải · 1,5 m',kind:'ring',poly:box(40.8,13,1.5,22.1)},
      {id:'bottomLane',label:'Lối dưới · 1,5 m',kind:'ring',poly:box(3.75,33.6,41,1.5)},
      ...[8.4,14.7,21,27.3].map((y,i)=>({id:i===2?'central':`gap${i+1}`,label:'Lối ngang · 1,5 m',kind:(i===2?'central':'cross') as 'central'|'cross',poly:box(i===2?0:3.75,y,i===2?42.3:38.55,1.5)})),
      {id:'entrance',label:'Ra/vào mái che · 1,5 m',kind:'entrance',poly:box(9.05,33.6,1.5,12.35)},
      {id:'canopy-inner',label:'Lối trong mái · 1,5 m',kind:'cross',poly:box(.65,40.65,43.6,1.5)},
    ],
  }

}

export type OverviewScope = 'all' | 'b2'

export interface OverviewGeometry {
  SW: number
  SH: number
  b1x: number
  b1y: number
  b2x: number
  b2y: number
  table: { x: number; y: number; w: number }
  headerH: number
}

export function overviewGeometry(b2: B2Model, b1H: number, scope: OverviewScope): OverviewGeometry {
  const tableW = 29
  if (scope === 'b2') {
    // Use the new Lot 2 drawing sheet geometry for screen and exports.
    return {
      SW: LOT2_SHEET.SW, SH: LOT2_SHEET.SH, b1x: 0, b1y: 0, b2x: 0, b2y: 0,
      table: { x: 0, y: 0, w: tableW }, headerH: 0,
    }
  }

  const b1x = 8.0
  const b1y = 12.4
  const b2x = b1x + b2.offset.x
  const b2y = b1y + b2.offset.y
  const right = b2x + Math.max(...b2.poly.map(p=>p.x))
  const tableX = right + 4.2
  return {
    SW: tableX + tableW + 3.4,
    SH: Math.max(b1y + Math.max(...PDF_B1.map(p=>p.y)) + 7, b2y + PDF_B2_BOTTOM + 7.2, 85),
    b1x,
    b1y,
    b2x,
    b2y,
    table: { x: tableX, y: 11.6, w: tableW },
    headerH: 8.6,
  }
}

/* ------------------------------------------------------------------ helpers */

function polyPath(pts: Pt[], close = true): string {
  return pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(3)} ${p.y.toFixed(3)}`).join(' ') + (close ? ' Z' : '')
}

function Chevrons({ x0, y0, x1, y1, step = 5.0, size = 0.42, color = C.green }: { x0: number; y0: number; x1: number; y1: number; step?: number; size?: number; color?: string }) {
  const dx = x1 - x0
  const dy = y1 - y0
  const len = Math.hypot(dx, dy)
  if (len < 0.6) return null
  const ux = dx / len
  const uy = dy / len
  const nx = -uy
  const ny = ux
  const n = Math.max(1, Math.floor(len / step))
  const parts: string[] = []
  for (let i = 0; i < n; i++) {
    const t = ((i + 0.5) / n) * len
    const px = x0 + ux * t
    const py = y0 + uy * t
    const b = size
    parts.push(
      `M ${(px - ux * b * 0.95 + nx * b * 0.72).toFixed(3)} ${(py - uy * b * 0.95 + ny * b * 0.72).toFixed(3)} ` +
        `L ${px.toFixed(3)} ${py.toFixed(3)} ` +
        `L ${(px - ux * b * 0.95 - nx * b * 0.72).toFixed(3)} ${(py - uy * b * 0.95 - ny * b * 0.72).toFixed(3)}`,
    )
  }
  return <path d={parts.join(' ')} fill="none" stroke={color} strokeWidth={0.09} strokeLinecap="round" strokeLinejoin="round" />
}


function Arrow({ x0, y0, x1, y1, color = C.green, width = 0.14, head = 0.62 }: { x0: number; y0: number; x1: number; y1: number; color?: string; width?: number; head?: number }) {
  const dx = x1 - x0
  const dy = y1 - y0
  const len = Math.hypot(dx, dy)
  if (len < 1e-6) return null
  const ux = dx / len
  const uy = dy / len
  const nx = -uy
  const ny = ux
  const bx = x1 - ux * head
  const by = y1 - uy * head
  return (
    <g stroke={color} fill="none" strokeLinecap="round">
      <line x1={x0} y1={y0} x2={bx} y2={by} strokeWidth={width} />
      <path d={`M ${x1} ${y1} L ${(bx + nx * head * 0.55).toFixed(3)} ${(by + ny * head * 0.55).toFixed(3)} L ${(bx - nx * head * 0.55).toFixed(3)} ${(by - ny * head * 0.55).toFixed(3)} Z`} fill={color} stroke="none" />
    </g>
  )
}

function CurveArrow({ d, tip, dir, color, width = 0.14, head = 0.64 }: { d: string; tip: Pt; dir: Pt; color: string; width?: number; head?: number }) {
  const len = Math.hypot(dir.x, dir.y) || 1
  const ux = dir.x / len
  const uy = dir.y / len
  const hw = head * 0.55
  const bx = tip.x - ux * head
  const by = tip.y - uy * head
  const nx = -uy
  const ny = ux
  return (
    <g>
      <path d={d} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />
      <path d={`M ${tip.x.toFixed(3)} ${tip.y.toFixed(3)} L ${(bx + nx * hw).toFixed(3)} ${(by + ny * hw).toFixed(3)} L ${(bx - nx * hw).toFixed(3)} ${(by - ny * hw).toFixed(3)} Z`} fill={color} />
    </g>
  )
}

function Tag({ x, y, text, size = 0.5, tone = C.ink, fill = C.paper, stroke = true, bold = true, opacity = 0.95 }: { x: number; y: number; text: string; size?: number; tone?: string; fill?: string; stroke?: boolean; bold?: boolean; opacity?: number }) {
  const w = monoWidth(text, size) + 0.36
  const h = size + 0.34
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={0.07} fill={fill} fillOpacity={opacity} stroke={stroke ? tone : 'none'} strokeOpacity={0.4} strokeWidth={0.035} />
      <text x={x + 0.18} y={y + h - 0.15} fontSize={size} fontFamily={FONT_MONO} fill={tone} fontWeight={bold ? 600 : 500} letterSpacing={0.01}>
        {text}
      </text>
    </g>
  )
}

function DimH({ x0, x1, y, label, color = C.inkSoft }: { x0: number; x1: number; y: number; label: string; color?: string }) {
  const t = 0.16
  return (
    <g stroke={color} fill="none" strokeWidth={0.04}>
      <line x1={x0} y1={y - 0.32} x2={x0} y2={y + 0.32} strokeOpacity={0.45} />
      <line x1={x1} y1={y - 0.32} x2={x1} y2={y + 0.32} strokeOpacity={0.45} />
      <line x1={x0} y1={y} x2={x1} y2={y} />
      <line x1={x0 - t * 0.7} y1={y + t * 0.7} x2={x0 + t * 0.7} y2={y - t * 0.7} />
      <line x1={x1 - t * 0.7} y1={y + t * 0.7} x2={x1 + t * 0.7} y2={y - t * 0.7} />
      <text x={(x0 + x1) / 2} y={y - 0.18} textAnchor="middle" fontSize={0.5} fontFamily={FONT_MONO} fill={color} stroke="none" fontWeight={600}>
        {label}
      </text>
    </g>
  )
}

function DimV({ y0, y1, x, label, color = C.inkSoft }: { y0: number; y1: number; x: number; label: string; color?: string }) {
  const t = 0.16
  return (
    <g stroke={color} fill="none" strokeWidth={0.04}>
      <line x1={x - 0.32} y1={y0} x2={x + 0.32} y2={y0} strokeOpacity={0.45} />
      <line x1={x - 0.32} y1={y1} x2={x + 0.32} y2={y1} strokeOpacity={0.45} />
      <line x1={x} y1={y0} x2={x} y2={y1} />
      <line x1={x - t * 0.7} y1={y0 + t * 0.7} x2={x + t * 0.7} y2={y0 - t * 0.7} />
      <line x1={x - t * 0.7} y1={y1 + t * 0.7} x2={x + t * 0.7} y2={y1 - t * 0.7} />
      <text x={x - 0.2} y={(y0 + y1) / 2} textAnchor="middle" fontSize={0.5} fontFamily={FONT_MONO} fill={color} stroke="none" fontWeight={600} transform={`rotate(-90 ${x - 0.2} ${(y0 + y1) / 2})`}>
        {label}
      </text>
    </g>
  )
}

function DimAligned({ a, b, off, label, color = C.inkSoft }: { a: Pt; b: Pt; off: number; label: string; color?: string }) {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len = Math.hypot(dx, dy)
  if (len < 1e-6) return null
  const ux = dx / len
  const uy = dy / len
  const nx = uy
  const ny = -ux
  const p0 = { x: a.x + nx * off, y: a.y + ny * off }
  const p1 = { x: b.x + nx * off, y: b.y + ny * off }
  const t = 0.15
  const r3 = (v: number) => Number(v.toFixed(3))
  const ang = r3((Math.atan2(dy, dx) * 180) / Math.PI)
  const mx = r3((p0.x + p1.x) / 2)
  const my = r3((p0.y + p1.y) / 2)
  const pa = { x: r3(p0.x), y: r3(p0.y) }
  const pb = { x: r3(p1.x), y: r3(p1.y) }
  return (
    <g stroke={color} fill="none" strokeWidth={0.04}>
      <line x1={a.x} y1={a.y} x2={pa.x} y2={pa.y} strokeOpacity={0.35} />
      <line x1={b.x} y1={b.y} x2={pb.x} y2={pb.y} strokeOpacity={0.35} />
      <line x1={pa.x} y1={pa.y} x2={pb.x} y2={pb.y} />
      <line x1={r3(pa.x - nx * t - ux * t * 0.6)} y1={r3(pa.y - ny * t - uy * t * 0.6)} x2={r3(pa.x + nx * t + ux * t * 0.6)} y2={r3(pa.y + ny * t + uy * t * 0.6)} />
      <line x1={r3(pb.x - nx * t - ux * t * 0.6)} y1={r3(pb.y - ny * t - uy * t * 0.6)} x2={r3(pb.x + nx * t + ux * t * 0.6)} y2={r3(pb.y + ny * t + uy * t * 0.6)} />
      <text x={mx} y={my} textAnchor="middle" dominantBaseline="central" fontSize={0.46} fontFamily={FONT_MONO} fill={color} stroke="none" fontWeight={600} transform={`rotate(${ang} ${mx} ${my}) translate(0 -0.36)`}>
        {label}
      </text>
    </g>
  )
}

/* ------------------------------------------------------------- Bãi 2 layer */

function B2Layer({ b2, view, p, standalone = false }: { b2: B2Model; view: SheetView; p: string; standalone?: boolean }) {
  const outsideIds = new Set<string>()
  if (!standalone) for (const r of b2.rows) for (const id of r.outsideIds) outsideIds.add(id)
  const canopy = b2.canopy
  const overflowTop = canopy.y + canopy.h // mép dưới mái che
  const boundaryBottom = PDF_B2_BOTTOM
  const measuredGate=pdfB2Gate()
  const gate=standalone?{...measuredGate,a:{x:44.751,y:33.6},b:{x:44.751,y:36.6},inMouth:{x:44.751,y:34.35},outMouth:{x:44.751,y:35.85}}:measuredGate

  return (
    <g>
      {/* nền khu */}
      <path d={polyPath(b2.poly)} fill={C.ground} />

      {/* lối đi thật */}
      {standalone ? <g data-aisle-width="1.5" fill="none" stroke="#e2eee1" strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="butt">
        <path d="M 4.5 35.1 V 2.85 H 35 Q 41.55 2.85 41.55 13 V 34.35 H 44.751"/>
        <path d="M 3.75 34.35 H 41.55"/>
        {[9.15,15.45,21.75,28.05].map((y,i)=><path key={y} d={`M ${i===2?0:4.5} ${y} H 41.55`}/>)}
        <path d="M 9.8 34.35 V 45.95 M .65 41.4 H 44.25"/>
        <path d="M 41.55 35.85 H 44.751"/>
      </g> : <>
      {b2.aisles.map((a) => (
        <polygon key={a.id} points={a.poly.map((q) => `${q.x.toFixed(2)},${q.y.toFixed(2)}`).join(' ')} fill={C.greenWash} fillOpacity={a.kind === 'entrance' ? 0.2 : 0.08} stroke={a.kind === 'entrance' ? C.green : 'none'} strokeWidth={a.kind === 'entrance' ? 0.06 : 0} strokeDasharray={a.kind === 'entrance' ? '0.3 0.18' : undefined} />
      ))}
      </>}


      {/* dải đỗ thực dùng */}
      {b2.rows.map((r) => {
        const bad = !standalone && r.outside > 0
        return (
          <g key={`strip-${r.id}`}>
            {(r.stripParts??[r.strip]).map((part,i)=><polygon key={i} points={part.map(q=>`${q.x.toFixed(2)},${q.y.toFixed(2)}`).join(' ')} fill={bad?'#f7e3de':C.strip} stroke={bad?C.red:C.stripLine} strokeWidth={.03}/>)}
          </g>
        )
      })}

      {/* xe — mỗi đối tượng dữ liệu là một ký hiệu, dùng chung với 3D sau này */}
      {b2.bikes.map((b) => (
        <use key={b.id} data-bike-id={b.id} href={`#${p}bike`} transform={`translate(${b.x.toFixed(3)} ${b.y.toFixed(3)}) rotate(${b.angle.toFixed(2)})${standalone ? ' scale(.7)' : ''}`} color={outsideIds.has(b.id) ? C.red : C.ink} />
      ))}

      {/* mã xe */}
      {view.ids &&
        b2.bikes.map((b) => (
          <text key={`id-${b.id}`} x={b.x} y={b.y} textAnchor="middle" dominantBaseline="central" fontSize={0.2} fontFamily={FONT_MONO} fontWeight={600} fill={outsideIds.has(b.id) ? C.red : C.inkSoft} stroke={C.paper} strokeWidth={0.1} paintOrder="stroke">
            {b.code}
          </text>
        ))}

      {/* mái che: nét đứt + lớp phủ; phần vượt ranh tô gạch đỏ */}
      {view.canopy && (
        <g>
          <rect x={canopy.x} y={canopy.y} width={canopy.w} height={canopy.h} fill={C.paper} fillOpacity={0.16} />
          <rect x={canopy.x} y={canopy.y} width={canopy.w} height={canopy.h} fill={`url(#${p}canopy)`} />
          <rect x={canopy.x + 0.06} y={canopy.y + 0.06} width={canopy.w - 0.12} height={canopy.h - 0.12} fill="none" stroke={C.ink} strokeOpacity={0.6} strokeWidth={0.08} strokeDasharray="0.66 0.32" />
          {/* phần ngoài ranh */}
          <rect x={canopy.x} y={boundaryBottom} width={canopy.w} height={Math.max(0, overflowTop - boundaryBottom)} fill="#f7e3de" fillOpacity={0.55} />
          <rect x={canopy.x} y={boundaryBottom} width={canopy.w} height={Math.max(0, overflowTop - boundaryBottom)} fill={`url(#${p}overhatch)`} />
          <rect x={canopy.x} y={boundaryBottom} width={canopy.w} height={Math.max(0, overflowTop - boundaryBottom)} fill="none" stroke={C.red} strokeWidth={0.09} strokeDasharray="0.5 0.28" />
        </g>
      )}

      {/* ranh Bãi 2 (nét xanh dương theo ảnh) */}
      <path d={polyPath(b2.poly)} fill="none" stroke={B2_BLUE} strokeWidth={0.17} strokeLinejoin="round" />
      <line x1={gate.a.x} y1={gate.a.y} x2={gate.b.x} y2={gate.b.y} stroke={C.ground} strokeWidth={.28}/>
      <circle cx={gate.a.x} cy={gate.a.y} r={.12} fill={B2_BLUE}/><circle cx={gate.b.x} cy={gate.b.y} r={.12} fill={B2_BLUE}/>

      {/* ============ PHÂN LUỒNG ============ */}
      {/* Ký hiệu hướng đi cùng kiểu Bãi 1: dấu chevron rời, không kẻ trục dài. */}
      <Chevrons x0={35} y0={standalone ? 2.85 : 4.1} x1={8.2} y1={standalone ? 2.85 : 3.2}/>
      <Chevrons x0={standalone ? 4.5 : 7} y0={6} x1={standalone ? 4.5 : 7} y1={32.4}/>
      <Chevrons x0={standalone ? 41.55 : 41.8} y0={30} x1={standalone ? 41.55 : 41.8} y1={13.5}/>
      <Chevrons x0={3} y0={34.2} x1={8} y1={34.2}/>
      {/* nhánh rẽ vào mái che (lệch trái) */}
      <CurveArrow d="M 6.8 34.35 L 8.5 34.35 Q 9.8 34.35 9.8 35.65 L 9.8 40.9" tip={{ x: 9.8, y: 40.9 }} dir={{ x: -0.02, y: 1 }} color={C.green} width={0.15} head={0.62} />
      <CurveArrow d={`M ${gate.inMouth.x+2} ${gate.inMouth.y} L ${gate.inMouth.x} ${gate.inMouth.y} Q 41.8 ${gate.inMouth.y} 41.8 31.7 L 41.8 30.5`} tip={{x:41.8,y:30.5}} dir={{x:0,y:-1}} color={C.green} width={.12}/>
      <CurveArrow d={`M 37 34.35 L 39 34.35 Q 41.1 34.35 41.1 ${gate.outMouth.y} L ${gate.outMouth.x+2} ${gate.outMouth.y}`} tip={{x:gate.outMouth.x+2,y:gate.outMouth.y}} dir={{x:1,y:0}} color={C.red} width={.12}/>
      <Tag x={standalone ? 46.8 : 48.5} y={33.9} text="VÀO · 1,5 m" size={.43} tone={C.greenInk}/>
      <Tag x={standalone ? 46.8 : 48.5} y={35.5} text="RA · 1,5 m" size={.43} tone={C.red}/>
      {/* lối ngang giữa các cụm */}
      {b2.aisles
        .filter((a) => (a.kind === 'cross' || a.kind === 'central') && a.id !== 'canopy-inner')
        .map((a) => {
          const ys = a.poly.map((q) => q.y)
          const cy = (Math.min(...ys) + Math.max(...ys)) / 2
          const xmax = Math.max(...a.poly.map((q) => q.x))
          return (
            <g key={`flow-${a.id}`}>
              <Arrow x0={xmax - 0.5} y0={cy} x1={xmax - 0.05} y1={cy} color={C.green} width={0.07} head={0.3} />
              <Arrow x0={xmax - 1.2} y0={cy} x1={xmax - 1.65} y1={cy} color={C.green} width={0.07} head={0.3} />

            </g>
          )
        })}

      {/* ============ NHÃN ============ */}
      {/* nhãn cụm giữa: đặt trong lối ngang ngay dưới cụm (C4 ở lối giữa, C6 bên phải cùng lối) */}
      {b2.groups
        .filter((g) => g.zone === 'mid' && /^C\d+$/.test(g.id))
        .map((g) => {
          const rows = b2.rows.filter((r) => r.group === g.id)
          const total = rows.reduce((s, r) => s + r.count, 0)
          const lastRowY=Math.max(...b2.bikes.filter(b=>b.group===g.id).map(b=>b.y))
          const pos={x:standalone?(g.id==='C5'?18:6):9.6,y:lastRowY+(standalone?1.95:1.48)}
          return (
            <text key={`lab-${g.id}`} x={pos.x} y={pos.y} dominantBaseline="central" fontSize={0.48} fontFamily={FONT_MONO} fontWeight={700} fill={C.ink}>
              {`${g.id} · ${total} xe`}
            </text>
          )
        })}

      {/* số xe từng hàng viền */}
      {b2.rows
        .filter((r) => r.zone === 'edge')
        .map((r) => {
          const mid = Math.floor(r.bikeIds.length / 2)
          const b = b2.bikes.find((x) => x.id === r.bikeIds[mid])
          if (!b) return null
          const label = `${r.count}`
          return (
            <g key={`cnt-${r.id}`}>
              <rect x={b.x - 0.85} y={b.y - 0.42} width={1.7} height={0.84} rx={0.16} fill={C.paper} fillOpacity={0.9} stroke={C.ink} strokeOpacity={0.25} strokeWidth={0.03} />
              <text x={b.x} y={b.y + 0.02} textAnchor="middle" dominantBaseline="central" fontSize={0.5} fontFamily={FONT_MONO} fontWeight={700} fill={C.ink}>
                {label}
              </text>
            </g>
          )
        })}

      {/* nhãn khu giữa + lối đi giữa */}
      <Tag x={standalone ? 10 : 16.4} y={standalone ? 21.75 : 21.45} text={standalone ? "LỐI GIỮA / QUA BÃI 1 · 1,5 m" : "LỐI ĐI GIỮA 1,5 m"} size={0.46} tone={C.ink} />
      <Tag x={24.8} y={standalone ? 21.75 : 21.45} text="KHU GIỮA · 600 XE" size={0.46} tone={C.greenInk} />

      {standalone && <>
        <Arrow x0={1.5} y0={21.75} x1={.1} y1={21.75} width={.09} head={.4}/>
        <Arrow x0={2} y0={21.75} x1={3.4} y1={21.75} width={.09} head={.4}/>
      </>}
      {/* mã hàng (bật/tắt) */}
      {view.ids &&
        b2.rows.map((r) => {
          const b = b2.bikes.find((x) => x.id === r.bikeIds[0])
          if (!b) return null
          return (
            <text key={`rowid-${r.id}`} x={b.x} y={b.y - 1.05} textAnchor="middle" fontSize={0.4} fontFamily={FONT_MONO} fontWeight={700} fill={B2_BLUE}>
              {r.id.replace('B2-', '')}
            </text>
          )
        })}

      {/* mái che: nhãn + cửa vào + vượt ranh */}
      <g transform="rotate(-90 10.1 38.1)">
        <text x={10.1} y={38.1} textAnchor="middle" fontSize={0.42} fontFamily={FONT_MONO} fontWeight={700} fill={C.greenInk}>
          RA / VÀO
        </text>
        <text x={10.55} y={38.1} textAnchor="middle" fontSize={0.42} fontFamily={FONT_MONO} fontWeight={700} fill={C.greenInk}>
          MÁI CHE 1,5 m
        </text>
      </g>
      <Tag x={1.5} y={canopy.y + canopy.h / 2} text={`MÁI CHE · 4 HÀNG · ${fmtInt(b2.stats.canopy)} XE`} size={0.5} tone={C.ink} />
      {!standalone && b2.stats.outsideBikes > 0 && <Tag x={Math.max(1.2, 22 - 8.4)} y={boundaryBottom + 1.9} text={`VƯỢT RANH ĐÁY ${fmt(canopy.overflowDepth, 2)} m · ${fmtInt(b2.stats.outsideBikes)} XE NGOÀI RANH (~${Math.round(canopy.overflowArea)} m²)`} size={0.56} tone={C.red} fill={C.paper} />}

      {/* lối ra */}
      <Tag x={37.2} y={35.15} text="CỔNG CHUNG · ĐƯỜNG 30/4" size={0.44} tone={C.red} />

      {/* ============ KÍCH THƯỚC ============ */}
      {view.dims && (
        <g>
          <DimAligned a={b2.poly[10]} b={b2.poly[9]} off={-2} label="44,751 m (PDF)" color={C.ink} />
          <DimAligned a={b2.poly[8]} b={b2.poly[9]} off={1.8} label="32,750 m (PDF)" color={C.ink} />
          <text x={0} y={PDF_B2_BOTTOM + 3.4} fontSize={0.46} fontFamily={FONT_MONO} fill={C.inkSoft} fontWeight={600}>
            {standalone ? 'PHÁC THẢO KHÔNG THEO TỶ LỆ · KÍCH THƯỚC GHI THAM CHIẾU PDF' : 'NHÃN PDF 1.700 m² · ĐƯỜNG BAO ĐO ĐƯỢC ' + fmt(b2.area, 0) + ' m²'}
          </text>
        </g>
      )}
    </g>
  )
}

/* ------------------------------------------------------------ count table */

function SketchCountTable({b2,x,y,w}:{b2:B2Model;x:number;y:number;w:number}) {
  const items:[string,number][]=[
    ['Cụm 1 · 2 hàng × 40',80],['Cụm 2 · 2 hàng × 50',100],
    ['Cụm 3 · 2 hàng × 70',140],['Cụm 4 · 2 hàng × 70',140],['Cụm 5 · 2 hàng × 70',140],
    ['Viền trên · 1 hàng',60],['Viền trái · 2 đoạn, 1 hàng',60],
    ['Viền chéo trên · 1 hàng',35],['Viền phải · 1 hàng',45],
    ['Viền giáp mái che · 1 hàng',80],['Trong mái che · 4 hàng × 80',320],
  ]
  return <g data-sketch-count={b2.bikes.length}>
    <text x={x} y={y+1} fontFamily={FONT_SANS} fontSize={1} fontWeight={800} fill={C.ink}>BÃI 2 · PHÁC THẢO 1.200 XE</text>
    <text x={x} y={y+2.3} fontFamily={FONT_MONO} fontSize={.55} fill={C.inkSoft}>5 CỤM GIỮA · VIỀN 1 HÀNG · MÁI CHE 4 HÀNG</text>
    {items.map(([label,count],i)=><g key={label}>
      <rect x={x} y={y+3.3+i*2} width={w} height={2} fill={i%2?'#eef1ec':C.paper}/>
      <text x={x+.5} y={y+4.55+i*2} fontSize={.7} fontFamily={FONT_SANS} fill={C.ink}>{label}</text>
      <text x={x+w-.5} y={y+4.55+i*2} textAnchor="end" fontSize={.8} fontWeight={700} fontFamily={FONT_MONO} fill={C.ink}>{count}</text>
    </g>)}
    <rect x={x} y={y+25.8} width={w} height={2.8} fill={C.ink}/>
    <text x={x+.5} y={y+27.6} fontSize={.9} fontWeight={800} fontFamily={FONT_SANS} fill={C.paper}>TỔNG CỘNG</text>
    <text x={x+w-.5} y={y+27.6} textAnchor="end" fontSize={1.2} fontWeight={800} fontFamily={FONT_MONO} fill={C.paper}>{fmtInt(b2.bikes.length)}</text>
    <text x={x} y={y+31} fontSize={.65} fontWeight={700} fontFamily={FONT_SANS} fill={C.greenInk}>HƯỚNG ĐI</text>
    <text x={x} y={y+32.5} fontSize={.6} fontFamily={FONT_SANS} fill={C.ink}>Vào cổng phải → lên phải → sang trái</text>
    <text x={x} y={y+33.8} fontSize={.6} fontFamily={FONT_SANS} fill={C.ink}>→ xuống trái → lối dưới → ra cổng chung.</text>
    <text x={x} y={y+36} fontSize={.6} fontFamily={FONT_SANS} fill={C.ink}>Mỗi làn cổng 1,50 m · Lối giữa 1,50 m.</text>
    <text x={x} y={y+37.3} fontSize={.6} fontFamily={FONT_SANS} fill={C.ink}>Cửa ra/vào mái che riêng, nằm lệch trái.</text>
    <text x={x} y={y+40} fontSize={.57} fontFamily={FONT_SANS} fill={C.inkSoft}>Sơ đồ bố cục, ký hiệu không theo tỷ lệ.</text>
    <text x={x} y={y+41.3} fontSize={.57} fontFamily={FONT_SANS} fill={C.inkSoft}>Chưa xác nhận đủ diện tích và lối lấy xe thực tế.</text>
  </g>
}

function TableRow({ x, y, w, id, label, count, cap, access, outside, strong = false, bg }: { x: number; y: number; w: number; id?: string; label: string; count?: number | string; cap?: number | string; access?: string; outside?: number; strong?: boolean; bg?: string }) {
  const rowH = 1.42
  const fs = 0.6
  return (
    <g>
      {bg && <rect x={x} y={y} width={w} height={rowH} fill={bg} />}
      <line x1={x} y1={y + rowH} x2={x + w} y2={y + rowH} stroke={C.line} strokeWidth={0.03} strokeOpacity={0.8} />
      {id !== undefined && (
        <text x={x + 0.3} y={y + rowH / 2} dominantBaseline="central" fontSize={fs} fontFamily={FONT_MONO} fontWeight={700} fill={C.ink}>
          {id}
        </text>
      )}
      <text x={x + 3.9} y={y + rowH / 2} dominantBaseline="central" fontSize={fs} fontFamily={FONT_SANS} fontWeight={strong ? 700 : 500} fill={strong ? C.ink : C.inkSoft}>
        {label.length > 46 ? label.slice(0, 45) + '…' : label}
      </text>
      {count !== undefined && (
        <text x={x + w - 7.9} y={y + rowH / 2} textAnchor="end" dominantBaseline="central" fontSize={fs} fontFamily={FONT_MONO} fontWeight={strong ? 700 : 600} fill={C.ink}>
          {count}
        </text>
      )}
      {cap !== undefined && (
        <text x={x + w - 5.7} y={y + rowH / 2} textAnchor="end" dominantBaseline="central" fontSize={0.52} fontFamily={FONT_MONO} fill={C.inkFaint}>
          {`/${cap}`}
        </text>
      )}
      {access !== undefined && (
        <text x={x + w - 3.2} y={y + rowH / 2} textAnchor="middle" dominantBaseline="central" fontSize={0.52} fontFamily={FONT_MONO} fontWeight={700} fill={access === 'ok' ? C.greenInk : C.red}>
          {access === 'ok' ? 'OK' : 'CHẶN'}
        </text>
      )}
      {outside !== undefined && (
        <text x={x + w - 0.3} y={y + rowH / 2} textAnchor="end" dominantBaseline="central" fontSize={0.52} fontFamily={FONT_MONO} fontWeight={outside > 0 ? 700 : 500} fill={outside > 0 ? C.red : C.inkFaint}>
          {outside > 0 ? String(outside) : '—'}
        </text>
      )}
    </g>
  )
}

function CountTable({ b2, b1Total, x, y, w }: { b2: B2Model; b1Total: number; x: number; y: number; w: number }) {
  const rowH = 1.42
  const secH = 1.72
  let cy = y
  const rowsList = (zone: B2Zone) => b2.table.filter((r) => r.zone === zone)
  const out = b2.issues.filter((i) => i.severity === 'error')

  const head = (
    <g>
      <text x={x} y={cy + 1.15} fontSize={0.92} fontFamily={FONT_SANS} fontWeight={800} fill={C.ink} letterSpacing={0.02}>
        BẢNG ĐẾM BÃI 2
      </text>
      <text x={x} y={cy + 2.15} fontSize={0.56} fontFamily={FONT_MONO} fill={C.inkSoft}>
        {`ĐẾM TỰ ĐỘNG TỪ ${fmtInt(b2.stats.total)} ĐỐI TƯỢNG XE · SỐ XE THEO PHÁC THẢO ĐÃ CHỐT`}
      </text>
      <line x1={x} y1={cy + 2.55} x2={x + w} y2={cy + 2.55} stroke={C.ink} strokeWidth={0.08} />
    </g>
  )
  cy += 2.75

  const header = (
    <g>
      <rect x={x} y={cy} width={w} height={1.45} fill={C.ink} />
      <text x={x + 0.3} y={cy + 0.74} dominantBaseline="central" fontSize={0.52} fontFamily={FONT_MONO} fontWeight={700} fill={C.paper} letterSpacing={0.04}>MÃ</text>
      <text x={x + 3.9} y={cy + 0.74} dominantBaseline="central" fontSize={0.52} fontFamily={FONT_MONO} fontWeight={700} fill={C.paper} letterSpacing={0.04}>HẠNG MỤC</text>
      <text x={x + w - 7.9} y={cy + 0.74} textAnchor="end" dominantBaseline="central" fontSize={0.52} fontFamily={FONT_MONO} fontWeight={700} fill={C.paper} letterSpacing={0.04}>ĐẾM</text>
      <text x={x + w - 5.7} y={cy + 0.74} textAnchor="end" dominantBaseline="central" fontSize={0.48} fontFamily={FONT_MONO} fontWeight={700} fill={C.paper} letterSpacing={0.04}>TỐI ĐA</text>
      <text x={x + w - 3.2} y={cy + 0.74} textAnchor="middle" dominantBaseline="central" fontSize={0.48} fontFamily={FONT_MONO} fontWeight={700} fill={C.paper} letterSpacing={0.04}>LẤY XE</text>
      <text x={x + w - 0.3} y={cy + 0.74} textAnchor="end" dominantBaseline="central" fontSize={0.48} fontFamily={FONT_MONO} fontWeight={700} fill={C.paper} letterSpacing={0.04}>NGOÀI</text>
    </g>
  )
  cy += 1.45

  const sections: { zone: B2Zone; title: string; note: string }[] = [
    { zone: 'mid', title: 'A · KHU GIỮA', note: '5 cụm · 80 + 100 + 140 + 140 + 140 xe · 3 cụm trên, 2 cụm dưới' },
    { zone: 'edge', title: 'B · HÀNG VIỀN', note: 'MỘT hàng tại mỗi dải: trên, góc vát, phải, 2 đoạn trái, dải trên mái (ngắt tại cửa)' },
    { zone: 'canopy', title: 'C · MÁI CHE', note: '4 hàng bên trong phạm vi mái che · hàng viền phía trên là hàng riêng' },
  ]

  const blocks: React.ReactNode[] = []
  for (const sec of sections) {
    const list = rowsList(sec.zone)
    const sub = list.reduce((a, r) => a + r.count, 0)
    const outN = list.reduce((a, r) => a + r.outside, 0)
    blocks.push(
      <g key={`sec-${sec.zone}`}>
        <rect x={x} y={cy} width={w} height={secH} fill="#eef1ec" />
        <text x={x + 0.3} y={cy + 0.62} fontSize={0.58} fontFamily={FONT_MONO} fontWeight={700} fill={C.ink} letterSpacing={0.04}>
          {sec.title}
        </text>
        <text x={x + 0.3} y={cy + 1.32} fontSize={0.5} fontFamily={FONT_SANS} fill={C.inkSoft}>
          {sec.note}
        </text>
        <text x={x + w - 0.3} y={cy + 0.9} textAnchor="end" dominantBaseline="central" fontSize={0.62} fontFamily={FONT_MONO} fontWeight={700} fill={C.ink}>
          {`${fmtInt(sub)} xe`}
        </text>
      </g>,
    )
    cy += secH
    for (const r of list) {
      const label = r.zone === 'mid' ? `${r.label} · 2 hàng × ${r.count / 2} xe` : r.label
      blocks.push(<TableRow key={`tr-${r.id}`} x={x} y={cy} w={w} id={r.id} label={label} count={r.count} cap={r.capacity} access={r.access} outside={r.outside} />)
      cy += rowH
    }
    blocks.push(
      <g key={`sub-${sec.zone}`}>
        <rect x={x} y={cy} width={w} height={1.5} fill="#f1f3ee" />
        <text x={x + 0.3} y={cy + 0.75} dominantBaseline="central" fontSize={0.56} fontFamily={FONT_MONO} fontWeight={700} fill={C.ink}>
          {`CỘNG ${sec.title.replace(/^[A-C] · /, '')}`}
        </text>
        <text x={x + w - 0.3} y={cy + 0.75} textAnchor="end" dominantBaseline="central" fontSize={0.58} fontFamily={FONT_MONO} fontWeight={700} fill={outN > 0 ? C.red : C.ink}>
          {`${fmtInt(sub)} xe${outN > 0 ? ` · ${fmtInt(outN)} xe ngoài ranh` : ''}`}
        </text>
      </g>,
    )
    cy += 1.5
  }

  // tổng
  const totals = (
    <g>
      <rect x={x} y={cy + 0.25} width={w} height={1.85} fill={C.ink} />
      <text x={x + 0.3} y={cy + 1.17} dominantBaseline="central" fontSize={0.64} fontFamily={FONT_MONO} fontWeight={700} fill={C.paper}>
        {`TỔNG BÃI 2 (ĐẾM TỪ DỮ LIỆU) — ${fmtInt(b2.stats.total)} XE`}
      </text>
      <text x={x + w - 0.3} y={cy + 1.17} textAnchor="end" dominantBaseline="central" fontSize={0.64} fontFamily={FONT_MONO} fontWeight={700} fill={b2.stats.outsideBikes > 0 ? '#ffb4a6' : C.paper}>
        {`${b2.stats.outsideBikes > 0 ? `${fmtInt(b2.stats.outsideBikes)} NGOÀI RANH` : 'ĐẠT'}`}
      </text>
      <text x={x + 0.3} y={cy + 2.95} fontSize={0.58} fontFamily={FONT_MONO} fill={C.ink}>
        {`BÃI 1 (GIỮ NGUYÊN) ${fmtInt(b1Total)} XE  +  BÃI 2 ${fmtInt(b2.stats.total)} XE  =  TỔNG DỰ ÁN ${fmtInt(b1Total + b2.stats.total)} XE`}
      </text>
      <line x1={x} y1={cy + 3.35} x2={x + w} y2={cy + 3.35} stroke={C.ink} strokeWidth={0.05} />
    </g>
  )
  cy += 3.7

  // vướng mắc
  const blockers = (
    <g>
      <text x={x} y={cy + 0.65} fontSize={0.62} fontFamily={FONT_MONO} fontWeight={700} fill={C.red} letterSpacing={0.04}>
        VƯỚNG MẮC PHẢI QUYẾT TRƯỚC KHI CHỐT
      </text>
      {out.slice(0, 4).map((issue, i) => {
        const words = issue.title.split(' ')
        const lines: string[] = []
        let cur = ''
        for (const wd of words) {
          if ((cur + ' ' + wd).trim().length > 86) {
            lines.push(cur.trim())
            cur = wd
          } else cur = (cur + ' ' + wd).trim()
        }
        if (cur) lines.push(cur)
        const node = (
          <g key={`iss-${i}`} transform={`translate(0 ${cy + 1.55 + i * 2.3})`}>
            <circle cx={x + 0.3} cy={-0.18} r={0.16} fill={C.red} />
            {lines.slice(0, 2).map((ln, j) => (
              <text key={j} x={x + 0.75} y={j * 0.76} fontSize={0.56} fontFamily={FONT_SANS} fontWeight={j === 0 ? 600 : 400} fill={j === 0 ? C.red : C.inkSoft}>
                {ln}
              </text>
            ))}
          </g>
        )
        return node
      })}
      <text x={x} y={cy + 1.55 + 4 * 2.3 + 0.35} fontSize={0.5} fontFamily={FONT_MONO} fill={C.inkFaint}>
        {'RANH ĐỎ/XANH TRÍCH VECTOR PDF · DIỆN TÍCH CẦN ĐỐI CHIẾU · KHÔNG SUY KHE GIỮA HAI BÃI'}
      </text>
    </g>
  )

  return (
    <g>
      {head}
      {header}
      {blocks}
      {totals}
      {blockers}
    </g>
  )
}

/* -------------------------------------------------------------- the sheet */

interface OverviewSvgProps {
  b1: PlanModel
  b1Report: CheckReport
  b2: B2Model
  scope: OverviewScope
  view: SheetView
  svgRef?: Ref<SVGSVGElement>
  prefix?: string
  width?: number | string
  height?: number | string
  className?: string
  style?: CSSProperties
  date?: string
}

export function OverviewContent({ b1, b1Report, b2, scope, view, prefix = 'ov', date = '31/12/2026' }: { b1: PlanModel; b1Report: CheckReport; b2: B2Model; scope: OverviewScope; view: SheetView; prefix?: string; date?: string }) {
  const g = overviewGeometry(b2, b1.H, scope)
  const p = `${prefix}-`
  const b1Total = b1.bikes.length
  const title = scope === 'all' ? 'MẶT BẰNG TỔNG THỂ · BÃI 1 + BÃI 2' : 'BÃI 2 · MẶT BẰNG PHÁC THẢO 1.700 m²'
  const sub =
    scope === 'all'
      ? `PTSC M&C · BÃI XE MÁY 1.524 m² (BÃI 1, giữ nguyên) + 1.700 m² (BÃI 2) · ${fmtInt(b1Total)} + ${fmtInt(b2.stats.total)} = ${fmtInt(b1Total + b2.stats.total)} XE`
      : `PTSC M&C · BÃI 2 · 1.700 m² · ${fmtInt(b2.stats.total)} XE · PHÁC THẢO 5 CỤM · KÝ HIỆU KHÔNG THEO TỶ LỆ · RANH ĐO XEM TẠI TỔNG THỂ`

  const b1View: SheetView = { canopy: view.canopy, dims: false, ids: view.ids }

  if (scope === 'b2') return <Lot2Sheet model={b2} view={view} p={p}/>

  return (
    <>
      <SheetDefs p={p} />
      <defs>
        <pattern id={`${p}overhatch`} patternUnits="userSpaceOnUse" width={0.72} height={0.72} patternTransform="rotate(45)">
          <line x1={0} y1={0} x2={0} y2={0.72} stroke={C.red} strokeWidth={0.12} strokeOpacity={0.5} />
        </pattern>
      </defs>
      <rect x={0} y={0} width={g.SW} height={g.SH} fill={C.sheet} />
      <rect x={0.3} y={0.3} width={g.SW - 0.6} height={g.SH - 0.6} fill="none" stroke={C.ink} strokeOpacity={0.3} strokeWidth={0.06} />

      {/* đầu trang */}
      <g>
        <rect x={0} y={0} width={g.SW} height={6.9} fill="#eef1ec" />
        <text x={2.6} y={2.15} fontSize={0.58} fontFamily={FONT_MONO} fontWeight={600} fill={C.inkSoft} letterSpacing={0.1}>
          PTSC M&C · BÃI XE MÁY · HỒ SƠ KIỂM TRA NỘI BỘ
        </text>
        <text x={2.6} y={4.05} fontSize={1.82} fontFamily={FONT_SANS} fontWeight={800} fill={C.ink} letterSpacing={-0.01}>
          {title}
        </text>
        <text x={2.6} y={5.45} fontSize={0.62} fontFamily={FONT_MONO} fill={C.inkSoft}>
          {sub}
        </text>
        <text x={g.SW - 2.6} y={2.35} textAnchor="end" fontSize={0.58} fontFamily={FONT_MONO} fill={C.inkSoft}>
          {`NGÀY ${date} · TỈ LỆ XEM TRÊN MÀN HÌNH · ĐƠN VỊ: MÉT`}
        </text>
        <text x={g.SW - 2.6} y={4.05} textAnchor="end" fontSize={0.64} fontFamily={FONT_MONO} fontWeight={700} fill={C.red}>
          {scope === 'all' ? `BÃI 2: ${fmtInt(b2.stats.outsideBikes)} XE NGOÀI RANH · ${b2.issues.filter((i) => i.severity === 'error').length} VƯỚNG MẮC` : `2D KIỂM TRA · CHƯA LÀM 3D`}
        </text>
        <line x1={0} y1={6.9} x2={g.SW} y2={6.9} stroke={C.ink} strokeOpacity={0.3} strokeWidth={0.05} />
      </g>

      {/* chú giải */}
      {scope === 'all' && (
        <g transform={`translate(${g.b1x} ${g.b1y - 1.5})`}>
          <rect x={0} y={-0.28} width={0.6} height={0.6} fill={C.paper} stroke={C.ink} strokeWidth={0.1} />
          <text x={0.9} y={0.28} fontSize={0.56} fontFamily={FONT_MONO} fontWeight={700} fill={C.ink}>
            {`BÃI 1 · 1.524 m² · ${fmtInt(b1Total)} XE · GIỮ 850 XE · GHÉP THEO PDF`}
          </text>
          <rect x={26.6} y={-0.28} width={0.6} height={0.6} fill={C.paper} stroke={B2_BLUE} strokeWidth={0.12} />
          <text x={27.5} y={0.28} fontSize={0.56} fontFamily={FONT_MONO} fontWeight={700} fill={B2_BLUE}>
            {`BÃI 2 · 1.700 m² · ${fmtInt(b2.stats.total)} XE · ĐANG KIỂM TRA`}
          </text>
        </g>
      )}

      {/* Bãi 1 (nguyên bản, chỉ là lớp nền trong hệ toạ độ chung) */}
      {scope === 'all' && (
        <g transform={`translate(${g.b1x} ${g.b1y})`}>
          <PdfB1Layer model={b1} view={b1View} p={p} />
        </g>
      )}

      {/* Bãi 2 */}
      <g data-lot="b2" data-view={scope} transform={`translate(${g.b2x} ${g.b2y})`}>
        <B2Layer b2={b2} view={view} p={p} />
      </g>

      {scope === 'all' && <g transform={`translate(${g.b1x} ${g.b1y})`}>
        <polyline points={PDF_SHARED.map(q=>`${q.x},${q.y}`).join(' ')} fill="none" stroke={B2_BLUE} strokeWidth=".12"/>
        {view.dims && <>
          <DimAligned a={PDF_B1[6]} b={PDF_B1[5]} off={2} label="31,452 m (PDF)"/>
          <DimAligned a={PDF_B1[0]} b={PDF_B1[1]} off={-1.3} label="7,137 m"/>
          <DimAligned a={PDF_B1[1]} b={PDF_B1[2]} off={-1.3} label="26,387 m"/>
        </>}
      </g>}

      {/* bảng đếm */}
      <CountTable b2={b2} b1Total={b1Total} x={g.table.x} y={g.table.y} w={g.table.w} />

      {/* chân trang */}
      <text x={2.6} y={g.SH - 1.5} fontSize={0.5} fontFamily={FONT_MONO} fill={C.inkFaint}>
        {'BẢN KIỂM TRA NỘI BỘ — KHÔNG PHẢI CAD ĐÃ THẨM ĐỊNH, KHÔNG XÁC NHẬN PCCC. BÃI 1 GIỮ NGUYÊN 850 XE (RANH ĐỎ/XANH CÙNG HỆ TỌA ĐỘ PDF).'}
      </text>
    </>
  )
}

export function OverviewSvg({ b1, b1Report, b2, scope, view, svgRef, prefix = 'ov', width, height, className, style, date = '31/12/2026' }: OverviewSvgProps) {
  const g = overviewGeometry(b2, b1.H, scope)
  return (
    <svg
      ref={svgRef}
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${g.SW} ${g.SH}`}
      width={width}
      height={height}
      className={className}
      style={style}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={`Mặt bằng ${scope === 'all' ? 'tổng thể Bãi 1 và Bãi 2' : 'Bãi 2'} — Bãi 1 ${b1.bikes.length} xe, Bãi 2 ${b2.stats.total} xe`}
    >
      <OverviewContent b1={b1} b1Report={b1Report} b2={b2} scope={scope} view={view} prefix={prefix} date={date} />
    </svg>
  )
}
