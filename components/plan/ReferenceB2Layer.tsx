'use client'

import type { B2Model } from '@/lib/plan/bai2'
import type { Pt } from '@/lib/plan/types'

const ink='#253c35', green='#557c65', pink='#efb2b5'
const path=(ps:Pt[])=>ps.map((q,i)=>`${i?'L':'M'} ${q.x} ${q.y}`).join(' ')+' Z'

function Label({x,y,text,size=.66,fill=ink,rotate=0}:{x:number;y:number;text:string;size?:number;fill?:string;rotate?:number}) {
  return <text x={x} y={y} transform={rotate?`rotate(${rotate} ${x} ${y})`:undefined} textAnchor="middle" dominantBaseline="central" fontFamily="Arial, sans-serif" fontWeight={700} fontSize={size} fill={fill} stroke="#f8faf1" strokeWidth={.16} paintOrder="stroke">{text}</text>
}
function Flow({d,tip,dir}:{d:string;tip:Pt;dir:Pt}) {
  const len=Math.hypot(dir.x,dir.y),ux=dir.x/len,uy=dir.y/len,h=.65
  return <g fill="none" stroke={green} strokeWidth={.13} strokeLinecap="round" strokeLinejoin="round">
    <path d={d}/>
    <path d={`M ${tip.x} ${tip.y} L ${tip.x-ux*h-uy*h*.42} ${tip.y-uy*h+ux*h*.42} L ${tip.x-ux*h+uy*h*.42} ${tip.y-uy*h-ux*h*.42} Z`} fill={green} stroke="none"/>
  </g>
}
function CountTag({x,y,title,count}:{x:number;y:number;title:string;count:number}) {
  return <g>
    <rect x={x-3.4} y={y-.9} width={6.8} height={1.8} rx={.22} fill="#fff4d2" stroke="#dfd3ac" strokeWidth={.05}/>
    <text x={x} y={y-.33} textAnchor="middle" dominantBaseline="central" fontFamily="Arial, sans-serif" fontSize={.43} fontWeight={700} fill={ink}>{title}</text>
    <text x={x} y={y+.36} textAnchor="middle" dominantBaseline="central" fontFamily="Arial, sans-serif" fontSize={.79} fontWeight={800} fill="#9f5944">{count} XE</text>
  </g>
}

