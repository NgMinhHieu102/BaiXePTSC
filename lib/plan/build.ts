import { bevelFrame, convexOverlap, LOT_BEVEL_LEN, MAIN_GATE_END_GAP, MAIN_GATE_POST, rectPoly } from './lot'
import type {
  Aisle,
  Bike,
  Facing,
  Gate,
  GatePost,
  Group,
  Lane,
  PlanModel,
  PlanParams,
  Planter,
  Pt,
  Rect,
  Row,
  RowAccess,
  RowRetrieval,
  ZoneId,
} from './types'

const EPS = 1e-6

const ANGLE: Record<Facing, number> = { up: 0, right: 90, down: 180, left: 270 }

/** Chiều dài lối dẫn cổng sau, tính từ ranh trái ra phía nhà thi đấu (m). */
export const REAR_APPROACH_LEN = 4
/** Bề rộng cổng sau nhỏ nhất cho phép chỉnh (m). */
export const REAR_GATE_MIN = 0.6
/** Bề dày khung cổng sau vẽ trên mặt bằng (m). */
const REAR_GATE_DEPTH = 0.4

function makeRow(
  p: PlanParams,
  seed: { id: string; zone: ZoneId; group: string; label: string; facing: Facing; span: number; rect: Rect },
): { row: Row; bikes: Bike[] } {
  const { id, zone, group, label, facing, span, rect } = seed
  const orient: 'v' | 'h' = facing === 'up' || facing === 'down' ? 'v' : 'h'
  const capacity = Math.max(0, Math.floor(span / p.bayW + 1e-9))
  const explicit = p.counts[id]
  // Hàng không có số cụ thể là 0 xe — cố ý không lấy sức chứa tối đa theo chiều dài.
  const count = typeof explicit === 'number' && Number.isFinite(explicit) ? Math.max(0, Math.floor(explicit)) : 0
  const offset = (span - count * p.bayW) / 2
  const bikes: Bike[] = []
  const bikeIds: string[] = []
  for (let i = 0; i < count; i++) {
    const along = offset + (i + 0.5) * p.bayW
    const x = orient === 'v' ? rect.x + along : rect.x + rect.w / 2
    const y = orient === 'v' ? rect.y + rect.h / 2 : rect.y + along
    const code = String(i + 1).padStart(2, '0')
    const bikeId = `${id}-${code}`
    bikeIds.push(bikeId)
    bikes.push({
      id: bikeId,
      code,
      zone,
      group,
      rowId: id,
      index: i,
      x,
      y,
      angle: ANGLE[facing],
      facing,
      w: orient === 'v' ? p.bikeW : p.bikeL,
      h: orient === 'v' ? p.bikeL : p.bikeW,
    })
  }
  return {
    row: { id, zone, group, label, facing, orient, rect, span, capacity, count, access: { status: 'blocked' }, retrieval: { status: 'no-aisle' }, bikeIds },
    bikes,
  }
}

/**
 * Dựng toàn bộ mặt bằng từ tham số. Hệ toạ độ: mét, gốc ở góc trên–trái khu,
 * x sang phải (đông), y xuống dưới (nam). Mọi đối tượng xe đều được sinh bằng
 * vòng lặp từ dữ liệu hàng — không có tổng số nào được ghi tay.
 */
