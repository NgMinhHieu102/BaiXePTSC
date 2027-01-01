import { Lot2Sheet } from '@/components/plan/Lot2Sheet'
import { LOT2_SHEET } from '@/lib/plan/lot2-sheet-geometry'
import { buildB2 } from '@/lib/plan/bai2'

export default function Lot2DrawingPage() {
  return (
    <main style={{background:'#e7e9e1', minHeight:'100vh', padding:'16px'}}>
      <h1 className="sr-only">Bản phác thảo Bãi 2 · 1.200 xe</h1>
      <svg xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${LOT2_SHEET.SW} ${LOT2_SHEET.SH}`} role="img" aria-label="Bản phác thảo Bãi 2, dựng lại cùng phong cách Bãi 1, 1.200 ký hiệu xe" style={{display:'block',width:'100%',height:'auto',maxWidth:1800,margin:'0 auto'}}>
        <Lot2Sheet model={buildB2()} view={{canopy:true,dims:true,ids:false}} p="lot2-drawing-"/>
      </svg>
    </main>
  )
}