/** Reference-style schematic; counts are data-backed, symbols are not to scale. */
export function ReferenceB2Layer({model,p,canopy=true,dimensions=true}:{model:B2Model;p:string;canopy?:boolean;dimensions?:boolean}) {
  const mid=model.groups.filter(g=>/^C\d$/.test(g.id))
  return <g data-reference-sketch="true">
    <path d={path(model.poly)} fill="#e5f0df" stroke={ink} strokeWidth={.18}/>
    {/* Roof footprint and bottom landscape strip from the reference. */}
    {canopy&&<rect x={.65} y={model.canopy.y} width={43.6} height={9} fill="#e4e5df" stroke="#c1c5bb" strokeWidth={.06}/>}
    <rect x={.15} y={45.6} width={44.45} height={.548} fill="#719777"/>
    {model.rows.map(r=><g key={r.id}>
      {(r.stripParts??[r.strip]).map((ps,i)=><path key={i} d={path(ps)} fill={r.zone==='canopy'?'#e2e4df':pink} fillOpacity={r.zone==='canopy'?1:.88} stroke={r.zone==='canopy'?'#b7bfb3':'#bd797e'} strokeWidth={.045}/>)}
    </g>)}
    <g color="#4b554d">
      {model.bikes.map(b=><use key={b.id} data-bike-id={b.id} href={`#${p}bike`} transform={`translate(${b.x} ${b.y}) rotate(${b.angle}) scale(.7)`}/>)}
    </g>
    {/* Broad, quiet routes with one arrow per direction, like the supplied sketch. */}
    <g data-aisle-width="1.5" fill="none" stroke="#e5f0df" strokeWidth={1.5} strokeLinejoin="round">
      <path d="M 4.5 34.35 V 2.85 H 35 Q 41.55 2.85 41.55 13 V 34.35 H 44.751"/>
      {[9.15,15.45,21.75,28.05].map(y=><path key={y} d={`M ${y===21.75?0:4.5} ${y} H 41.55`}/>)}
      <path d="M 4.5 34.35 H 41.55 M 9.8 34.35 V 45.95 M .65 41.4 H 44.25"/>
    </g>
    <Flow d="M 29.5 2.85 H 16" tip={{x:16,y:2.85}} dir={{x:-1,y:0}}/>
    <Flow d="M 4.5 5.5 V 18.9" tip={{x:4.5,y:18.9}} dir={{x:0,y:1}}/>
    <Flow d="M 4.5 23.4 V 32.5" tip={{x:4.5,y:32.5}} dir={{x:0,y:1}}/>
    <Flow d="M 41.55 31.7 V 16.3" tip={{x:41.55,y:16.3}} dir={{x:0,y:-1}}/>
    <Flow d="M 40.8 10.9 L 37.9 6.7" tip={{x:37.9,y:6.7}} dir={{x:-2.9,y:-4.2}}/>
    <Flow d="M 4.5 34.35 H 12.5" tip={{x:12.5,y:34.35}} dir={{x:1,y:0}}/>
    <Flow d="M 34 34.35 H 44.4" tip={{x:44.4,y:34.35}} dir={{x:1,y:0}}/>
    <Flow d="M 5.8 34.35 H 8.3 Q 9.8 34.35 9.8 35.85 V 36.6" tip={{x:9.8,y:36.6}} dir={{x:0,y:1}}/>
    <Flow d="M 8 21.75 H .35" tip={{x:.35,y:21.75}} dir={{x:-1,y:0}}/>
    <Flow d="M 32 21.75 H 41" tip={{x:41,y:21.75}} dir={{x:1,y:0}}/>
    <Label x={23.4} y={21.75} text="LỐI ĐI GIỮA / QUA BÃI 1 · 1,5 m" size={.7}/>
    <Label x={23.3} y={2.25} text="Lối lưu thông · 1,5 m" size={.55}/>
    <Label x={3.65} y={11.8} text="Lối lưu thông · 1,5 m" size={.5} rotate={-90}/>
    <Label x={42.35} y={25} text="Lối lưu thông · 1,5 m" size={.5} rotate={-90}/>
    {mid.map((g,i)=>{
      const rows=model.rows.filter(r=>r.group===g.id),count=rows.reduce((s,r)=>s+r.count,0)
      const bs=model.bikes.filter(b=>b.group===g.id),xs=bs.map(b=>b.x),ys=bs.map(b=>b.y)
      const x=(Math.min(...xs)+Math.max(...xs))/2,y=(Math.min(...ys)+Math.max(...ys))/2
      return <g key={g.id}>
        <Label x={x-3} y={y} text={`Cụm ${i+1} · 2 hàng × ${count/2} = ${count} xe`} size={.61}/>
        <CountTag x={Math.max(...xs)-2.8} y={y} title={`CỤM ${i+1}`} count={count}/>
      </g>
    })}
    <Label x={21} y={1.175} text="Viền trên · 1 hàng xe (60 xe)" size={.66}/>
    <CountTag x={23} y={-.9} title="VIỀN TRÊN" count={60}/>
    <Label x={1} y={11} text="Viền trái · 1 hàng xe (60 xe)" rotate={-90} size={.61}/>
    <CountTag x={-2} y={11} title="VIỀN TRÁI" count={60}/>
    <CountTag x={47.1} y={8.4} title="VIỀN CHÉO TRÊN" count={35}/>
    <CountTag x={47.6} y={24} title="VIỀN PHẢI" count={45}/>
    <Label x={43.75} y={24} text="Viền phải · 1 hàng (45 xe)" rotate={-90} size={.55}/>
    <Label x={27} y={36.025} text="Viền giáp mái che · 1 hàng xe (80 xe)" size={.64}/>
    <CountTag x={24} y={34.35} title="VIỀN GIÁP MÁI CHE" count={80}/>
    <Label x={9.8} y={38.6} text="RA / VÀO" size={.43}/>
    <Label x={9.8} y={39.3} text="MÁI CHE" size={.43}/>
    <Label x={9.8} y={40} text="1,5 m" size={.43}/>
    <Label x={26} y={41.4} text="Trong mái che · 4 hàng × 80 xe = 320 xe" size={.69}/>
    {/* One shared main opening, separate from the internal canopy door. */}
    <path d="M 44.751 33.6 V 36.6" stroke="#e5f0df" strokeWidth={.32}/>
    <Label x={46.9} y={34.5} text="CỔNG CHUNG" size={.43}/>
    <Label x={46.9} y={35.2} text="VÀO / RA · 2 × 1,5 m" size={.4}/>
    <Label x={48} y={31} text="ĐƯỜNG 30/4" rotate={-90} size={.8}/>
    <Label x={-3} y={27} text="GIÁP BÃI 1 (1.524 m²)" rotate={-90} size={.8}/>
    {dimensions&&<g fill={ink} stroke={ink} strokeWidth={.04}>
      <path d="M 0 46.8 V 48 M 44.751 46.8 V 48 M 0 47.5 H 44.751"/>
      <Label x={22.375} y={47.5} text="44,751 m (tham chiếu PDF)" size={.65}/>
    </g>}
  </g>
}
