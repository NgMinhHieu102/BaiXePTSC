import type { PlanModel, Pt, Rect } from './types'

/** Chiều dài cạnh vát đo trên bản vẽ (m). Không phải bề rộng thông thủy cửa cổng. */
export const LOT_BEVEL_LEN = 5.784
/** Bề rộng trụ khung cổng chính ở mỗi đầu khoảng mở (m). */
export const MAIN_GATE_POST = 0.25
/** Khe an toàn tối thiểu giữa khoảng mở cổng và hai đầu cạnh vát (m). */
export const MAIN_GATE_END_GAP = 0.3

export type LotEdgeKind = 'top' | 'bevel' | 'right' | 'bottom' | 'left'

export interface BevelFrame {
  length: number
  a: Pt
  b: Pt
  /** Vectơ đơn vị A → B dọc cạnh vát. */
  u: Pt
  /** Pháp tuyến đơn vị hướng vào khu / hướng ra ngoài. */
  inward: Pt
  outward: Pt
  /** Góc của cạnh vát A → B (radian, hệ y hướng xuống). */
  angle: number
  /** Điểm trên cạnh vát: s dọc cạnh từ A, t vuông góc vào trong khu. */
  at: (s: number, t?: number) => Pt
  /** Tham số s, t của một điểm so với cạnh vát. */
  sOf: (p: Pt) => number
  tOf: (p: Pt) => number
}

/**
 * Cạnh vát góc trên–phải: nối điểm kết thúc cạnh trên với điểm bắt đầu cạnh
 * phải, nằm ngay phía trên bồn hoa phải. Điểm cuối B nằm trên cạnh phải tại
 * đúng cao độ đỉnh lối bao trên (bồn hoa phải bắt đầu từ đó).
 */
export function bevelFrame(W: number, endY: number, length: number = LOT_BEVEL_LEN): BevelFrame {
  const dy = Math.max(0.5, Math.min(endY, length - 0.5))
  const dx = Math.sqrt(Math.max(0, length * length - dy * dy))
  const a: Pt = { x: W - dx, y: 0 }
  const b: Pt = { x: W, y: dy }
  const u: Pt = { x: dx / length, y: dy / length }
  const inward: Pt = { x: -u.y, y: u.x }
  const outward: Pt = { x: u.y, y: -u.x }
  return {
    length,
    a,
    b,
    u,
    inward,
    outward,
    angle: Math.atan2(u.y, u.x),
    at: (s, t = 0) => ({ x: a.x + u.x * s + inward.x * t, y: a.y + u.y * s + inward.y * t }),
    sOf: (p) => (p.x - a.x) * u.x + (p.y - a.y) * u.y,
    tOf: (p) => (p.x - a.x) * inward.x + (p.y - a.y) * inward.y,
  }
}

export interface LotEdge {
  index: number
  kind: LotEdgeKind
  a: Pt
  b: Pt
  length: number
  u: Pt
}

export interface LotShape {
  points: Pt[]
  edges: LotEdge[]
  bevel: BevelFrame
  width: number
  height: number
  /** Diện tích đa giác (m²). */
  area: number
  /** Phần diện tích bị vát khỏi hình chữ nhật bao (m²). */
  bevelCutArea: number
}

const EDGE_KINDS: LotEdgeKind[] = ['top', 'bevel', 'right', 'bottom', 'left']

/**
 * Ranh khu: hình chữ nhật vát góc trên–phải bằng cạnh vát đúng chiều dài đo
 * trên bản vẽ (5,784 m). Chiều sâu suy ra để tổng diện tích đa giác đúng bằng
 * diện tích khu 1.524 m² — không dựng lại hình dạng chỉ từ diện tích.
 */