export function buildModel(p: PlanParams): PlanModel {
  const columns = Math.max(1, Math.min(2, Math.round(p.midColumns)))
  const stacksPerSide = Math.max(1, Math.round(4 / columns))
  const rowW = p.midPerRow * p.bayW
  const gap = columns > 1 ? p.aisleInter : 0
  const blockW = columns * rowW + (columns - 1) * gap
  const band = p.planter + 2 * p.bayL

  // --- mốc x
  const xLB1 = band
  const xAL0 = xLB1
  const xAL1 = xAL0 + p.aisleSide
  const xM0 = xAL1
  const xM1 = xM0 + blockW
  const xAR0 = xM1
  const xAR1 = xAR0 + p.aisleRight
  const xR0 = xAR1
  const xR1 = xR0 + 2 * p.bayL
  const W = xR1 + p.planter

  // --- mốc y
  const yTop1 = 2 * p.bayL
  const yAT1 = yTop1 + p.aisleTop
  const yM0 = yAT1
  const stackD = 2 * p.bayL
  const sideLen = stacksPerSide * stackD + (stacksPerSide - 1) * p.aisleInter
  const yE0 = yM0 + sideLen
  const yE1 = yE0 + p.aisleEntrance
  const yM1 = yE1 + sideLen
  const yAB0 = yM1
  const yAB1 = yM1 + p.aisleBottom
  const yC0 = yAB1
  const canopyRows = p.canopyRows >= 3 ? 3 : 2
  const canopyDepth = canopyRows * p.bayL + p.aisleCanopy
  const H = yC0 + canopyDepth
  const canopyAisleY = yC0 + (canopyRows >= 3 ? 2 : 1) * p.bayL

  // --- CẠNH VÁT 5,784 m + CỔNG CHÍNH (góc trên–phải, ngay trên bồn hoa phải)
  // Cạnh vát nối điểm kết thúc cạnh trên (y = 0) với điểm bắt đầu cạnh phải
  // (y = đỉnh lối bao trên, nơi bồn hoa phải bắt đầu). Cổng mở đúng trên đoạn
  // này; khung cổng xoay theo hướng cạnh vát.
  const yBevelEnd = yTop1
  const bevel = bevelFrame(W, yBevelEnd, LOT_BEVEL_LEN)
  const laneW = Math.max(0.6, Math.min(p.gateLane, (bevel.length - 2 * MAIN_GATE_POST - 2 * MAIN_GATE_END_GAP + 0.1) / 2))
  const postW = MAIN_GATE_POST
  const gateS0 = (bevel.length - 2 * laneW) / 2
  const sOut0 = gateS0
  const sOut1 = sOut0 + laneW
  const sIn0 = sOut1
  const sIn1 = sIn0 + laneW
  const pAt = (s: number, t = 0): Pt => bevel.at(s, t)
  // t (vuông góc, hướng vào khu) của điểm trên đường L(s) tại cao độ y
  const tAtY = (s: number, y: number) => (y - s * bevel.u.y) / bevel.u.x
  // y tại đó đường L(s) cắt đường thẳng đứng x = const
  const yAtX = (s: number, x: number) => (s - (x - bevel.a.x) * bevel.u.x) / bevel.u.y

  // --- hàng viền trên dừng trước làn RA; hàng viền phải bắt đầu dưới làn VÀO
  const xLaneOutAtTop = bevel.a.x + (sOut0 - yTop1 * bevel.u.y) / bevel.u.x
  const xTopEnd = Math.max(p.bayW, Math.floor((xLaneOutAtTop - 0.25) / p.bayW + 1e-9) * p.bayW)

  const yInRight = yAtX(sIn1, xAR1)
  const yInLeft = yAtX(sIn0, xAR0)
  const yRightRows0 = Math.ceil(((sIn1 + 0.3 - (xAR1 - bevel.a.x) * bevel.u.x) / bevel.u.y) * 10) / 10

  // --- cổng sau: khoảng mở thật trên cạnh trái, ngang lối bao dưới (cuối dòng
  // lưu thông từ phải sang trái) và ngay trên dải mái che. Bề rộng chưa được
  // xác nhận → tạm tính, nhưng không vượt quá bề rộng lối bao dưới để cửa không
  // lấn sang hàng xe phía trên và không cắt mái che phía dưới.
  const rearRaw = Number.isFinite(p.gateRearW) ? p.gateRearW : p.aisleBottom
  const rearW = Math.max(REAR_GATE_MIN, Math.min(rearRaw, p.aisleBottom))
  const rearY0 = yAB0 + (p.aisleBottom - rearW) / 2
  const rearY1 = rearY0 + rearW

  const rows: Row[] = []
  const bikes: Bike[] = []
  const groups: Group[] = []

  const pushRow = (seed: Parameters<typeof makeRow>[1]) => {
    const { row, bikes: list } = makeRow(p, seed)
    rows.push(row)
    bikes.push(...list)
    return row
  }

  // ---------- KHU GIỮA: 4 cụm trên + 4 cụm dưới, mỗi cụm 2 hàng đấu đầu
  for (const side of ['T', 'D'] as const) {
    const baseY = side === 'T' ? yM0 : yE1
    for (let s = 0; s < stacksPerSide; s++) {
      for (let c = 0; c < columns; c++) {
        const idx = s * columns + c + 1
        const gid = `${side}${idx}`
        const gx = xM0 + c * (rowW + gap)
        const gy = baseY + s * (stackD + p.aisleInter)
        const rowA = `${gid}A`
        const rowB = `${gid}B`
        pushRow({ id: rowA, zone: 'mid', group: gid, label: 'Hàng trên', facing: 'down', span: rowW, rect: { x: gx, y: gy, w: rowW, h: p.bayL } })
        pushRow({ id: rowB, zone: 'mid', group: gid, label: 'Hàng dưới', facing: 'up', span: rowW, rect: { x: gx, y: gy + p.bayL, w: rowW, h: p.bayL } })
        groups.push({
          id: gid,
          zone: 'mid',
          label: `${side === 'T' ? 'Cụm trên' : 'Cụm dưới'} ${idx}`,
          rect: { x: gx, y: gy, w: rowW, h: stackD },
          rowIds: [rowA, rowB],
          cluster: true,
        })
      }
    }
  }

  // ---------- VIỀN TRÊN: 2 hàng đấu đầu, thân xe gần vuông góc cạnh trên.
  // Hàng dừng trước làn RA của cổng chính để làn thông từ cạnh vát xuống lối bao trên.
  if (xTopEnd > EPS) {
    pushRow({ id: 'VTA', zone: 'top', group: 'VT', label: 'Hàng 1 (sát ranh)', facing: 'down', span: xTopEnd, rect: { x: 0, y: 0, w: xTopEnd, h: p.bayL } })
    pushRow({ id: 'VTB', zone: 'top', group: 'VT', label: 'Hàng 2', facing: 'up', span: xTopEnd, rect: { x: 0, y: p.bayL, w: xTopEnd, h: p.bayL } })
    groups.push({ id: 'VT', zone: 'top', label: 'Trên · 2 hàng đấu đầu', rect: { x: 0, y: 0, w: xTopEnd, h: 2 * p.bayL }, rowIds: ['VTA', 'VTB'], cluster: false })
  }

  // ---------- VIỀN TRÁI: 2 đoạn (trên / dưới lối vào nhà thi đấu), thân xe nằm ngang
  const leftSegs = [
    { gid: 'TL1', label: 'Trái · đoạn trên', y: yM0, h: sideLen },
    { gid: 'TL2', label: 'Trái · đoạn dưới', y: yE1, h: sideLen },
  ]
  for (const seg of leftSegs) {
    const rowA = `${seg.gid}A`
    const rowB = `${seg.gid}B`
    pushRow({ id: rowA, zone: 'left', group: seg.gid, label: 'Hàng 1 (sát bồn hoa)', facing: 'right', span: seg.h, rect: { x: p.planter, y: seg.y, w: p.bayL, h: seg.h } })
    pushRow({ id: rowB, zone: 'left', group: seg.gid, label: 'Hàng 2', facing: 'left', span: seg.h, rect: { x: p.planter + p.bayL, y: seg.y, w: p.bayL, h: seg.h } })
    groups.push({ id: seg.gid, zone: 'left', label: seg.label, rect: { x: p.planter, y: seg.y, w: 2 * p.bayL, h: seg.h }, rowIds: [rowA, rowB], cluster: false })
  }

  // ---------- VIỀN PHẢI: ranh → bồn hoa 1 m → 2 hàng → lối đi
  // Đoạn trên bắt đầu dưới làn VÀO (yRightRows0) để làn từ cổng vào lối bao phải không bị chắn.
  const rightSegs = [
    { gid: 'PR1', label: 'Phải · đoạn trên', y: yRightRows0, h: yE0 - yRightRows0 },
    { gid: 'PR2', label: 'Phải · đoạn dưới', y: yE1, h: sideLen },
  ]
  for (const seg of rightSegs) {
    const rowA = `${seg.gid}A`
    const rowB = `${seg.gid}B`
    pushRow({ id: rowA, zone: 'right', group: seg.gid, label: 'Hàng 1 (sát bồn hoa)', facing: 'left', span: seg.h, rect: { x: xR1 - p.bayL, y: seg.y, w: p.bayL, h: seg.h } })
    pushRow({ id: rowB, zone: 'right', group: seg.gid, label: 'Hàng 2', facing: 'right', span: seg.h, rect: { x: xR0, y: seg.y, w: p.bayL, h: seg.h } })
    groups.push({ id: seg.gid, zone: 'right', label: seg.label, rect: { x: xR0, y: seg.y, w: 2 * p.bayL, h: seg.h }, rowIds: [rowA, rowB], cluster: false })
  }

  // ---------- DẢI MÁI CHE: 3 hàng (mặc định), phủ hết chiều ngang
  const canopyRowSeeds: { y: number; facing: Facing; label: string }[] = []
  canopyRowSeeds.push({ y: yC0, facing: 'down', label: 'Hàng 1 (sát lối dưới)' })
  if (canopyRows >= 3) {
    canopyRowSeeds.push({ y: yC0 + p.bayL, facing: 'up', label: 'Hàng 2 (đấu đầu hàng 1)' })
    for (let i = 2; i < canopyRows; i++) {
      canopyRowSeeds.push({ y: canopyAisleY + p.aisleCanopy + (i - 2) * p.bayL, facing: 'down', label: `Hàng ${i + 1}` })
    }
  } else {
    canopyRowSeeds.push({ y: canopyAisleY + p.aisleCanopy, facing: 'down', label: 'Hàng 2' })
  }
  canopyRowSeeds.forEach((seed, i) => {
    const gid = `MC${i + 1}`
    pushRow({ id: gid, zone: 'canopy', group: 'MC', label: seed.label, facing: seed.facing, span: W, rect: { x: 0, y: seed.y, w: W, h: p.bayL } })
  })
  groups.push({ id: 'MC', zone: 'canopy', label: 'Dải mái che', rect: { x: 0, y: yC0, w: W, h: canopyDepth }, rowIds: canopyRowSeeds.map((_, i) => `MC${i + 1}`), cluster: false })

  // ---------- LỐI ĐI (khoảng trống thật)
  const aisles: Aisle[] = []
  const addAisle = (id: string, label: string, rect: Rect, kind: Aisle['kind']) => aisles.push({ id, label, rect, kind })
  addAisle('top', 'Lối bao trên', { x: 0, y: yTop1, w: W - p.planter, h: p.aisleTop }, 'ring')
  addAisle('bottom', 'Lối bao dưới', { x: 0, y: yAB0, w: W, h: p.aisleBottom }, 'ring')
  addAisle('left', 'Lối bao trái', { x: xAL0, y: yM0, w: p.aisleSide, h: yM1 - yM0 }, 'ring')
  addAisle('right', 'Lối bao phải', { x: xAR0, y: yM0, w: p.aisleRight, h: yM1 - yM0 }, 'ring')
  addAisle('entrance', 'Lối vào nhà thi đấu', { x: 0, y: yE0, w: xAR1, h: p.aisleEntrance }, 'entrance')
  addAisle('rightBreak', 'Khe ngắt đoạn viền phải', { x: xAR1, y: yE0, w: W - xAR1, h: p.aisleEntrance }, 'break')
  addAisle('canopy', 'Lối trong mái che', { x: 0, y: canopyAisleY, w: W, h: p.aisleCanopy }, 'canopy')
  for (const side of ['T', 'D'] as const) {
    const baseY = side === 'T' ? yM0 : yE1
    for (let s = 0; s < stacksPerSide - 1; s++) {
      addAisle(`${side}-cross-${s + 1}`, `Lối ngang giữa lớp ${s + 1}–${s + 2}`, {
        x: xM0,
        y: baseY + (s + 1) * stackD + s * p.aisleInter,
        w: blockW,
        h: p.aisleInter,
      }, 'cross')
    }
  }
  if (columns > 1) {
    addAisle('central', 'Lối dọc giữa 2 cột cụm', { x: xM0 + rowW, y: yM0, w: gap, h: yM1 - yM0 }, 'central')
  }

  // ---------- BỒN HOA: 2 đoạn trái + 2 đoạn phải (ngoài cùng, sát ranh).
  // Bồn hoa phải trên bắt đầu tại điểm kết thúc cạnh vát (yTop1) → cạnh vát nằm ngay phía trên bồn hoa.
  const planters: Planter[] = [
    { id: 'PL1', label: 'Bồn hoa trái trên', rect: { x: 0, y: yM0, w: p.planter, h: sideLen } },
    { id: 'PL2', label: 'Bồn hoa trái dưới', rect: { x: 0, y: yE1, w: p.planter, h: sideLen } },
    { id: 'PR1', label: 'Bồn hoa phải trên', rect: { x: W - p.planter, y: yTop1, w: p.planter, h: yE0 - yTop1 } },
    { id: 'PR2', label: 'Bồn hoa phải dưới', rect: { x: W - p.planter, y: yE1, w: p.planter, h: sideLen } },
  ]

  // ---------- CỔNG
  // Làn RA: nhận luồng từ lối bao trên (mép trên lối: y = yTop1) rồi đi ra qua cạnh vát.
  // Làn VÀO: từ cạnh vát đi vào, đổ vào lối bao phải (xAR0..xAR1) rồi đi tiếp xuống bãi.
  const laneOutPoly: Pt[] = [pAt(sOut0), pAt(sOut1), pAt(sOut1, tAtY(sOut1, yTop1)), pAt(sOut0, tAtY(sOut0, yTop1))]
  const laneInPoly: Pt[] = [
    pAt(sIn0),
    pAt(sIn1),
    { x: xAR1, y: yInRight },
    { x: xAR0, y: yInRight },
    { x: xAR0, y: yInLeft },
  ]
  const outInnerMid: Pt = { x: (laneOutPoly[2].x + laneOutPoly[3].x) / 2, y: yTop1 }
  const outMouthMid: Pt = pAt((sOut0 + sOut1) / 2)
  const inMouthMid: Pt = pAt((sIn0 + sIn1) / 2)
  const inAxisX = (xAR0 + xAR1) / 2
  const inBend: Pt = { x: inAxisX, y: yAtX((sIn0 + sIn1) / 2, inAxisX) }

  const lanesMain: Lane[] = [
    { id: 'out', label: 'LÀN RA', dir: 'out', clearW: laneW, poly: laneOutPoly, axis: [outInnerMid, outMouthMid], s0: sOut0, s1: sOut1 },
    // trục làn VÀO kéo thêm 2,2 m trong lối bao phải để mũi tên chỉ đúng hướng xuống bãi
    { id: 'in', label: 'LÀN VÀO', dir: 'in', clearW: laneW, poly: laneInPoly, axis: [inMouthMid, inBend, { x: inAxisX, y: yInRight + 2.2 }], s0: sIn0, s1: sIn1 },
  ]

  const openA = pAt(sOut0)
  const openB = pAt(sIn1)
  const postList: GatePost[] = [
    { x: pAt(sOut0 - postW / 2).x, y: pAt(sOut0 - postW / 2).y, w: postW, d: 0.3, angle: bevel.angle },
    { x: pAt(sIn1 + postW / 2).x, y: pAt(sIn1 + postW / 2).y, w: postW, d: 0.3, angle: bevel.angle },
  ]
  const gateXs = [openA.x, openB.x, ...postList.map((q) => q.x)]
  const gateYs = [openA.y, openB.y, ...postList.map((q) => q.y)]
  const gateRect: Rect = {
    x: Math.min(...gateXs) - postW / 2,
    y: Math.min(...gateYs) - postW / 2,
    w: Math.max(...gateXs) - Math.min(...gateXs) + postW,
    h: Math.max(...gateYs) - Math.min(...gateYs) + postW,
  }
  const gates: Gate[] = [
    {
      id: 'main',
      label: 'Cổng chính · trên cạnh vát 5,784 m',
      rect: gateRect,
      side: 'bevel',
      lanes: lanesMain,
      edge: { a: bevel.a, b: bevel.b, length: bevel.length, angle: bevel.angle, inward: bevel.inward, outward: bevel.outward },
      opening: { a: openA, b: openB, width: sIn1 - sOut0, s0: sOut0, s1: sIn1 },
      posts: postList,
      center: pAt((sOut0 + sIn1) / 2),
    },
    { id: 'rear', label: 'Cổng sau', rect: { x: 0, y: rearY0, w: REAR_GATE_DEPTH, h: rearW }, side: 'left', lanes: [], provisional: true },
    { id: 'stadium', label: 'Lối vào nhà thi đấu', rect: { x: 0, y: yE0, w: xAL1, h: p.aisleEntrance }, side: 'left', lanes: [] },
  ]

  // ---------- TIẾP CẬN TỪNG HÀNG (chỉ theo hình học)
  for (const row of rows) row.access = computeAccess(row, aisles, p.minAccess)
  // ---------- ĐƯỜNG LẤY XE: lối kề hàng có thông ra cổng hay không
  analyzeRetrieval(rows, aisles, gates, p.minAccess)

  // ranh đa giác: rộng W, sâu suy ra để diện tích đa giác (đã trừ góc vát) = diện tích khu
  const bevelCutArea = 0.5 * (W - bevel.a.x) * bevel.b.y
  const lotH = (p.lotArea + bevelCutArea) / W

  return {
    params: p,
    W,
    H,
    lotW: W,
    lotH,
    rows,
    bikes,
    groups,
    aisles,
    planters,
    gates,
    canopy: { x: 0, y: yC0, w: W, h: canopyDepth },
    rearApproach: { x: -REAR_APPROACH_LEN, y: rearY0, w: REAR_APPROACH_LEN, h: rearW },
    marks: { xLB1, xAL0, xAL1, xM0, xM1, xAR0, xAR1, xR0, xR1, yTop1, yAT1, yM0, yE0, yE1, yM1, yAB0, yAB1, yRearGate0: rearY0, yRearGate1: rearY1, yC0, yBevelEnd, xTopEnd, yRightRows0, stacks: stacksPerSide, columns, stacksPerSide },
  }
}

