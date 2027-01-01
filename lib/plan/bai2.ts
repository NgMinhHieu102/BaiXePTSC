import type { Pt, Rect } from './types'
import { LOT2_MID_PER_ROW, LOT2_BORDER_COUNTS, LOT2_MID_TOTAL, LOT2_BORDER_TOTAL, LOT2_CANOPY_TOTAL } from './lot2-distribution'
import { PDF_B2_LOCAL, PDF_B2_ORIGIN, PDF_B2_BOTTOM } from './pdf-layout'

/** Bãi 2 dùng đường bao vector PDF, cùng tỷ lệ và chung ranh với Bãi 1.
 * 1.700 m² là nhãn trong bản gốc; diện tích đường bao được tính riêng.
 * Kích thước ô xe kế thừa dự án và chưa được xác nhận tại hiện trường.
 */

export const B2_AREA = 1700
export const B2_TARGET = 1200
export const B2_MID_TARGET = LOT2_MID_TOTAL
export const B2_EDGE_TARGET = LOT2_BORDER_TOTAL + LOT2_CANOPY_TOTAL

/** Vị trí Bãi 2 trong hệ toạ độ chung với Bãi 1 (gốc tại góc trên–trái Bãi 1). */
export const B2_OFFSET: Pt = PDF_B2_ORIGIN

/** Kích thước ô đỗ giữ nguyên như Bãi 1 — không thu nhỏ xe, không thu hẹp lối đi. */
export const B2_SPEC = {
  bayW: 0.56,
  bayL: 1.85,
  bikeW: 0.5,
  bikeL: 1.7,
  minAccess: 1.5,
  centralAisle: 1.5,
  entranceW: 1.5,
} as const

export const B2_DIM_MM = {
  bottom: 44751,
  right: 32750,
  leftSlant: 18250,
  leftBottom: 5851,
  gapToB1Top: 10329,
} as const

/** Ranh Bãi 2 theo vector PDF (y hướng xuống). */
export const B2_POLY: Pt[] = PDF_B2_LOCAL

export type B2Zone = 'mid' | 'edge' | 'canopy'

export interface B2Bike {
  id: string
  yard: 'B2'
  code: string
  zone: B2Zone
  group: string
  rowId: string
  index: number
  x: number
  y: number
  /** Góc xoay ký hiệu (0 = đầu hướng lên/bắc, 90 = sang phải, 180 = xuống, 270 = sang trái). */
  angle: number
  w: number
  h: number
}

export interface B2Row {
  id: string
  zone: B2Zone
  group: string
  label: string
  /** Vị trí trong bảng đếm. */
  order: number
  count: number
  capacity: number
  /** Chiều dài tuyến đặt xe (m). */
  length: number
  /** Tuyến trục của hàng: 2 đầu cho hàng thẳng, polyline cho hàng cong. */
  a: Pt
  b: Pt
  path?: Pt[]
  /** Véc-tơ đơn vị hướng đầu xe (và véc-tơ đuôi = ngược lại). */
  head: Pt
  angle: number
  /** Vùng dải đỗ thực dùng (đa giác) để vẽ. */
  strip: Pt[]
  stripParts?: Pt[][]
  bikeIds: string[]
  access: { status: 'ok' | 'no-aisle'; coverage: number; aisle?: string; aisleLabel?: string }
  outside: number
  outsideIds: string[]
  note?: string
}

export interface B2Aisle {
  id: string
  label: string
  kind: 'ring' | 'central' | 'cross' | 'entrance' | 'corner' | 'exit'
  poly: Pt[]
}

export interface B2Group {
  id: string
  label: string
  zone: B2Zone
  rowIds: string[]
}

export interface B2Issue {
  severity: 'error' | 'warn' | 'info'
  code: string
  title: string
  detail: string
}

export interface B2TableRow {
  id: string
  label: string
  zone: B2Zone
  group: string
  count: number
  capacity: number
  access: B2Row['access']['status']
  outside: number
  note?: string
}

export interface B2Model {
  poly: Pt[]
  area: number
  offset: Pt
  spec: typeof B2_SPEC
  rows: B2Row[]
  bikes: B2Bike[]
  aisles: B2Aisle[]
  groups: B2Group[]
  canopy: Rect & {
    depth: number
    rowIds: string[]
    /** Chiều sâu mái che cần cho 4 hàng + 2 lối nội bộ 1,2 m. */
    neededForAccess: number
    /** Phần diện tích mái che nằm ngoài ranh (m²). */
    overflowArea: number
    /** Mép dưới mái che vượt quá ranh đáy (m). */
    overflowDepth: number
  }
  entrance: { rect: Rect; width: number; provisional: boolean; label: string }
  exit: { x: number; y: number; width: number; provisional: boolean; label: string }
  stats: {
    total: number
    mid: number
    edge: number
    canopy: number
    outsideBikes: number
    outsideRows: number
    overlapPairs: number
    aisleBikes: number
    capacity: number
    clusters: number
  }
  table: B2TableRow[]
  issues: B2Issue[]
  notes: string[]
}

const EPS = 1e-9

/* ------------------------------------------------------------------ helpers */

export function polygonArea(pts: Pt[]): number {
  let a = 0
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]
    const q = pts[(i + 1) % pts.length]
    a += p.x * q.y - q.x * p.y
  }
  return Math.abs(a) / 2
}