export function lotShape(model: PlanModel): LotShape {
  const W = Math.max(1, model.W)
  const bevel = bevelFrame(W, model.marks.yBevelEnd)
  const dx = W - bevel.a.x
  const dy = bevel.b.y
  const cut = 0.5 * dx * dy
  const area = Math.max(1, model.params.lotArea)
  const height = (area + cut) / W
  const points: Pt[] = [
    { x: 0, y: 0 },
    { x: bevel.a.x, y: 0 },
    { x: W, y: dy },
    { x: W, y: height },
    { x: 0, y: height },
  ]
  const edges: LotEdge[] = points.map((p, i) => {
    const q = points[(i + 1) % points.length]
    const length = Math.hypot(q.x - p.x, q.y - p.y) || 1
    return { index: i, kind: EDGE_KINDS[i], a: p, b: q, length, u: { x: (q.x - p.x) / length, y: (q.y - p.y) / length } }
  })
  return { points, edges, bevel, width: W, height, area: Math.abs(polygonArea(points)), bevelCutArea: cut }
}

export function polygonArea(pts: Pt[]): number {
  let a = 0
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]
    const q = pts[(i + 1) % pts.length]
    a += p.x * q.y - q.x * p.y
  }
  return a / 2
}

export function pointInPolygon(x: number, y: number, pts: Pt[]): boolean {
  let inside = false
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i]
    const b = pts[j]
    const crosses = a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x
    if (crosses) inside = !inside
  }
  return inside
}

export function rectPoly(r: Rect): Pt[] {
  return [
    { x: r.x, y: r.y },
    { x: r.x + r.w, y: r.y },
    { x: r.x + r.w, y: r.y + r.h },
    { x: r.x, y: r.y + r.h },
  ]
}

export function postPoly(p: { x: number; y: number; w: number; d: number; angle: number }): Pt[] {
  const c = Math.cos(p.angle)
  const s = Math.sin(p.angle)
  const ex = { x: c * (p.w / 2), y: s * (p.w / 2) }
  const ey = { x: -s * (p.d / 2), y: c * (p.d / 2) }
  return [
    { x: p.x - ex.x - ey.x, y: p.y - ex.y - ey.y },
    { x: p.x + ex.x - ey.x, y: p.y + ex.y - ey.y },
    { x: p.x + ex.x + ey.x, y: p.y + ex.y + ey.y },
    { x: p.x - ex.x + ey.x, y: p.y - ex.y + ey.y },
  ]
}

/** Hai đa giác lồi có phần diện tích chung (chạm cạnh không tính là chồng). */
export function convexOverlap(a: Pt[], b: Pt[], eps = 1e-6): boolean {
  for (const poly of [a, b]) {
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i]
      const q = poly[(i + 1) % poly.length]
      const nx = -(q.y - p.y)
      const ny = q.x - p.x
      let aMin = Infinity
      let aMax = -Infinity
      for (const v of a) {
        const d = v.x * nx + v.y * ny
        aMin = Math.min(aMin, d)
        aMax = Math.max(aMax, d)
      }
      let bMin = Infinity
      let bMax = -Infinity
      for (const v of b) {
        const d = v.x * nx + v.y * ny
        bMin = Math.min(bMin, d)
        bMax = Math.max(bMax, d)
      }
      if (aMax <= bMin + eps || bMax <= aMin + eps) return false
    }
  }
  return true
}

/** Đoạn thẳng có đi vào phần trong của đa giác không. */
export function segmentHitsPoly(a: Pt, b: Pt, poly: Pt[]): boolean {
  if (pointInPolygon((a.x + b.x) / 2, (a.y + b.y) / 2, poly)) return true
  for (let i = 0; i < poly.length; i++) {
    const c = poly[i]
    const d = poly[(i + 1) % poly.length]
    if (segmentsCross(a, b, c, d)) return true
  }
  return false
}

function segmentsCross(a: Pt, b: Pt, c: Pt, d: Pt): boolean {
  const d1 = cross(c, d, a)
  const d2 = cross(c, d, b)
  const d3 = cross(a, b, c)
  const d4 = cross(a, b, d)
  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return true
  const onSeg = (p: Pt, q: Pt, r: Pt) =>
    Math.min(p.x, q.x) - 1e-9 <= r.x && r.x <= Math.max(p.x, q.x) + 1e-9 && Math.min(p.y, q.y) - 1e-9 <= r.y && r.y <= Math.max(p.y, q.y) + 1e-9
  if (Math.abs(d1) < 1e-9 && onSeg(c, d, a)) return true
  if (Math.abs(d2) < 1e-9 && onSeg(c, d, b)) return true
  if (Math.abs(d3) < 1e-9 && onSeg(a, b, c)) return true
  if (Math.abs(d4) < 1e-9 && onSeg(a, b, d)) return true
  return false
}