function findAisle(row: Row, side: 'front' | 'rear', aisles: Aisle[]): { aisle: string; width: number } | undefined {
  const r = row.rect
  let horizontalEdge: boolean
  let coord: number
  let a0: number
  let a1: number
  switch (row.facing) {
    case 'up':
      horizontalEdge = true
      coord = side === 'front' ? r.y : r.y + r.h
      a0 = r.x
      a1 = r.x + r.w
      break
    case 'down':
      horizontalEdge = true
      coord = side === 'front' ? r.y + r.h : r.y
      a0 = r.x
      a1 = r.x + r.w
      break
    case 'left':
      horizontalEdge = false
      coord = side === 'front' ? r.x : r.x + r.w
      a0 = r.y
      a1 = r.y + r.h
      break
    default:
      horizontalEdge = false
      coord = side === 'front' ? r.x + r.w : r.x
      a0 = r.y
      a1 = r.y + r.h
      break
  }
  const need = 0.5 * (a1 - a0)
  let best: { aisle: string; width: number } | undefined
  for (const a of aisles) {
    if (horizontalEdge) {
      const touches = Math.abs(a.rect.y - coord) < 1e-6 || Math.abs(a.rect.y + a.rect.h - coord) < 1e-6
      if (!touches) continue
      const overlap = Math.min(a1, a.rect.x + a.rect.w) - Math.max(a0, a.rect.x)
      if (overlap < need) continue
      const width = a.rect.h
      if (!best || width > best.width) best = { aisle: a.id, width }
    } else {
      const touches = Math.abs(a.rect.x - coord) < 1e-6 || Math.abs(a.rect.x + a.rect.w - coord) < 1e-6
      if (!touches) continue
      const overlap = Math.min(a1, a.rect.y + a.rect.h) - Math.max(a0, a.rect.y)
      if (overlap < need) continue
      const width = a.rect.w
      if (!best || width > best.width) best = { aisle: a.id, width }
    }
  }
  return best
}

