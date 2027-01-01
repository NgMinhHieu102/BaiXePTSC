'use client'

import type { B2Model } from '@/lib/plan/bai2'

type P = [number,number]
type Quad = [P,P,P,P]
const ink='#293a32', flow='#5e8269', pink='#e5ebe2'
const pts=(q:P[])=>q.map(p=>p.join(',')).join(' ')
const mix=(a:P,b:P,t:number):P=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
// One drawing unit for every aisle: 24 px represents the same 1.50 m.
const AISLE = 24
const BLOCK = 45
const PITCH = BLOCK + AISLE
const box=(x:number,y:number,w:number,h:number):Quad=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]]
const rowQuads:Quad[]=[400,480,530,530,530].map((w,i)=>box(24,i*PITCH,w,BLOCK))
function Text({x,y,children,size=12,weight=600,rotate=0,anchor='middle',fill=ink}:{x:number;y:number;children:React.ReactNode;size?:number;weight?:number;rotate?:number;anchor?:'middle'|'start'|'end';fill?:string}) {
 return <text x={x} y={y} textAnchor={anchor} dominantBaseline="central" fontFamily="Arial, sans-serif" fontWeight={weight} fontSize={size} fill={fill} transform={rotate?`rotate(${rotate} ${x} ${y})`:undefined}>{children}</text>
}
function Tag({x,y,title,count,w=112}:{x:number;y:number;title:string;count:number;w?:number}){
 return <g><rect x={x-w/2} y={y-10} width={w} height={20} rx={1} fill="#fffefb" stroke="#aab6a8" strokeWidth={.55}/><Text x={x} y={y} size={10.5}>{title.replace(':','')} · {count} XE</Text></g>
}
function Arrow({d}:{d:string}){return <path d={d} fill="none" stroke={flow} strokeWidth={2.2} markerEnd="url(#ref-flow)"/>}
function Chevrons({x0,y0,x1,y1}:{x0:number;y0:number;x1:number;y1:number}){
 const dx=x1-x0,dy=y1-y0,len=Math.hypot(dx,dy),ux=dx/len,uy=dy/len,n=Math.max(1,Math.floor(len/50))
 return <g fill="none" stroke={flow} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
  {Array.from({length:n},(_,i)=>{const t=(i+.5)/n,x=x0+dx*t,y=y0+dy*t;return <path key={i} d={`M ${x-ux*6-uy*4} ${y-uy*6+ux*4} L ${x} ${y} L ${x-ux*6+uy*4} ${y-uy*6-ux*4}`}/>})}
 </g>
}