export function pointInPoly(x: number, y: number, poly: Pt[]): boolean {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]
    const b = poly[j]
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside
  }
  return inside
}

/** Lệch một polyline sang phía trong ranh (theo pháp tuyến hướng vào trong kia). */
function offsetPolyline(pts: Pt[], d: number): Pt[] {
  const out: Pt[] = []
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]
    let tx: number
    let ty: number
    if (i === 0) {
      tx = pts[1].x - p.x
      ty = pts[1].y - p.y
    } else if (i === pts.length - 1) {
      tx = p.x - pts[i - 1].x
      ty = p.y - pts[i - 1].y
    } else {
      const t1x = p.x - pts[i - 1].x
      const t1y = p.y - pts[i - 1].y
      const t2x = pts[i + 1].x - p.x
      const t2y = pts[i + 1].y - p.y
      const l1 = Math.hypot(t1x, t1y) || 1
      const l2 = Math.hypot(t2x, t2y) || 1
      tx = t1x / l1 + t2x / l2
      ty = t1y / l1 + t2y / l2
    }
    const tl = Math.hypot(tx, ty) || 1
    tx /= tl
    ty /= tl
    let nx = -ty
    let ny = tx
    if (!pointInPoly(p.x + nx * (d + 0.05), p.y + ny * (d + 0.05), B2_POLY)) {
      nx = -nx
      ny = -ny
    }
    out.push({ x: p.x + nx * d, y: p.y + ny * d })
  }
  return out
}

function polylineLength(pts: Pt[]): number {
  let l = 0
  for (let i = 1; i < pts.length; i++) l += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y)
  return l
}

function alongPolyline(pts: Pt[], s: number): { x: number; y: number; tx: number; ty: number } {
  let acc = 0
  for (let i = 1; i < pts.length; i++) {
    const seg = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y)
    if (acc + seg >= s || i === pts.length - 1) {
      const f = seg > EPS ? Math.min(1, Math.max(0, (s - acc) / seg)) : 0
      return {
        x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * f,
        y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * f,
        tx: (pts[i].x - pts[i - 1].x) / (seg || 1),
        ty: (pts[i].y - pts[i - 1].y) / (seg || 1),
      }
    }
    acc += seg
  }
  return { x: pts[0].x, y: pts[0].y, tx: 1, ty: 0 }
}

function rectPoly(r: Rect): Pt[] {
  return [
    { x: r.x, y: r.y },
    { x: r.x + r.w, y: r.y },
    { x: r.x + r.w, y: r.y + r.h },
    { x: r.x, y: r.y + r.h },
  ]
}

/** Góc xoay cho ký hiệu xe (đầu xe hướng lên khi góc = 0). */
function angleOf(head: Pt): number {
  return (Math.atan2(head.x, -head.y) * 180) / Math.PI
}

/** Bốn góc hình chiếu xe (0,50 × 1,70 m), dài theo hướng đầu xe. */
function bikeCorners(x: number, y: number, angleDeg: number, halfW = B2_SPEC.bikeW / 2, halfL = B2_SPEC.bikeL / 2): Pt[] {
  const t = (angleDeg * Math.PI) / 180
  const ux = Math.sin(t)
  const uy = -Math.cos(t)
  const nx = -uy
  const ny = ux
  const out: Pt[] = []
  for (const [a, b] of [
    [halfL, halfW],
    [halfL, -halfW],
    [-halfL, -halfW],
    [-halfL, halfW],
  ]) {
    out.push({ x: x + ux * a + nx * b, y: y + uy * a + ny * b })
  }
  return out
}

function cornersInside(corners: Pt[]): boolean {
  for (const c of corners) if (!pointInPoly(c.x, c.y, B2_POLY)) return false
  return true
}

function quadAround(a: Pt, dir: Pt, halfDepth: number, s0: number, s1: number): Pt[] {
  // dir = hướng dọc tuyến (đơn vị); pháp tuyến = (-dir.y, dir.x)
  const nx = -dir.y
  const ny = dir.x
  return [
    { x: a.x + dir.x * s0 + nx * halfDepth, y: a.y + dir.y * s0 + ny * halfDepth },
    { x: a.x + dir.x * s0 - nx * halfDepth, y: a.y + dir.y * s0 - ny * halfDepth },
    { x: a.x + dir.x * s1 - nx * halfDepth, y: a.y + dir.y * s1 - ny * halfDepth },
    { x: a.x + dir.x * s1 + nx * halfDepth, y: a.y + dir.y * s1 + ny * halfDepth },
  ]
}

/* ------------------------------------------------------------------ builder */

interface RowSeed {
  id: string
  zone: B2Zone
  group: string
  label: string
  a?: Pt
  b?: Pt
  path?: Pt[]
  head?: Pt
  count: number
  length?: number
  note?: string
}