function computeAccess(row: Row, aisles: Aisle[], minAccess: number): RowAccess {
  const rear = findAisle(row, 'rear', aisles)
  const front = findAisle(row, 'front', aisles)
  const rearOk = rear && rear.width >= minAccess - 1e-6
  const frontOk = front && front.width >= minAccess - 1e-6
  let status: RowAccess['status'] = 'blocked'
  if (rearOk) status = 'rear'
  else if (frontOk) status = 'front'
  else if (rear || front) status = 'narrow'
  return { status, rear, front }
}

/** Hai hình chữ nhật chạm nhau (hoặc hở không quá tol) — dùng nối mạng lối đi. */
function rectsTouch(a: Rect, b: Rect, tol: number): boolean {
  return a.x <= b.x + b.w + tol && b.x <= a.x + a.w + tol && a.y <= b.y + b.h + tol && b.y <= a.y + a.h + tol
}

/**
 * Xét từng hàng có lấy xe ra được không: cần một lối kề đủ rộng VÀ lối đó nối
 * liên tục (qua các lối khác) tới một cổng. Chỉ dùng hình học, không sửa số xe.
 */
function analyzeRetrieval(rows: Row[], aisles: Aisle[], gates: Gate[], minAccess: number): void {
  const TOL = 0.06
  const adj = new Map<string, string[]>()
  const gateOf = new Map<string, string>()
  for (const a of aisles) adj.set(a.id, [])

  // lối đi nối cổng nào (cổng chính: theo đa giác làn; cổng sau / lối nhà thi đấu: theo khoảng mở)
  for (const g of gates) {
    for (const a of aisles) {
      const grown: Rect = { x: a.rect.x - TOL, y: a.rect.y - TOL, w: a.rect.w + 2 * TOL, h: a.rect.h + 2 * TOL }
      const touches = g.lanes.length > 0 ? g.lanes.some((lane) => convexOverlap(lane.poly, rectPoly(grown))) : rectsTouch(g.rect, a.rect, TOL)
      if (touches && !gateOf.has(a.id)) gateOf.set(a.id, g.id)
    }
  }
  for (let i = 0; i < aisles.length; i++) {
    for (let j = i + 1; j < aisles.length; j++) {
      if (rectsTouch(aisles[i].rect, aisles[j].rect, TOL)) {
        adj.get(aisles[i].id)!.push(aisles[j].id)
        adj.get(aisles[j].id)!.push(aisles[i].id)
      }
    }
  }
  // lan truyền từ các lối thông cổng sang các lối nối với chúng
  const queue = Array.from(gateOf.keys())
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head]
    const gate = gateOf.get(cur)!
    for (const next of adj.get(cur) ?? []) {
      if (gateOf.has(next)) continue
      gateOf.set(next, gate)
      queue.push(next)
    }
  }

  for (const row of rows) {
    const candidates: { aisle: string; width: number; viaRear: boolean }[] = []
    if (row.access.rear) candidates.push({ aisle: row.access.rear.aisle, width: row.access.rear.width, viaRear: true })
    if (row.access.front) candidates.push({ aisle: row.access.front.aisle, width: row.access.front.width, viaRear: false })
    const wide = candidates.filter((c) => c.width >= minAccess - 1e-6)
    let retrieval: RowRetrieval
    if (candidates.length === 0) {
      retrieval = { status: 'no-aisle' }
    } else if (wide.length === 0) {
      retrieval = { status: 'narrow', aisle: candidates[0].aisle, viaRear: candidates[0].viaRear }
    } else {
      const reachable = wide.filter((c) => gateOf.has(c.aisle))
      if (reachable.length === 0) {
        retrieval = { status: 'isolated', aisle: wide[0].aisle, viaRear: wide[0].viaRear }
      } else {
        const pick = reachable.find((c) => c.viaRear) ?? reachable[0]
        retrieval = { status: 'ok', aisle: pick.aisle, gate: gateOf.get(pick.aisle), viaRear: pick.viaRear }
      }
    }
    row.retrieval = retrieval
  }
}

export function bikeRect(b: Pick<Bike, 'x' | 'y' | 'w' | 'h'>): Rect {
  return { x: b.x - b.w / 2, y: b.y - b.h / 2, w: b.w, h: b.h }
}

/** Vùng có ô đỗ thực sự đang dùng (đã căn giữa theo số xe); hai đầu bỏ trống không còn là dải đỗ. */
export function rowUsedRect(row: Row, bayW: number): Rect | null {
  if (row.count <= 0) return null
  const used = row.count * bayW
  const offset = (row.span - used) / 2
  return row.orient === 'v'
    ? { x: row.rect.x + offset, y: row.rect.y, w: used, h: row.rect.h }
    : { x: row.rect.x, y: row.rect.y + offset, w: row.rect.w, h: used }
}
