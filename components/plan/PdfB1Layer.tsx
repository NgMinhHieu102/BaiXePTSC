'use client'
import type { PlanModel, Pt, Rect } from '@/lib/plan/types'
import { PDF_B1, b1PdfMap } from '@/lib/plan/pdf-layout'
import { svgNumber } from '@/lib/plan/svg-number'
import type { SheetView } from './SheetSvg'
import { PALETTE as C, FONT_MONO } from './theme'

export function PdfB1Layer({model,view,p}:{model:PlanModel;view:SheetView;p:string}){
  const map=b1PdfMap(model)
  const points=(ps:Pt[])=>ps.map(v=>{const q=map(v);return `${svgNumber(q.x)},${svgNumber(q.y)}`}).join(' ')
  const rect=(r:Rect)=>points([{x:r.x,y:r.y},{x:r.x+r.w,y:r.y},{x:r.x+r.w,y:r.y+r.h},{x:r.x,y:r.y+r.h}])
  const label=(text:string,x:number,y:number)=>{const q=map({x,y});return <text key={text} x={svgNumber(q.x)} y={svgNumber(q.y)} fontFamily={FONT_MONO} fontSize=".43" fill={C.ink}>{text}</text>}
  return <g>
    <polygon points={PDF_B1.map(q=>`${svgNumber(q.x)},${svgNumber(q.y)}`).join(' ')} fill={C.ground} stroke="#b65343" strokeWidth=".10"/>
    {model.aisles.map(a=><polygon key={a.id} points={rect(a.rect)} fill={a.kind==='entrance'?'#d8ebee':'#e2eee1'} fillOpacity=".8"/>)}
    {model.planters.map(a=><polygon key={a.id} points={rect(a.rect)} fill="#376f4e"/>)}
    {model.bikes.map(b=>{
      const q=map(b),t=b.angle*Math.PI/180,head=map({x:b.x+Math.sin(t),y:b.y-Math.cos(t)}),angle=Math.atan2(head.x-q.x,-(head.y-q.y))*180/Math.PI
      return <use key={b.id} data-bike-id={b.id} href={`#${p}bike`} transform={`translate(${svgNumber(q.x)} ${svgNumber(q.y)}) rotate(${svgNumber(angle)})`} color={C.ink}/>
    })}
    {view.canopy&&<polygon points={rect(model.canopy)} fill={`url(#${p}canopy)`} stroke={C.inkSoft} strokeWidth=".06" strokeDasharray=".4 .25"/>}
    {model.groups.filter(g=>g.zone==='mid').map(g=>label(`${g.id} · ${g.rowIds.reduce((s,id)=>s+(model.rows.find(r=>r.id===id)?.count??0),0)} XE`,g.rect.x,g.rect.y+g.rect.h+.45))}
    {model.gates.map(g=>{
      if(g.opening){const a=map(g.opening.a),b=map(g.opening.b);return <line key={g.id} x1={svgNumber(a.x)} y1={svgNumber(a.y)} x2={svgNumber(b.x)} y2={svgNumber(b.y)} stroke={C.paper} strokeWidth=".22"/>}
      return <polygon key={g.id} points={rect(g.rect)} fill={C.greenWash}/>
    })}
    {label('LỐI VÀO NHÀ THI ĐẤU · 1,5 m',0,model.marks.yE0+.95)}
    {label('CỔNG SAU',0,model.marks.yAB0+.7)}
    {label('MÁI CHE BÃI 1 · 3 HÀNG',6,model.canopy.y+model.canopy.h/2)}
    <text x="4" y="-1.3" fontFamily={FONT_MONO} fontSize=".65" fontWeight="700" fill={C.ink}>BÃI 1 · 850 XE</text>
  </g>
}