export function buildB2(): B2Model {
  const { bayW, bayL } = B2_SPEC
  const rows: B2Row[] = []
  const bikes: B2Bike[] = []
  const groups: B2Group[] = []

  /* ---------------- LỐI ĐI (khoảng trống thật) ---------------- */
  const aisles: B2Aisle[] = [
    {
      id: 'topLane',
      label: 'Lối bao trên (đi sang trái)',
      kind: 'ring',
      poly: [
        { x: 6.4, y: 5.1 },
        { x: 6.9, y: 2.2 },
        { x: 11.0, y: 2.04 },
        { x: 36.5, y: 3.79 },
        { x: 41.2, y: 5.1 },
      ],
    },
    { id: 'leftLane', label: 'Lối bao trái (đi xuống)', kind: 'ring', poly: rectPoly({ x: 6.4, y: 5.1, w: 1.5, h: 29.7 }) },
    { id: 'rightLane', label: 'Lối bao phải (đi lên)', kind: 'ring', poly: rectPoly({ x: 41.2, y: 5.1, w: 1.5, h: 29.7 }) },
    { id: 'bottomLane', label: 'Lối lưu thông dưới (đi sang phải, ra đường 30/4)', kind: 'ring', poly: rectPoly({ x: 0.35, y: 33.6, w: 44.7, h: 1.5 }) },
    { id: 'central', label: 'Lối đi giữa 1,5 m', kind: 'central', poly: rectPoly({ x: 6.4, y: 20.7, w: 36.0, h: 1.5 }) },
    { id: 'gap1', label: 'Lối ngang giữa cụm 1–2', kind: 'cross', poly: rectPoly({ x: 6.4, y: 8.8, w: 36.0, h: 1.5 }) },
    { id: 'gap2', label: 'Lối ngang giữa cụm 2–3', kind: 'cross', poly: rectPoly({ x: 6.4, y: 14.7, w: 36.0, h: 1.5 }) },
    { id: 'gap3', label: 'Lối ngang giữa cụm 3–4', kind: 'cross', poly: rectPoly({ x: 6.4, y: 25.9, w: 36.0, h: 1.5 }) },
    { id: 'entrance', label: 'Cửa vào mái che (khoảng hở thật)', kind: 'entrance', poly: rectPoly({ x: 9.05, y: 33.6, w: 1.5, h: 12.35 }) },
  ]

  aisles.push({id:'canopy-inner',label:'Lối trong mái · 1,5 m',kind:'cross',poly:rectPoly({x:.9,y:40.65,w:43.5,h:1.5})})

  aisles[0].poly=[...offsetPolyline([B2_POLY[1],B2_POLY[2]],1.94),...offsetPolyline([B2_POLY[1],B2_POLY[2]],3.44).reverse()]

  // Lối góc trên–phải: chạy theo cung bo, bắt đầu ngay sau hàng vát.
  const cutOnEdge=(a:Pt,b:Pt,y:number):Pt=>({x:a.x+(y-a.y)*(b.x-a.x)/(b.y-a.y),y})
  const arcSplit=cutOnEdge(B2_POLY[5],B2_POLY[6],8.2)
  const bevelCurve: Pt[] = [cutOnEdge(B2_POLY[3],B2_POLY[4],4.8),...B2_POLY.slice(4,9)]
  const bevelPath = offsetPolyline(bevelCurve, 0.98)
  const cornerOuter = offsetPolyline(bevelCurve, 1.93)
  aisles.push({
    id: 'cornerLane',
    label: 'Lối góc trên–phải (theo cung bo)',
    kind: 'corner',
    poly: [
      ...cornerOuter,
      { x: 44.52, y: 6.74 },
      { x: 42.4, y: 6.74 },
      { x: 41.35, y: 5.08 },
      { x: 40.76, y: 5.08 },
      { x: 38.82, y: 5.08 },
      { x: 37.44, y: 5.08 },
      { x: 37.44, y: 3.86 },
    ],
  })

  /* ---------------- HÀNG ĐỖ ---------------- */

  // Hàng viền trên: áp theo cạnh trên (xiên 3,9°), đầu xe hướng ra ranh, đuôi ra lối bao trên.
  {
    const topPath=offsetPolyline([B2_POLY[1],B2_POLY[2]],1.005)
    const a=topPath[0],b=topPath[1]
    const s0=0,s1=Math.hypot(b.x-a.x,b.y-a.y)
    const u={x:(b.x-a.x)/s1,y:(b.y-a.y)/s1},nIn={x:-u.y,y:u.x}
    rows.push(
      makeAxisRow({
        id: 'B2-TR',
        zone: 'edge',
        group: 'TR',
        label: 'Hàng viền trên (1 hàng, áp cạnh trên)',
        a,
        b,
        head: { x: -nIn.x, y: -nIn.y },
        count: LOT2_BORDER_COUNTS.TR,
        length: s1 - s0,
      }),
    )
  }

  // Hàng viền góc vát/cong trên–phải: 1 hàng
  rows.push(
    makePathRow({
      id: 'B2-BV',
      zone: 'edge',
      group: 'BV',
      label: 'Hàng góc vát/cong trên–phải (1 hàng)',
      path: bevelPath,
      count: LOT2_BORDER_COUNTS.BV,
      note: 'Cung bo vẽ lại bằng 4 đoạn vát theo nét ranh trên ảnh — tạm tính.',
    }),
  )

  // Hàng viền phải
  rows.push(
    makeAxisRow({
      id: 'B2-PR',
      zone: 'edge',
      group: 'PR',
      label: 'Hàng viền phải (1 hàng)',
      a: { x: 43.325, y: 6.8 },
      b: { x: 43.325, y: 33.6 },
      head: { x: 1, y: 0 },
      count: LOT2_BORDER_COUNTS.PR,
      length: 26.8,
    }),
  )

  // Hai đoạn hàng viền trái
  rows.push(
    makeAxisRow({
      id: 'B2-LT1',
      zone: 'edge',
      group: 'LT1',
      label: 'Hàng viền trái · đoạn trên (1 hàng)',
      a: { x: 5.475, y: 7.0 },
      b: { x: 5.475, y: 15.0 },
      head: { x: -1, y: 0 },
      count: LOT2_BORDER_COUNTS.LT1,
      length: 8.0,
    }),
  )
  rows.push(
    makeAxisRow({
      id: 'B2-LT2',
      zone: 'edge',
      group: 'LT2',
      label: 'Hàng viền trái · đoạn dưới (1 hàng)',
      a: { x: 5.475, y: 21.5 },
      b: { x: 5.475, y: 32.5 },
      head: { x: -1, y: 0 },
      count: LOT2_BORDER_COUNTS.LT2,
      length: 11.0,
    }),
  )

  // Dải ngang phía trên mái che: 1 hàng, ngắt tại cửa vào mái che (khoảng hở 2,2 m).
  rows.push(
    makeAxisRow({
      id: 'B2-MCL',
      zone: 'edge',
      group: 'MCL',
      label: 'Dải trên mái che · trái cửa (1 hàng)',
      a: { x: 0.35, y: 36.025 },
      b: { x: 9, y: 36.025 },
      head: { x: 0, y: 1 },
      count: LOT2_BORDER_COUNTS.MCL,
      length: 8.65,
    }),
  )
  rows.push(
    makeAxisRow({
      id: 'B2-MCR',
      zone: 'edge',
      group: 'MCR',
      label: 'Dải trên mái che · phải cửa (1 hàng)',
      a: { x: 10.5, y: 36.025 },
      b: { x: 44.2, y: 36.025 },
      head: { x: 0, y: 1 },
      count: LOT2_BORDER_COUNTS.MCR,
      length: 33.7,
    }),
  )

  /* ---------------- KHU GIỮA: 5 cụm theo phác thảo mới: 80 + 100 + 140 + 140 + 140 ---------------- */
  const clusterTops = [
    { id: 'C1', label: 'Cụm 1', yTop: 5.1, count: LOT2_MID_PER_ROW[0] },
    { id: 'C2', label: 'Cụm 2', yTop: 11.0, count: LOT2_MID_PER_ROW[1] },
    { id: 'C3', label: 'Cụm 3 · sát lối giữa', yTop: 17.0, count: LOT2_MID_PER_ROW[2] },
    { id: 'C4', label: 'Cụm 4 · dưới lối giữa', yTop: 22.2, count: LOT2_MID_PER_ROW[3] },
    { id: 'C5', label: 'Cụm 5', yTop: 28.0, count: LOT2_MID_PER_ROW[4] },
  ]
  for (const cl of clusterTops) {
    const rowA = `${cl.id}A`
    const rowB = `${cl.id}B`
    const upperZone = Number(cl.id.slice(1)) <= 3
    rows.push(
      makeAxisRow({
        id: `B2-${rowA}`,
        zone: 'mid',
        group: cl.id,
        label: `${cl.label} — hàng trên (đầu quay xuống)`,
        a: { x: 7.6, y: cl.yTop + 0.925 },
        b: { x: 7.6 + cl.count * bayW, y: cl.yTop + 0.925 },
        head: { x: 0, y: 1 },
        count: cl.count,
        length: cl.count * bayW,
      }),
    )
    rows.push(
      makeAxisRow({
        id: `B2-${rowB}`,
        zone: 'mid',
        group: cl.id,
        label: `${cl.label} — hàng dưới (đầu quay lên)`,
        a: { x: 7.6, y: cl.yTop + 2.775 },
        b: { x: 7.6 + cl.count * bayW, y: cl.yTop + 2.775 },
        head: { x: 0, y: -1 },
        count: cl.count,
        length: cl.count * bayW,
      }),
    )
    groups.push({
      id: cl.id,
      label: upperZone ? `${cl.id} · cụm trên` : `${cl.id} · cụm dưới`,
      zone: 'mid',
      rowIds: [`B2-${rowA}`, `B2-${rowB}`],
    })
  }

  /* ---------------- MÁI CHE: 4 hàng bên trong ---------------- */
  const canopyTop = 36.95
  const canopyDepth = 9.0
  const canopyRect: Rect = { x: 0.65, y: canopyTop, w: 43.6, h: canopyDepth }
  const canopyRowIds: string[] = []
  for (let k = 0; k < 4; k++) {
    const cy = canopyTop + [0.925, 2.775, 6.125, 7.975][k]
    const id = `B2-MC${k + 1}`
    canopyRowIds.push(id)
    rows.push(
      makeAxisRow({
        id,
        zone: 'canopy',
        group: 'MC',
        label: `Mái che · hàng ${k + 1} (${k === 0 ? 'trong cùng, sát dải trên' : k === 3 ? 'ngoài cùng, sát ranh đáy' : `giữa, thứ ${k + 1}`})`,
        a: { x: 0.9, y: cy },
        b: { x: 44.0, y: cy },
        head: { x: 0, y: k % 2 === 0 ? 1 : -1 },
        count: 80,
        length: 43.1,
      }),
    )
  }
  groups.push({
    id: 'MID',
    label: 'Khu giữa · 5 cụm: 106 + 126 + 140 + 140 + 140',
    zone: 'mid',
    rowIds: rows.filter((r) => r.zone === 'mid').map((r) => r.id),
  })
  groups.push({
    id: 'EDGE',
    label: 'Hàng viền · 1 hàng mỗi dải',
    zone: 'edge',
    rowIds: rows.filter((r) => r.zone === 'edge').map((r) => r.id),
  })
  groups.push({ id: 'MC', label: 'Mái che · 4 hàng', zone: 'canopy', rowIds: canopyRowIds })

  /* ---------------- KIỂM TRA: lối lấy xe, vượt ranh, chồng lấn, lấn lối ---------------- */
  const aisleHit = (x: number, y: number): B2Aisle | undefined => {
    for (const a of aisles) if (pointInPoly(x, y, a.poly)) return a
    return undefined
  }

  for (const row of rows) {
    const hitCount = new Map<string, number>()
    let ok = 0
    const N = 24
    for (let i = 0; i < N; i++) {
      const sPos = row.count > 0 ? (row.length - row.count * bayW) / 2 + ((i + 0.5) / N) * row.count * bayW : 0
      let cx: number
      let cy: number
      let tailX: number
      let tailY: number
      if (row.path) {
        const p = alongPolyline(row.path, ((i + .5) / N) * row.length)
        const outward = { x: p.ty, y: -p.tx }
        // hàng vát: đầu hướng ra ranh (outward), đuôi ngược lại
        cx = p.x
        cy = p.y
        tailX = cx - outward.x * (bayL / 2 + 0.35)
        tailY = cy - outward.y * (bayL / 2 + 0.35)
      } else {
        const dir = { x: (row.b.x - row.a.x) / row.length, y: (row.b.y - row.a.y) / row.length }
        cx = row.a.x + dir.x * sPos
        cy = row.a.y + dir.y * sPos
        tailX = cx - row.head.x * (bayL / 2 + 0.35)
        tailY = cy - row.head.y * (bayL / 2 + 0.35)
      }
      const a = aisleHit(tailX, tailY)
      if (a) {
        ok++
        hitCount.set(a.id, (hitCount.get(a.id) ?? 0) + 1)
      }
    }
    const coverage = ok / N
    let topId = ''
    let topN = 0
    for (const [id, n] of hitCount) if (n > topN) ((topId = id), (topN = n))
    const topAisle = aisles.find((a) => a.id === topId)
    row.access = coverage >= 0.6 ? { status: 'ok', coverage, aisle: topId, aisleLabel: topAisle?.label } : { status: 'no-aisle', coverage }
  }

  for (const b of bikes) {
    const row = rows.find((r) => r.id === b.rowId)!
    if (!cornersInside(bikeCorners(b.x, b.y, b.angle))) {
      row.outside++
      row.outsideIds.push(b.id)
    }
  }

  /* ---------------- CHỒNG LẤN (OBB gần nhau) + LẤN LỐI ---------------- */
  let overlapPairs = 0
  let aisleBikes = 0
  for (const b of bikes) {
    if (aisleCenterInside(b.x, b.y, aisles)) aisleBikes++
  }
  // kiểm tra chồng lấn giữa các hàng khác nhau bằng lưới không gian 1 m
  const grid = new Map<string, B2Bike[]>()
  for (const b of bikes) {
    const k = `${Math.floor(b.x)},${Math.floor(b.y)}`
    if (!grid.has(k)) grid.set(k, [])
    grid.get(k)!.push(b)
  }
  const seenPair = new Set<string>()
  for (const [k, list] of grid) {
    const [gx, gy] = k.split(',').map(Number)
    for (let dx = -2; dx <= 2; dx++)
      for (let dy = -2; dy <= 2; dy++) {
        const other = grid.get(`${gx + dx},${gy + dy}`)
        if (!other) continue
        for (const a of list) for (const o of other) {
          if (a.id >= o.id) continue
          // Kiểm tra cả cùng hàng để phát hiện xe bị dồn trùng ở cuối tuyến.
          const key = `${a.id}|${o.id}`
          if (seenPair.has(key)) continue
          if (Math.abs(a.x - o.x) > 2.2 || Math.abs(a.y - o.y) > 2.2) continue
          if (obbOverlap(a, o)) {
            seenPair.add(key)
            overlapPairs++
          }
        }
      }
  }

  /* ---------------- SỐ LIỆU TỔNG ---------------- */
  const total = bikes.length
  const mid = bikes.filter((b) => b.zone === 'mid').length
  const edge = bikes.filter((b) => b.zone === 'edge').length
  const canopy = bikes.filter((b) => b.zone === 'canopy').length
  const outsideBikes = bikes.filter((b) => !cornersInside(bikeCorners(b.x, b.y, b.angle))).length
  const capacity = rows.reduce((s, r) => s + r.capacity, 0)

  // Phần mái che nằm ngoài ranh (mẫu lưới 0,25 m)
  let overflowArea = 0
  let overflowDepth = 0
  {
    const step = 0.25
    for (let x = canopyRect.x + step / 2; x < canopyRect.x + canopyRect.w; x += step) {
      for (let y = canopyRect.y + step / 2; y < canopyRect.y + canopyRect.h; y += step) {
        if (!pointInPoly(x, y, B2_POLY)) overflowArea += step * step
      }
    }
    // mép dưới mái che vượt ranh nhiều nhất (tại vị trí x giữa)
    overflowDepth = Math.max(0, canopyRect.y + canopyRect.h - PDF_B2_BOTTOM)
  }

  const area = polygonArea(B2_POLY)
  const outsideRows = rows.filter((r) => r.outside > 0)

  /* ---------------- BẢNG ĐẾM ---------------- */
  const table: B2TableRow[] = []
  for (const cl of clusterTops) {
    const rA = rows.find((r) => r.id === `B2-${cl.id}A`)!
    const rB = rows.find((r) => r.id === `B2-${cl.id}B`)!
    table.push({
      id: cl.id,
      label: cl.label.replace(/ · .*$/, ''),
      zone: 'mid',
      group: cl.id,
      count: rA.count + rB.count,
      capacity: rA.capacity + rB.capacity,
      access: rA.access.status === 'ok' && rB.access.status === 'ok' ? 'ok' : 'no-aisle',
      outside: 0,
      note: `2 hàng × ${rA.count}`,
    })
  }
  for (const r of rows.filter((x) => x.zone === 'edge')) {
    table.push({ id: r.id.replace('B2-', ''), label: r.label, zone: 'edge', group: r.group, count: r.count, capacity: r.capacity, access: r.access.status, outside: r.outside, note: r.note })
  }
  for (const r of rows.filter((x) => x.zone === 'canopy')) {
    table.push({ id: r.id.replace('B2-', ''), label: r.label, zone: 'canopy', group: 'MC', count: r.count, capacity: r.capacity, access: r.access.status, outside: r.outside })
  }

  /* ---------------- VƯỚNG MẮC ---------------- */
  const issues: B2Issue[] = []
  issues.push({
    severity: outsideBikes > 0 || overflowArea > 0 ? 'error' : 'info',
    code: 'overflow',
    title: outsideBikes || overflowArea ? `Kiểm tra ranh: ${outsideBikes} xe ngoài ranh` : 'Không có xe hoặc mái che vượt ranh bãi 2',
    detail: `Kiểm tra theo đường bao vector PDF: ${outsideBikes} xe ngoài ranh; phần mái ngoài ranh khoảng ${fmt2(overflowArea)} m². Không thay đổi đường bao để khớp số lượng xe.`,
  })
  if (outsideBikes > 0) {
    const outList = rows.filter((r) => r.outside > 0).map((r) => `${r.id.replace('B2-', '')}: ${r.outside} xe`).join(' · ')
    issues.push({ severity: 'error', code: 'overflow-rows', title: 'Hàng vượt ranh', detail: outList })
  }
  const blocked = rows.filter((r) => r.access.status !== 'ok')
  if (blocked.length > 0) {
    issues.push({
      severity: 'error',
      code: 'retrieval',
      title: `${blocked.length} hàng không có lối lấy xe (${blocked.reduce((s, r) => s + r.count, 0)} xe)`,
      detail: `Các hàng ${blocked.map(r=>r.id.replace('B2-','')).join(', ')} chưa đạt kiểm tra lối kề đuôi theo ngưỡng ${fmt2(B2_SPEC.minAccess)} m. Lối giữa mái rộng 1,5 m; các hàng sát mép cần xử lý tiếp đường lấy xe.`,
    })
  }
  if (overlapPairs > 0) issues.push({ severity: 'error', code: 'overlap', title: `${overlapPairs} cặp xe chồng lấn`, detail: 'Kiểm tra hộp bao xoay (OBB), gồm cả các xe cùng hàng.' })
  if (aisleBikes > 0) issues.push({ severity: 'error', code: 'aisle', title: `${aisleBikes} xe lấn vào lối đi`, detail: 'Tâm xe nằm trong vùng lối đi.' })
  issues.push({
    severity: 'warn',
    code: 'gate',
    title: 'Cổng chung vào–ra · mỗi làn 1,5 m',
    detail: 'Một cổng chung cạnh phải phía dưới, ngay trên mái che. Vào rẽ lên, ra theo lối ngang dưới; hai làn thông thủy 1,5 m. Cửa mái che lệch trái là cửa nội bộ riêng.',
  })
  issues.push({
    severity: 'info',
    code: 'provisional',
    title: 'Hình ranh và một số kích thước là tạm tính',
    detail: 'Hai đường bao dùng chung nét vector PDF và cùng tỷ lệ theo cạnh đáy 44,751 m. Diện tích đường bao khác nhãn 1.700 m²; cần xác nhận, không ép đường bao theo nhãn.',
  })

  const notes = [
    'Ranh hai bãi lấy cùng nét vector PDF, dùng chung điểm đầu–gãy–cuối của cạnh phân chia. Không dùng 10,329 m làm khe hở giữa hai bãi.',
    'Tỷ lệ theo cạnh đáy bãi 2: 44,751 m. Diện tích tính từ đường bao khác nhãn 1.700 m², cần đối chiếu CAD/khảo sát; không ép đường bao để khớp diện tích.',
    'Bãi 1 giữ dữ liệu 850 xe; lớp tổng thể chuyển vị trí theo ranh PDF. Các khoảng hở sau chuyển vị trí cần kiểm tra lại.',
    'Mái che bãi 2: 4 hàng, mỗi hàng 75 xe; một lối giữa 1,5 m. Hai hàng sát mép mái chưa xác nhận được đường lấy xe độc lập.',
    'Cổng chung cạnh phải dưới: vào 1,5 m và ra 1,5 m. Cửa mái che lệch trái là cửa riêng bên trong.',
  ]

  return {
    poly: B2_POLY,
    area,
    offset: B2_OFFSET,
    spec: B2_SPEC,
    rows,
    bikes,
    aisles,
    groups,
    canopy: {
      ...canopyRect,
      depth: canopyDepth,
      rowIds: canopyRowIds,
      neededForAccess: 4 * 1.85 + 2 * 1.2,
      overflowArea,
      overflowDepth,
    },
    entrance: {
      rect: { x: 9.05, y: 33.6, w: 1.5, h: 12.35 },
      width: 1.5,
      provisional: true,
      label: 'CỬA VÀO MÁI CHE (1,5 m)',
    },
    exit: { x: 46.35, y: 34.2, width: 3, provisional: false, label: 'CỔNG CHUNG · VÀO 1,5 m / RA 1,5 m' },
    stats: {
      total,
      mid,
      edge,
      canopy,
      outsideBikes,
      outsideRows: outsideRows.length,
      overlapPairs,
      aisleBikes,
      capacity,
      clusters: clusterTops.length,
    },
    table,
    issues,
    notes,
  }

  /* ---------------- row factories (dùng closure để đẩy dữ liệu) ---------------- */

  function makeAxisRow(seed: RowSeed): B2Row {
    const cut=(a:Pt,b:Pt,y:number):Pt=>({x:a.x+(y-a.y)*(b.x-a.x)/(b.y-a.y),y})
    let path:Pt[]|undefined
    if(seed.id==='B2-PR') path=offsetPolyline([cut(B2_POLY[8],B2_POLY[9],15.65),cut(B2_POLY[8],B2_POLY[9],33.2)],1.005)
    if(seed.id==='B2-LT1') path=offsetPolyline([cut(B2_POLY[0],B2_POLY[11],23.4),B2_POLY[0]],1.005)
    if(seed.id==='B2-LT2') path=offsetPolyline([cut(B2_POLY[0],B2_POLY[11],33.55),cut(B2_POLY[0],B2_POLY[11],25.1)],1.005)
    return finishRow(path?{...seed,path,a:undefined,b:undefined,length:undefined}:{ ...seed, path: undefined })
  }

  function makePathRow(seed: RowSeed): B2Row {
    return finishRow(seed)
  }

  function finishRow(seed: RowSeed): B2Row {
    const id = seed.id
    const count = seed.count
    const length = seed.path ? polylineLength(seed.path) : (seed.length ?? 0)
    const used = count * bayW
    const offset = Math.max(0, (length - used) / 2)
    const list: B2Bike[] = []
    const bikeIds: string[] = []
    let strip: Pt[] = []
    let angle = seed.head ? angleOf(seed.head) : 0

    if (seed.path) {
      const path = seed.path
      for (let i = 0; i < count; i++) {
        const s = offset + (i + 0.5) * bayW
        const p = alongPolyline(path, (i + .5) * length / count)
        const head = { x: p.ty, y: -p.tx }
        angle = angleOf(head)
        const code = String(i + 1).padStart(2, '0')
        const bikeId = `${id}-${code}`
        bikeIds.push(bikeId)
        list.push({ id: bikeId, yard: 'B2', code, zone: seed.zone, group: seed.group, rowId: id, index: i, x: p.x, y: p.y, angle, w: B2_SPEC.bikeW, h: B2_SPEC.bikeL })
      }
      const s0 = 0
      const s1 = length
      const steps = 8
      // dải đỗ theo tuyến cong: lấy dải ngoài và dải trong
      const outerPts: Pt[] = []
      const innerPts: Pt[] = []
      for (let i = 0; i <= steps; i++) {
        const s = s0 + ((s1 - s0) * i) / steps
        const p = alongPolyline(path, s)
        const ox = p.ty
        const oy = -p.tx
        outerPts.push({ x: p.x + ox * (bayL / 2), y: p.y + oy * (bayL / 2) })
        innerPts.push({ x: p.x - ox * (bayL / 2), y: p.y - oy * (bayL / 2) })
      }
      strip = [...outerPts, ...innerPts.reverse()]
    } else {
      const a0 = seed.a ?? { x: 0, y: 0 }
      const b0 = seed.b ?? a0
      const dx = b0.x - a0.x
      const dy = b0.y - a0.y
      const len = Math.hypot(dx, dy) || 1
      const dir = { x: dx / len, y: dy / len }
      for (let i = 0; i < count; i++) {
        const sPos = offset + (i + 0.5) * bayW
        const code = String(i + 1).padStart(2, '0')
        const bikeId = `${id}-${code}`
        bikeIds.push(bikeId)
        list.push({
          id: bikeId,
          yard: 'B2',
          code,
          zone: seed.zone,
          group: seed.group,
          rowId: id,
          index: i,
          x: a0.x + dir.x * sPos,
          y: a0.y + dir.y * sPos,
          angle,
          w: B2_SPEC.bikeW,
          h: B2_SPEC.bikeL,
        })
      }
      strip = quadAround(a0, dir, bayL / 2, offset, offset + used)
    }

    let stripParts:Pt[][]|undefined
    if(seed.zone==='canopy'){
      for(let i=0;i<list.length;i++)list[i].x=i<16?.65+(i+.5)*bayW:10.55+(i-16+.5)*bayW
      const cy=list[0]?.y??0
      stripParts=[rectPoly({x:.65,y:cy-bayL/2,w:16*bayW,h:bayL}),rectPoly({x:10.55,y:cy-bayL/2,w:64*bayW,h:bayL})]
    }

    const aRow = seed.a ?? seed.path?.[0] ?? { x: 0, y: 0 }
    const bRow = seed.b ?? seed.path?.[seed.path.length - 1] ?? aRow
    const row: B2Row = {
      id,
      zone: seed.zone,
      group: seed.group,
      label: seed.label,
      order: rows.length,
      count,
      capacity: Math.max(0, Math.floor(length / bayW + 1e-9)),
      length,
      a: aRow,
      b: bRow,
      path: seed.path,
      head: seed.head ?? { x: 0, y: -1 },
      angle,
      strip,
      stripParts,
      bikeIds,
      access: { status: 'no-aisle', coverage: 0 },
      outside: 0,
      outsideIds: [],
      note: seed.note,
    }
    bikes.push(...list)
    return row
  }
}