function cross(o: Pt, a: Pt, b: Pt): number {
  return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x)
}

export interface LotOverflow {
  bikeIds: string[]
  planterOutsideArea: number
}

/** Xe / bồn hoa nằm ngoài ranh đa giác — báo trung thực, không cắt hình. */
export function lotOverflow(model: PlanModel, shape: LotShape): LotOverflow {
  const bikeIds: string[] = []
  for (const b of model.bikes) {
    const corners: [number, number][] = [
      [b.x - b.w / 2, b.y - b.h / 2],
      [b.x + b.w / 2, b.y - b.h / 2],
      [b.x - b.w / 2, b.y + b.h / 2],
      [b.x + b.w / 2, b.y + b.h / 2],
    ]
    if (corners.some(([x, y]) => !pointInPolygon(x, y, shape.points))) bikeIds.push(b.id)
  }

  const step = 0.25
  let planterOutsideArea = 0
  for (const pl of model.planters) {
    const r = pl.rect
    for (let x = r.x + step / 2; x < r.x + r.w; x += step) {
      for (let y = r.y + step / 2; y < r.y + r.h; y += step) {
        if (!pointInPolygon(x, y, shape.points)) planterOutsideArea += step * step
      }
    }
  }
  return { bikeIds, planterOutsideArea }
}

export interface EdgeRun {
  x0: number
  y0: number
  x1: number
  y1: number
  /** Cạnh ranh: 0 trên, 1 vát, 2 phải, 3 đáy, 4 trái. */
  edge: number
  kind: LotEdgeKind
}

/** Các khoảng mở thật trên ranh (mét dọc theo cạnh, tính từ đầu cạnh). */
function openingIntervals(edge: LotEdge, model: PlanModel): [number, number][] {
  const out: [number, number][] = []
  const along = (p: Pt) => (p.x - edge.a.x) * edge.u.x + (p.y - edge.a.y) * edge.u.y
  const main = model.gates.find((g) => g.id === 'main')
  if (edge.kind === 'bevel' && main?.opening) {
    const pad = main.posts && main.posts.length === 2 ? Math.max(...main.posts.map((p) => p.w)) : 0
    out.push([along(main.opening.a) - pad, along(main.opening.b) + pad])
  }
  if (edge.kind === 'left') {
    for (const g of model.gates) {
      if (g.side !== 'left') continue
      const t0 = along({ x: 0, y: g.rect.y })
      const t1 = along({ x: 0, y: g.rect.y + g.rect.h })
      out.push([Math.min(t0, t1), Math.max(t0, t1)])
    }
  }
  return out
}

/**
 * Các đoạn viền (hàng rào / bó vỉa) của ranh khu, đã bỏ các khoảng mở thật:
 * cổng chính trên cạnh vát, cổng sau và lối vào nhà thi đấu trên cạnh trái.
 * Cạnh đáy không có cổng.
 */
export function lotRuns(model: PlanModel, shape: LotShape): EdgeRun[] {
  const runs: EdgeRun[] = []
  for (const edge of shape.edges) {
    const gaps = openingIntervals(edge, model)
      .map(([t0, t1]) => [Math.max(0, Math.min(edge.length, t0)), Math.max(0, Math.min(edge.length, t1))] as [number, number])
      .filter(([t0, t1]) => t1 - t0 > 1e-6)
      .sort((p, q) => p[0] - q[0])
    const pointAt = (t: number): Pt => ({ x: edge.a.x + edge.u.x * t, y: edge.a.y + edge.u.y * t })
    const push = (t0: number, t1: number) => {
      if (t1 - t0 < 0.02) return
      const p0 = pointAt(t0)
      const p1 = pointAt(t1)
      runs.push({ x0: p0.x, y0: p0.y, x1: p1.x, y1: p1.y, edge: edge.index, kind: edge.kind })
    }
    let cursor = 0
    for (const [g0, g1] of gaps) {
      if (g0 > cursor) push(cursor, g0)
      cursor = Math.max(cursor, g1)
    }
    if (cursor < edge.length) push(cursor, edge.length)
  }
  return runs
}