function Dimension({a,b,label,offset=0}:{a:P;b:P;label:string;offset?:number}){
 const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy),nx=-dy/len,ny=dx/len
 const aa:P=[a[0]+nx*offset,a[1]+ny*offset],bb:P=[b[0]+nx*offset,b[1]+ny*offset]
 return <g stroke="#59625d" strokeWidth={.7} fill="none"><path d={`M ${a} L ${aa} M ${b} L ${bb} M ${aa} L ${bb}`}/><path d={`M ${aa[0]-nx*5} ${aa[1]-ny*5} L ${aa[0]+nx*5} ${aa[1]+ny*5} M ${bb[0]-nx*5} ${bb[1]-ny*5} L ${bb[0]+nx*5} ${bb[1]+ny*5}`}/><Text x={(aa[0]+bb[0])/2} y={(aa[1]+bb[1])/2-7} size={13} rotate={Math.atan2(dy,dx)*180/Math.PI}>{label}</Text></g>
}
export function ReferenceB2Sheet({model,p}:{model:B2Model;p:string}){
 const ids=(id:string)=>model.rows.find(r=>r.id===id)!.bikeIds
 const bikes=(quad:Quad,bikeIds:string[],t=.5,scale=9)=>{
   const left=mix(quad[0],quad[3],t),right=mix(quad[1],quad[2],t)
   const angle=Math.atan2(right[1]-left[1],right[0]-left[0])*180/Math.PI
   return bikeIds.map((id,i)=>{const q=mix(left,right,(i+.5)/bikeIds.length);return <use key={id} data-bike-id={id} href={`#${p}bike`} color="#60665c" transform={`translate(${q[0]} ${q[1]}) rotate(${angle+(t>.5?180:0)}) scale(${scale})`}/>})
 }
 const strip=(quad:Quad,ids:string[],color=pink,scale=9)=>{
   const across=Math.hypot(quad[1][0]-quad[0][0],quad[1][1]-quad[0][1])
   const down=Math.hypot(quad[3][0]-quad[0][0],quad[3][1]-quad[0][1])
   const axis:Quad=down>across?[quad[0],quad[3],quad[2],quad[1]]:quad
   return <g><polygon points={pts(quad)} fill={color} stroke="#a58f89" strokeWidth={.7}/>{bikes(axis,ids,.5,scale)}</g>
 }
 const edgeTop:Quad=[[240,143],[655,185],[654,213],[237,171]]
 const bevel:Quad=[[672,195],[814,341],[797,360],[655,217]]
 // Vertex coordinates follow the supplied reference sheet, without a global shear.
 return <g data-exact-reference="true">
 <defs>
  <pattern id="ref-hatch" width={12} height={12} patternUnits="userSpaceOnUse" patternTransform="rotate(42)"><line x1={0} y1={0} x2={0} y2={12} stroke="#c4c7bf" strokeWidth={.65}/></pattern>
  <marker id="ref-flow" markerWidth={7} markerHeight={7} refX={6} refY={3.5} orient="auto"><path d="M 0 0 L 7 3.5 L 0 7 Z" fill={flow}/></marker>
  <filter id="ref-tag-shadow" x="-15%" y="-20%" width="130%" height="145%"><feDropShadow dx={0} dy={1.5} stdDeviation={1} floodOpacity={.15}/></filter>
 </defs>
 <rect width={1024} height={1024} fill="#fffefb"/>
 <rect x={10} y={10} width={1004} height={1004} fill="none" stroke="#737b72" strokeWidth={.8}/>
 <rect x={25} y={27} width={974} height={968} fill="none" stroke="#a1a69c" strokeWidth={.65}/>
 {[1,2,3,4,5,6].map((n,i)=><g key={n}><Text x={106+i*162} y={19} size={10}>{n}</Text><path d={`M ${187+i*162} 10 V 27`} stroke="#a1a69c" strokeWidth={.65}/></g>)}
 {['A','B','C','D','E','F'].map((n,i)=><g key={n}><Text x={18} y={103+i*165} size={10}>{n}</Text><Text x={1007} y={103+i*165} size={10}>{n}</Text></g>)}
 <Text x={733} y={58} anchor="start" size={18} weight={800}>PTSC M&amp;C - BÃI XE MÁY 2</Text>
 <Text x={733} y={85} anchor="start" size={25} weight={800}>MẶT BẰNG 1.700 m²</Text>
 <Text x={733} y={109} anchor="start" size={14} weight={400}>Sơ đồ kiểm đếm &amp; bố trí xe máy (Bãi 2)</Text>
 <Text x={733} y={129} anchor="start" size={15} weight={800}>TỔNG: 1.200 XE</Text>
 <polygon points="25,160 150,160 150,855 25,855" fill="url(#ref-hatch)" stroke="#7a8279" strokeWidth={.7}/>
 <path d="M 150 160 H 660 L 800 315 V 855 H 150 Z" fill="#edf6e9" stroke={ink} strokeWidth={2.4}/>
 
 <polygon points="150,843 800,843 800,855 150,855" fill="#719a73"/>

 {/* Straight presentation using the restrained drawing style of Lot 1. */}
 <g data-uniform-layout="true" data-aisle-px={AISLE} data-aisle-metres="1.5" transform="translate(190 210)">
  <rect x={-40} y={419} width={640} height={176} fill="#e5e8df" stroke="#aeb8a6" strokeDasharray="4 3"/>
  {/* All circulation is drawn with the same stroke width, including turns. */}
  <g data-aisle-network="true" fill="none" stroke="#f5faf1" strokeWidth={AISLE} strokeLinejoin="round" strokeLinecap="butt">
    <path data-aisle="ring" d="M 12 333 V -12 H 430 Q 442 -12 450 0 L 550 113 Q 566 129 566 145 V 333 H 610"/>
    <path data-aisle="bottom" d="M 0 333 H 566"/>
    <path data-aisle="exit" d="M 12 333 Q 12 357 36 357 H 610"/>
    {[57,126,195,264].map(y=><path key={y} data-aisle="cross" d={`M ${y===195?-50:12} ${y} H 566`}/>)}
    {[407,457,507,557].map(y=><path key={y} data-aisle="roof-cross" d={`M -40 ${y} H 600`}/>)}
    <path data-aisle="roof-door" d="M 77 357 V 595"/>
  </g>
  {strip(box(60,-50,394,26),ids('B2-TR'))}
  {strip([[467,-50],[604,105],[585,123],[448,-32]],ids('B2-BV'),pink,8)}
  {strip(box(-26,-25,26,208),ids('B2-LT1'),pink,8.5)}
  {strip(box(-26,207,26,153),ids('B2-LT2'),pink,8.5)}
  {strip(box(578,128,26,205),ids('B2-PR'),pink,8)}
  {rowQuads.map((q,i)=>{
    const count=[80,100,140,140,140][i],w=q[1][0]-q[0][0],cy=i*PITCH+BLOCK/2
    return <g key={i}>
      <polygon data-parking-cluster={i+1} points={pts(q)} fill={pink} stroke="#b77e82" strokeWidth={.75}/>
      {bikes(q,ids(`B2-C${i+1}A`),.22,8.6)}{bikes(q,ids(`B2-C${i+1}B`),.78,8.6)}
      <Text x={i===4?160:30} y={i*PITCH+BLOCK+AISLE/2} size={12} anchor="start">C{i+1} · {count} XE</Text>
    </g>
  })}
  {strip(box(-40,369,105,26),ids('B2-MCL'),pink,8)}
  {strip(box(89,369,511,26),ids('B2-MCR'),pink,8)}
  {[419,469,519,569].map((y,k)=>{
    const all=ids(`B2-MC${k+1}`)
    return <g key={k}>
      {strip(box(-40,y,105,26),all.slice(0,16),'#dde0d7',8.5)}
      {strip(box(89,y,511,26),all.slice(16),'#dde0d7',8.5)}
    </g>
  })}
  <Chevrons x0={420} y0={-12} x1={100} y1={-12}/>
  <Chevrons x0={12} y0={18} x1={12} y1={161}/>
  <Chevrons x0={12} y0={220} x1={12} y1={310}/>
  <Chevrons x0={566} y0={310} x1={566} y1={145}/>
  <Arrow d="M 537 98 L 486 40"/>
  <Chevrons x0={25} y0={333} x1={120} y1={333}/>
  <Arrow d="M 470 357 H 608"/>
  <Arrow d="M 40 357 H 61 Q 77 357 77 375"/>
  <Arrow d="M 20 195 H -47"/>
  <Arrow d="M 492 195 H 565"/>
  <Text x={302} y={195} size={15}>LỐI ĐI GIỮA / QUA BÃI 1 - 1,5 m</Text>
  <Text x={12} y={273} size={11} rotate={-90} weight={400}>Lối đi - 1,5 m</Text>
  <Text x={566} y={246} size={11} rotate={-90} weight={400}>Lối đi - 1,5 m</Text>
  <Text x={77} y={442} size={11} rotate={-90}>RA / VÀO MÁI CHE - 1,5 m</Text>
  <Text x={344} y={507} size={13}>MÁI CHE · 4 HÀNG × 80 XE = 320 XE</Text>
  <Tag x={265} y={-72} title="VIỀN TRÊN:" count={60} w={124}/>
  <Tag x={-62} y={90} title="VIỀN TRÁI:" count={60} w={94}/>
  <Tag x={599} y={57} title="VIỀN CHÉO TRÊN:" count={35} w={114}/>
  <Tag x={649} y={231} title="VIỀN PHẢI:" count={45} w={108}/>
  <Tag x={330} y={344} title="VIỀN GIÁP MÁI CHE:" count={80} w={126}/>
 </g>
 <Text x={66} y={495} size={20} rotate={-90} weight={800}>GIÁP BÃI 1 (1.524 m²)</Text>
 <Text x={848} y={569} size={20} rotate={-90} weight={800}>ĐƯỜNG 30/4</Text>
 <Dimension a={[150,855]} b={[800,855]} label="44,751 m (PDF)" offset={28}/>
 <Dimension a={[800,315]} b={[800,855]} label="32,750 m (PDF)" offset={-31}/>
 <Dimension a={[150,160]} b={[660,160]} label="27,445 m (PDF)" offset={-32}/>
 <Dimension a={[660,160]} b={[800,315]} label="15,702 m (PDF)" offset={-30}/>
 {/* Corrected count schedule: the image's small table contains inconsistent numbers. */}
 <g>
  <Text x={841} y={667} anchor="start" size={10} weight={800}>BẢNG ĐẾM THEO KHU - BÃI 2</Text>
  {[
   ['Khu giữa (5 cụm):',600],['Viền trái:',60],['Viền trên:',60],
   ['Viền giáp mái che:',80],['Viền chéo trên:',35],['Viền phải:',45],['Khu mái che (4 hàng):',320],
  ].map(([label,n],i)=><g key={label}><Text x={841} y={684+i*12} anchor="start" size={8.4} weight={400}>{label}</Text><Text x={984} y={684+i*12} anchor="end" size={8.4}>{n} xe</Text></g>)}
  <path d="M 841 774 H 985" stroke="#999f93" strokeWidth={.6}/>
  <Text x={841} y={786} anchor="start" size={10} weight={800}>TỔNG CỘNG:</Text><Text x={985} y={786} anchor="end" size={10} weight={800}>1.200 XE</Text>
  <Text x={841} y={814} anchor="start" size={10} weight={800}>Ký hiệu / Ghi chú:</Text>
  {[['#e5ebe2','Dải đỗ xe máy'],['#edf6e9','Lối đi - 1,5 m'],['#dde0d7','Mái che - 4 hàng xe'],['#719a73','Bồn hoa / cây xanh']].map(([color,label],i)=><g key={label}><rect x={842} y={827+i*16} width={12} height={9} fill={color} stroke="#999f93" strokeWidth={.4}/><Text x={861} y={832+i*16} anchor="start" size={8.4} weight={400}>{label}</Text></g>)}
 </g>
 <g stroke="#939b90" strokeWidth={.6}>
  <rect x={25} y={906} width={974} height={89} fill="none"/>
  <path d="M 565 906 V 995 M 759 906 V 995 M 25 941 H 999 M 25 969 H 999"/>
 </g>
 <Text x={30} y={915} anchor="start" size={7} weight={800}>NOTE:</Text>
 <Text x={30} y={928} anchor="start" size={6.8} weight={400}>PHÁC THẢO BỐ CỤC THEO ẢNH THAM CHIẾU. KHÔNG DÙNG ĐỂ ĐO KÍCH THƯỚC / XÁC NHẬN SỨC CHỨA THỰC TẾ.</Text>
 <Text x={781} y={926} size={10}>PETROVIETNAM TECHNICAL SERVICES CORPORATION</Text>
 <Text x={781} y={955} size={18} weight={700}>PTSC M&amp;C YARD</Text>
 <Text x={879} y={980} size={9}>BÃI XE MÁY 2 · PHÁC THẢO</Text>
 <Text x={30} y={1005} anchor="start" size={6.5} weight={400}>Số xe đã chốt: 600 khu giữa + 280 hàng viền + 320 mái che = 1.200 xe. Kích thước ghi theo ảnh tham chiếu.</Text>
 </g>
}