function aisleCenterInside(x: number, y: number, aisles: B2Aisle[]): boolean {
  for (const a of aisles) if (pointInPoly(x, y, a.poly)) return true
  return false
}

/** Hai hộp bao xe (0,50 × 1,70 m, có xoay) có chồng nhau (SAT). */
function obbOverlap(a: B2Bike, b: B2Bike): boolean {
  const ca = bikeCorners(a.x, a.y, a.angle)
  const cb = bikeCorners(b.x, b.y, b.angle)
  for (const poly of [ca, cb]) {
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i]
      const q = poly[(i + 1) % poly.length]
      const nx = -(q.y - p.y)
      const ny = q.x - p.x
      let aMin = Infinity
      let aMax = -Infinity
      let bMin = Infinity
      let bMax = -Infinity
      for (const v of ca) {
        const d = v.x * nx + v.y * ny
        if (d < aMin) aMin = d
        if (d > aMax) aMax = d
      }
      for (const v of cb) {
        const d = v.x * nx + v.y * ny
        if (d < bMin) bMin = d
        if (d > bMax) bMax = d
      }
      if (aMax <= bMin + 1e-6 || bMax <= aMin + 1e-6) return false
    }
  }
  return true
}

function fmt2(v: number): string {
  return v.toFixed(2).replace('.', ',')
}

