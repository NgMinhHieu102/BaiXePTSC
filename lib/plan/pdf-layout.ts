import type { Pt, PlanModel } from './types'
import { lotShape } from './lot'

// Tim nét đỏ/xanh vector của PDF. Dùng cùng một phép đổi tọa độ cho CẢ HAI
// bãi; tuyệt đối không đặt hai bãi bằng hai offset suy đoán độc lập.
const SCALE = 44.751 / Math.hypot(90,3905)
const project=([x,y]:number[]):Pt=>({x:(8038-y)*SCALE,y:(5989-x)*SCALE})
export const PDF_B1 = [[5989,8038],[5991,7415],[5748,5125],[5433,4730],[2094,5254],[1583,5265],[1646,8010]].map(project)
export const PDF_B2 = [[5433,4730],[5611,4258],[5338,1879],[5241,1583],[5080,1340],[4988,1245],[4793,1103],[4577,1007],[4324,956],[1493,1360],[1583,5265],[2094,5254]].map(project)
export const PDF_B2_ORIGIN=project([5611,5265])
export const PDF_B2_LOCAL=PDF_B2.map(p=>({x:p.x-PDF_B2_ORIGIN.x,y:p.y-PDF_B2_ORIGIN.y}))
export const PDF_SHARED=[PDF_B1[3],PDF_B1[4],PDF_B1[5]]
export const PDF_B2_BOTTOM=Math.max(...PDF_B2_LOCAL.map(p=>p.y))
export function pdfB2Gate(){
  const a=PDF_B2_LOCAL[8],b=PDF_B2_LOCAL[9],len=Math.hypot(b.x-a.x,b.y-a.y)
  const u={x:(b.x-a.x)/len,y:(b.y-a.y)/len},n={x:-u.y,y:u.x}
  const c={x:a.x+(35.1-a.y)*(b.x-a.x)/(b.y-a.y),y:35.1}
  const at=(s:number,d=0)=>({x:c.x+u.x*s+n.x*d,y:c.y+u.y*s+n.y*d})
  return {a:at(-1.5),b:at(1.5),center:c,inward:n,inMouth:at(-.75),outMouth:at(.75),width:3,laneWidth:1.5}
}

const center=(ps:Pt[]):Pt=>({x:ps.reduce((s,p)=>s+p.x,0)/ps.length,y:ps.reduce((s,p)=>s+p.y,0)/ps.length})
// Chuyển VỊ TRÍ bố trí cũ vào ranh PDF cho lớp tổng thể; ký hiệu xe vẫn giữ
// kích thước vật lý. Đây không phải việc xác nhận các lối đi của mô hình cũ.
export function b1PdfMap(model:PlanModel){
  const shape=lotShape(model)
  const src:Pt[]=[{x:0,y:0},{x:7.137/model.W*model.W,y:0},shape.bevel.a,shape.bevel.b,{x:model.W,y:model.marks.yC0},{x:model.W,y:shape.height},{x:0,y:shape.height}]
  const dst=PDF_B1,cs=center(src),ct=center(dst)
  return (p:Pt):Pt=>{
    let pick={i:0,u:0,v:0,w:1,score:-Infinity}
    for(let i=0;i<src.length;i++){
      const a=src[i],b=src[(i+1)%src.length]
      const den=(a.y-b.y)*(cs.x-b.x)+(b.x-a.x)*(cs.y-b.y)
      if(Math.abs(den)<1e-9)continue
      const w=((a.y-b.y)*(p.x-b.x)+(b.x-a.x)*(p.y-b.y))/den
      const u=((b.y-cs.y)*(p.x-b.x)+(cs.x-b.x)*(p.y-b.y))/den
      const v=1-w-u,score=Math.min(w,u,v)
      if(score>pick.score)pick={i,u,v,w,score}
    }
    const a=dst[pick.i],b=dst[(pick.i+1)%dst.length]
    return {x:ct.x*pick.w+a.x*pick.u+b.x*pick.v,y:ct.y*pick.w+a.y*pick.u+b.y*pick.v}
  }
}