export const B2_ZONE_NAME: Record<B2Zone, string> = {
  mid: 'Khu giữa',
  edge: 'Hàng viền',
  canopy: 'Mái che',
}

export const B2_BOUNDARY_NOTES: { item: string; value: string; source: string; provisional: boolean }[] = [
  { item: 'Cạnh đáy', value: '44,751 m', source: 'kích thước 44751 trên bản vẽ', provisional: false },
  { item: 'Cạnh phải', value: '32,750 m', source: 'kích thước 32750 trên bản vẽ', provisional: false },
  { item: 'Đoạn đứng cạnh trái (dưới)', value: '5,851 m', source: 'kích thước 5851 trên bản vẽ', provisional: false },
  { item: 'Cạnh trái xiên + cạnh trên + cung trên–phải', value: 'theo đường bao vector PDF', source: 'diện tích tính từ đường bao khác nhãn 1.700 m²', provisional: true },
  { item: 'Cạnh chung hai bãi', value: 'chung điểm đầu, điểm gãy và điểm đáy', source: 'nét đỏ/xanh vector PDF; 10,329 m không phải khe giữa hai bãi', provisional: false },
  { item: 'Cạnh trái 18,250 m', value: 'chưa gán được vị trí', source: 'kích thước 18250 trên ảnh — thiếu mốc', provisional: true },
  { item: 'Phạm vi mái che', value: '43,6 × 9,00 m, 4 hàng; cần kiểm tra lối lấy xe', source: 'đo theo ảnh — chưa có kích thước gốc', provisional: true },
  { item: 'Cửa vào mái che', value: '1,50 m, lệch trái (x=9,05–10,55 m)', source: 'ô đánh dấu trên ảnh', provisional: true },
  { item: 'Lối ra đáy phải (đường 30/4)', value: '1,50 m mỗi làn', source: 'mũi tên đỏ trên ảnh', provisional: true },
  { item: 'Cổng chung vào–ra', value: '2 làn × 1,50 m', source: 'xác nhận người dùng: cạnh phải dưới, ngay trên mái che', provisional: false },
]
