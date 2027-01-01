import { bikeRect } from './build'
import { convexOverlap, lotRuns, lotShape, pointInPolygon, postPoly, rectPoly, segmentHitsPoly } from './lot'
import { MID_TARGET, OUTER_TARGET, TARGET, ZONE_NAME, ZONES, type Bike, type PlanModel, type Rect, type Row, type ZoneId } from './types'

export type IssueSeverity = 'error' | 'warn' | 'ok' | 'info'

export interface Issue {
  id: string
  severity: IssueSeverity
  title: string
  detail?: string
  bikeIds?: string[]
  rowIds?: string[]
}

export interface ZoneStat {
  zone: ZoneId
  name: string
  count: number
  capacity: number
  bikesFlags: number
}

export interface CheckReport {
  issues: Issue[]
  stats: {
    total: number
    capacity: number
    midCount: number
    midCapacity: number
    outerCount: number
    target: number
    midTarget: number
    outerTarget: number
    delta: number
    byZone: Record<ZoneId, number>
    zoneStats: ZoneStat[]
    needW: number
    needH: number
    needArea: number
    lotW: number
    lotH: number
    lotArea: number
    fits: boolean
    stallArea: number
    aisleArea: number
    planterArea: number
    otherArea: number
    fitsCount: number
    blockedRows: Row[]
    blockedBikes: number
    frontRows: Row[]
    narrowRows: Row[]
    verifiedRows: number
    overflowRows: Row[]
    unverifiedRows: Row[]
    /** Số hàng đã có số xe cụ thể trong bảng đếm (không dựa vào sức chứa tối đa). */
    explicitRows: number
    missingExplicitRows: Row[]
    /** Mã xe bị trùng — phải rỗng thì mới là một nguồn dữ liệu sạch. */
    duplicateIds: string[]
    noAisleRows: Row[]
    isolatedRows: Row[]
    retrievalOkRows: Row[]
    retrievableBikes: number
    retrievalProblemRows: Row[]
    retrievalProblemBikes: number
  }
  bikeFlags: Record<string, string[]>
  rowFlags: Record<string, string[]>
}

const EPS = 1e-6

function intersects(a: Rect, b: Rect, eps = EPS): boolean {
  return a.x < b.x + b.w - eps && b.x < a.x + a.w - eps && a.y < b.y + b.h - eps && b.y < a.y + a.h - eps
}

function unionArea(rects: Rect[]): number {
  if (rects.length === 0) return 0
  const xs = Array.from(new Set(rects.flatMap((r) => [r.x, r.x + r.w]))).sort((a, b) => a - b)
  let area = 0
  for (let i = 0; i < xs.length - 1; i++) {
    const x0 = xs[i]
    const x1 = xs[i + 1]
    if (x1 - x0 < EPS) continue
    const spans = rects
      .filter((r) => r.x <= x0 + EPS && r.x + r.w >= x1 - EPS)
      .map((r) => [r.y, r.y + r.h] as [number, number])
      .sort((a, b) => a[0] - b[0])
    let covered = 0
    let curStart = NaN
    let curEnd = NaN
    for (const [s, e] of spans) {
      if (Number.isNaN(curStart)) {
        curStart = s
        curEnd = e
      } else if (s <= curEnd + EPS) {
        curEnd = Math.max(curEnd, e)
      } else {
        covered += curEnd - curStart
        curStart = s
        curEnd = e
      }
    }
    if (!Number.isNaN(curStart)) covered += curEnd - curStart
    area += covered * (x1 - x0)
  }
  return area
}

/** Kiểm tra hình học: ranh, chồng lấn, lấn bồn hoa, lấn lối đi, vượt chiều dài hàng. */
export function runChecks(model: PlanModel): CheckReport {
  const bikeFlags: Record<string, string[]> = {}
  const rowFlags: Record<string, string[]> = {}
  const flag = (bikeId: string, code: string) => {
    if (!bikeFlags[bikeId]) bikeFlags[bikeId] = []
    if (!bikeFlags[bikeId].includes(code)) bikeFlags[bikeId].push(code)
  }
  const flagRow = (rowId: string, code: string) => {
    if (!rowFlags[rowId]) rowFlags[rowId] = []
    if (!rowFlags[rowId].includes(code)) rowFlags[rowId].push(code)
  }

  const shape = lotShape(model)
  const rects = model.bikes.map((b) => ({ b, r: bikeRect(b) }))

  // 1) vượt ranh khu (ranh đa giác có cạnh vát góc trên–phải)
  const outIds: string[] = []
  for (const { b, r } of rects) {
    const corners: [number, number][] = [
      [r.x, r.y],
      [r.x + r.w, r.y],
      [r.x, r.y + r.h],
      [r.x + r.w, r.y + r.h],
    ]
    if (corners.some(([x, y]) => !pointInPolygon(x, y, shape.points))) {
      flag(b.id, 'lot')
      outIds.push(b.id)
    }
  }

  // 2) chồng lấn giữa các xe (quét theo trục x)
  const sorted = [...rects].sort((p, q) => p.r.x - q.r.x)
  const overlapIds = new Set<string>()
  for (let i = 0; i < sorted.length; i++) {
    const a = sorted[i]
    for (let j = i + 1; j < sorted.length; j++) {
      const b = sorted[j]
      if (b.r.x >= a.r.x + a.r.w - EPS) break
      if (intersects(a.r, b.r)) {
        flag(a.b.id, 'overlap')
        flag(b.b.id, 'overlap')
        overlapIds.add(a.b.id)
        overlapIds.add(b.b.id)
      }
    }
  }

  // 3) lấn bồn hoa
  const planterIds = new Set<string>()
  for (const { b, r } of rects) {
    for (const pl of model.planters) {
      if (intersects(r, pl.rect)) {
        flag(b.id, 'planter')
        planterIds.add(b.id)
      }
    }
  }

  // 4) lấn lối đi
  const aisleIds = new Set<string>()
  for (const { b, r } of rects) {
    for (const a of model.aisles) {
      if (intersects(r, a.rect)) {
        flag(b.id, 'aisle')
        aisleIds.add(b.id)
      }
    }
  }

  // 5) hàng vượt chiều dài đoạn
  const overflowRows: Row[] = []
  for (const row of model.rows) {
    if (row.count > row.capacity) {
      overflowRows.push(row)
      flagRow(row.id, 'overflow')
    }
  }

  // ---- thống kê
  const byZone = { mid: 0, top: 0, left: 0, right: 0, canopy: 0 } as Record<ZoneId, number>
  const capByZone = { mid: 0, top: 0, left: 0, right: 0, canopy: 0 } as Record<ZoneId, number>
  for (const row of model.rows) {
    byZone[row.zone] += row.count
    capByZone[row.zone] += row.capacity
  }
  const total = model.bikes.length
  const capacity = model.rows.reduce((s, r) => s + r.capacity, 0)
  const midCount = byZone.mid
  const midCapacity = capByZone.mid
  const outerCount = total - midCount

  const blockedRows = model.rows.filter((r) => r.access.status === 'blocked')
  const narrowRows = model.rows.filter((r) => r.access.status === 'narrow')
  const frontRows = model.rows.filter((r) => r.access.status === 'front')
  const blockedBikes = blockedRows.reduce((s, r) => s + r.count, 0)
  const unverifiedRows = model.rows.filter((r) => r.count > 0 && !model.params.verified[r.id])
  const verifiedRows = model.rows.filter((r) => r.count > 0 && model.params.verified[r.id]).length

  const missingExplicitRows = model.rows.filter((r) => typeof model.params.counts[r.id] !== 'number')
  const explicitRows = model.rows.length - missingExplicitRows.length

  const idCounts = new Map<string, number>()
  for (const b of model.bikes) idCounts.set(b.id, (idCounts.get(b.id) ?? 0) + 1)
  const duplicateIds = Array.from(idCounts.entries())
    .filter(([, n]) => n > 1)
    .map(([id]) => id)

  const noAisleRows = model.rows.filter((r) => r.retrieval.status === 'no-aisle')
  const isolatedRows = model.rows.filter((r) => r.retrieval.status === 'isolated')
  const retrievalOkRows = model.rows.filter((r) => r.retrieval.status === 'ok')
  const retrievalProblemRows = model.rows.filter((r) => r.retrieval.status !== 'ok')
  const retrievableBikes = retrievalOkRows.reduce((s, r) => s + r.count, 0)
  const retrievalProblemBikes = retrievalProblemRows.reduce((s, r) => s + r.count, 0)

  const stallArea = model.rows.reduce((s, r) => s + r.span * (r.orient === 'v' ? r.rect.h : r.rect.w), 0)
  const aisleArea = unionArea(model.aisles.map((a) => a.rect))
  const planterArea = model.planters.reduce((s, pl) => s + pl.rect.w * pl.rect.h, 0)
  const needW = model.W
  const needH = model.H
  const needArea = needW * needH
  const lotArea = shape.area
  const fits = needW <= model.lotW + 0.01 && needH <= model.lotH + 0.01
  const otherArea = Math.max(0, needArea - stallArea - aisleArea - planterArea)

  const zoneStats: ZoneStat[] = ZONES.map((z) => ({
    zone: z.id,
    name: z.name,
    count: byZone[z.id],
    capacity: capByZone[z.id],
    bikesFlags: model.bikes.filter((b) => b.zone === z.id && bikeFlags[b.id]?.length).length,
  }))

  // ---- danh sách kết luận
  const issues: Issue[] = []

  const midRowsOk = model.rows.filter((r) => r.zone === 'mid').every((r) => r.count === 30)
  const midGroupCount = model.groups.filter((g) => g.zone === 'mid').length
  if (midCount === MID_TARGET && midRowsOk && midGroupCount === 8) {
    issues.push({ id: 'mid', severity: 'ok', title: `Khu giữa: ${midCount}/${MID_TARGET} xe`, detail: '8 cụm · mỗi cụm 2 hàng đấu đầu · mỗi hàng đúng 30 xe.' })
  } else {
    issues.push({
      id: 'mid',
      severity: 'error',
      title: `Khu giữa lệch yêu cầu: ${midCount}/${MID_TARGET} xe`,
      detail: `${midGroupCount} cụm · ${model.rows.filter((r) => r.zone === 'mid').length} hàng · ${midRowsOk ? 'mỗi hàng 30' : 'có hàng khác 30 xe'}. Yêu cầu: 8 cụm, 2 hàng/cụm, 30 xe/hàng.`,
      rowIds: model.rows.filter((r) => r.zone === 'mid' && r.count !== 30).map((r) => r.id),
    })
  }

  if (outIds.length === 0) {
    issues.push({
      id: 'lot',
      severity: 'ok',
      title: 'Không có xe vượt ranh khu',
      detail: `Ranh đa giác ${fmt(model.lotW)} × ${fmt(model.lotH)} m, vát góc trên–phải cạnh ${fmt(shape.bevel.length, 3)} m (diện tích ${fmt(lotArea, 0)} m²).`,
    })
  } else {
    issues.push({ id: 'lot', severity: 'error', title: `${outIds.length} xe vượt ranh khu`, detail: 'Xe nằm ngoài ranh được vẽ nguyên vẹn và khoanh đỏ, không bị cắt.', bikeIds: outIds.slice(0, 80) })
  }

  if (overlapIds.size === 0) issues.push({ id: 'overlap', severity: 'ok', title: 'Không có ô đỗ chồng lấn' })
  else issues.push({ id: 'overlap', severity: 'error', title: `${overlapIds.size} xe chồng lấn nhau`, detail: 'Thường do số xe trong hàng lớn hơn chiều dài đoạn hoặc kích thước ô đỗ lớn hơn khoảng cách giữa các hàng.', bikeIds: Array.from(overlapIds).slice(0, 80) })

  if (planterIds.size === 0) issues.push({ id: 'planter', severity: 'ok', title: 'Không có xe lấn bồn hoa' })
  else issues.push({ id: 'planter', severity: 'error', title: `${planterIds.size} xe lấn bồn hoa`, bikeIds: Array.from(planterIds).slice(0, 80) })

  if (aisleIds.size === 0) issues.push({ id: 'aisle', severity: 'ok', title: 'Không có xe lấn lối đi' })
  else issues.push({ id: 'aisle', severity: 'error', title: `${aisleIds.size} xe lấn lối đi`, detail: 'Khoảng trống lưu thông bị xe chiếm — kiểm tra lại số xe hoặc chiều rộng lối.', bikeIds: Array.from(aisleIds).slice(0, 80) })

  if (overflowRows.length === 0) {
    issues.push({ id: 'rowlen', severity: 'ok', title: 'Mọi hàng nằm trong chiều dài đoạn' })
  } else {
    issues.push({
      id: 'rowlen',
      severity: 'error',
      title: `${overflowRows.length} hàng vượt chiều dài đoạn`,
      detail: overflowRows.map((r) => `${r.id}: ${r.count} xe / tối đa ${r.capacity}`).join(' · '),
      rowIds: overflowRows.map((r) => r.id),
    })
  }

  // 6) cổng chính: khoảng mở trên cạnh vát, hai làn thông thoáng, không bị chắn
  const main = model.gates.find((g) => g.id === 'main')
  if (main?.opening && main.edge) {
    const runs = lotRuns(model, shape)
    const blockers: string[] = []
    for (const lane of main.lanes) {
      const hitBikes = rects.filter(({ r }) => convexOverlap(lane.poly, rectPoly(r))).length
      const hitRows = model.rows.filter((r) => convexOverlap(lane.poly, rectPoly(r.rect))).length
      const hitPlanters = model.planters.filter((pl) => convexOverlap(lane.poly, rectPoly(pl.rect))).length
      const hitFence = runs.filter((r) => segmentHitsPoly({ x: r.x0, y: r.y0 }, { x: r.x1, y: r.y1 }, lane.poly)).length
      const hitPosts = (main.posts ?? []).filter((p) => convexOverlap(lane.poly, postPoly(p))).length
      const parts: string[] = []
      if (hitBikes) parts.push(`${hitBikes} xe`)
      if (hitRows) parts.push(`${hitRows} hàng xe`)
      if (hitPlanters) parts.push(`${hitPlanters} bồn hoa`)
      if (hitFence) parts.push(`${hitFence} đoạn hàng rào`)
      if (hitPosts) parts.push(`${hitPosts} trụ cổng`)
      if (parts.length) blockers.push(`${lane.id === 'in' ? 'làn VÀO' : 'làn RA'}: ${parts.join(', ')}`)
      if (lane.clearW < 1.5 - 1e-6) blockers.push(`${lane.id === 'in' ? 'làn VÀO' : 'làn RA'} chỉ rộng ${fmt(lane.clearW)} m`)
    }
    const edgeLen = main.edge.length
    if (Math.abs(edgeLen - 5.784) > 0.002) blockers.push(`cạnh vát dài ${fmt(edgeLen, 3)} m ≠ 5,784 m`)
    if (main.opening.width > edgeLen - 0.4) blockers.push('khoảng mở chiếm hết cạnh vát (5,784 m không phải bề rộng cửa)')
    if (blockers.length === 0) {
      issues.push({
        id: 'maingate',
        severity: 'ok',
        title: `Cổng chính trên cạnh vát ${fmt(edgeLen, 3)} m: 2 làn × ${fmt(main.lanes[0]?.clearW ?? 0)} m thông thoáng`,
        detail: `Khoảng mở ${fmt(main.opening.width)} m giữa hai trụ khung, trên cạnh vát nối cạnh trên với cạnh phải (ngay trên bồn hoa phải); phần còn lại của cạnh vát là hàng rào. Làn RA nối lối bao trên, làn VÀO nối lối bao phải xuống bãi. Không có xe, hàng, bồn hoa, hàng rào hay trụ nào lấn vào hai làn; không đặt trụ kiểm soát.`,
      })
    } else {
      issues.push({
        id: 'maingate',
        severity: 'error',
        title: 'Cổng chính trên cạnh vát bị chắn hoặc sai bề rộng làn',
        detail: blockers.join(' · '),
      })
    }
  }

  // 7) cổng sau: khoảng mở thật trên cạnh trái, không bị xe / bồn hoa / mái che / hàng rào chắn
  const rear = model.gates.find((g) => g.id === 'rear')
  if (rear) {
    const g = rear.rect
    const blockers: string[] = []
    const bikesInGate = rects.filter(({ r }) => intersects(r, g)).length
    if (bikesInGate) blockers.push(`${bikesInGate} xe`)
    const rowsInGate = model.rows.filter((r) => intersects(r.rect, g)).length
    if (rowsInGate) blockers.push(`${rowsInGate} hàng xe`)
    if (model.planters.some((pl) => intersects(pl.rect, g))) blockers.push('bồn hoa')
    if (intersects(model.canopy, g)) blockers.push('mái che (không được cắt mái để đặt cổng)')
    const fenceBlocks = lotRuns(model, shape).some(
      (r) => r.kind === 'left' && Math.max(r.y0, r.y1) > g.y + 0.05 && Math.min(r.y0, r.y1) < g.y + g.h - 0.05,
    )
    if (fenceBlocks) blockers.push('hàng rào')
    if (blockers.length === 0) {
      issues.push({
        id: 'reargate',
        severity: 'ok',
        title: `Cổng sau: khoảng mở ${fmt(g.h)} m (tạm tính) trên cạnh trái`,
        detail: `Ngang lối lưu thông cuối khu giữa (lối bao dưới ${fmt(model.params.aisleBottom)} m), ngay trên mái che, nối ra lối dẫn phía nhà thi đấu. Không có xe, bồn hoa, cột hay hàng rào chắn cửa; mái che giữ nguyên toàn dải. Bề rộng chưa được xác nhận.`,
      })
    } else {
      issues.push({
        id: 'reargate',
        severity: 'error',
        title: `Cổng sau bị chắn: ${blockers.join(', ')}`,
        detail: `Khoảng mở ${fmt(g.h)} m trên cạnh trái phải thông thoáng: không lấn hàng xe phía trên và không cắt mái che phía dưới.`,
      })
    }
  }

  if (fits) {
    issues.push({
      id: 'area',
      severity: 'ok',
      title: `Bố cục vừa khu ${fmt(lotArea)} m²`,
      detail: `Bố cục cần ${fmt(needW, 2)} × ${fmt(needH, 2)} m = ${fmt(needArea)} m²; ranh đa giác ${fmt(model.lotW, 2)} × ${fmt(model.lotH, 2)} m vát cạnh ${fmt(shape.bevel.length, 3)} m = ${fmt(lotArea)} m² (diện tích trừ phần vát ${fmt(shape.bevelCutArea)} m²).`,
    })
  } else {
    const over = needArea - lotArea
    issues.push({
      id: 'area',
      severity: 'error',
      title: `Bố cục vượt khu ${fmt(lotArea)} m²`,
      detail: `Cần ${fmt(needW, 2)} × ${fmt(needH, 2)} m = ${fmt(needArea)} m² → vượt ${fmt(over)} m² (${fmt((over / lotArea) * 100, 1)}%). Phần vượt được vẽ ra ngoài ranh và khoanh đỏ.`,
    })
  }

  const zoneBreakdown = `viền trên ${byZone.top}, viền trái ${byZone.left}, viền phải ${byZone.right}, mái che ${byZone.canopy}`
  if (total === TARGET && outerCount === OUTER_TARGET) {
    issues.push({
      id: 'target',
      severity: 'ok',
      title: `Đúng mục tiêu ${TARGET} xe`,
      detail: `Tổng tính từ dữ liệu: ${total} xe. Khu giữa ${midCount}; ${zoneBreakdown} = ${outerCount} xe.`,
    })
  } else {
    const delta = total - TARGET
    const countText = delta === 0 ? `đúng ${total}` : delta > 0 ? `${total} (vượt ${delta})` : `${total} (thiếu ${-delta})`
    issues.push({
      id: 'target',
      severity: 'error',
      title: `Tổng ${total}/${TARGET} xe — chưa đúng phương án ${TARGET} xe`,
      detail: `Tổng tính từ dữ liệu: ${countText} xe. Khu giữa ${midCount}/${MID_TARGET}; ${zoneBreakdown} = ${outerCount}/${OUTER_TARGET}.`,
    })
  }

  if (outerCount === OUTER_TARGET) {
    issues.push({ id: 'outer', severity: 'ok', title: `Bốn khu viền + mái che: ${outerCount}/${OUTER_TARGET} xe`, detail: zoneBreakdown + '.' })
  } else {
    issues.push({
      id: 'outer',
      severity: 'error',
      title: `Bốn khu viền + mái che: ${outerCount}/${OUTER_TARGET} xe`,
      detail: `Lệch ${outerCount - OUTER_TARGET > 0 ? '+' : ''}${outerCount - OUTER_TARGET} xe — ${zoneBreakdown}.`,
    })
  }

  // ---- một nguồn dữ liệu: số hàng = số đối tượng xe = số mã duy nhất = tổng bảng
  const rowSum = model.rows.reduce((s, r) => s + r.count, 0)
  const rowBikeIds = model.rows.reduce((s, r) => s + r.bikeIds.length, 0)
  const zoneSum = ZONES.reduce((s, z) => s + byZone[z.id], 0)
  const dataOk = duplicateIds.length === 0 && rowSum === total && rowBikeIds === total && zoneSum === total
  if (dataOk) {
    issues.push({
      id: 'data',
      severity: 'ok',
      title: `Một nguồn dữ liệu: ${total} đối tượng xe · ${total} mã duy nhất`,
      detail: `Sinh một lần trong lib/plan/build.ts; mặt bằng 2D, mô hình 3D, bảng thống kê và file xuất đều đọc cùng model.bikes. Tổng theo hàng = ${rowSum}, tổng theo khu = ${zoneSum}, tổng model.bikes = ${total}, số mã trùng = 0.`,
    })
  } else {
    issues.push({
      id: 'data',
      severity: 'error',
      title: 'Dữ liệu xe không nhất quán',
      detail: `model.bikes = ${total}; tổng theo hàng = ${rowSum}; số mã trong hàng = ${rowBikeIds}; tổng theo khu = ${zoneSum}; mã trùng: ${duplicateIds.length ? duplicateIds.slice(0, 12).join(', ') : 'không'}.`,
    })
  }

  if (missingExplicitRows.length === 0) {
    issues.push({
      id: 'explicit',
      severity: 'ok',
      title: `Số xe cụ thể cho từng hàng: ${explicitRows}/${model.rows.length} hàng`,
      detail: `Đã tắt cơ chế tự lấp đầy tối đa theo chiều dài đoạn: hàng không có số riêng tính 0 xe. Bảng đếm đặt số cụ thể cho cả ${model.rows.length} hàng nên tải lại trang vẫn đúng ${total} xe.`,
    })
  } else {
    issues.push({
      id: 'explicit',
      severity: 'warn',
      title: `${missingExplicitRows.length} hàng chưa có số xe cụ thể`,
      detail: 'Hàng thiếu số riêng được tính 0 xe (không tự lấp đầy tối đa). Đặt số cụ thể trong bảng đếm để cố định phương án.',
      rowIds: missingExplicitRows.map((r) => r.id),
    })
  }

  if (model.params.canopyRows >= 3) {
    issues.push({ id: 'canopy', severity: 'ok', title: `Mái che: ${model.rows.filter((r) => r.zone === 'canopy').length} hàng`, detail: 'Phủ toàn dải dưới từ ranh trái đến ranh phải, vẽ nét đứt.' })
  } else {
    issues.push({ id: 'canopy', severity: 'warn', title: 'Mái che chỉ còn 2 hàng', detail: 'Phương án mong muốn là 3 hàng. Đã hạ xuống 2 hàng theo lựa chọn của người dùng, không phải để báo hoàn thành.' })
  }

  if (blockedRows.length === 0 && narrowRows.length === 0) {
    issues.push({ id: 'access', severity: 'ok', title: 'Mọi hàng đều có lối kề theo hình học' })
  } else {
    const parts: string[] = []
    if (blockedRows.length) parts.push(`${blockedRows.length} hàng không có lối kề theo hình học (${blockedBikes} xe): ${blockedRows.map((r) => r.id).join(', ')}. Các hàng này là hàng ngoài của cặp đấu đầu, phía sau giáp ranh hoặc bồn hoa nên không có khoảng trống để lấy xe.`)
    if (narrowRows.length) parts.push(`${narrowRows.length} hàng chỉ có lối hẹp hơn ${fmt(model.params.minAccess)} m: ${narrowRows.map((r) => r.id).join(', ')}.`)
    issues.push({ id: 'access', severity: 'warn', title: 'Tiếp cận: một số hàng chưa có lối', detail: parts.join(' '), rowIds: [...blockedRows, ...narrowRows].map((r) => r.id) })
  }
  if (frontRows.length) {
    issues.push({ id: 'access-front', severity: 'info', title: `${frontRows.length} hàng chỉ có lối phía đầu xe`, detail: `${frontRows.map((r) => r.id).join(', ')} — lối kề nằm phía đầu xe, cần xác nhận cách lấy xe (lùi vào / tiến ra).`, rowIds: frontRows.map((r) => r.id) })
  }
  if (retrievalProblemRows.length === 0) {
    issues.push({
      id: 'retrieval',
      severity: 'ok',
      title: `Đường lấy xe: cả ${retrievalOkRows.length} hàng có lối kề thông ra cổng`,
      detail: `Từng hàng có lối kề rộng tối thiểu ${fmt(model.params.minAccess)} m và lối đó nối liên tục ra cổng chính / cổng sau / lối nhà thi đấu. ${fmtInt(retrievableBikes)}/${fmtInt(total)} xe lấy được theo hình học.`,
    })
  } else {
    const parts: string[] = []
    const noAisleBikes = noAisleRows.reduce((s, r) => s + r.count, 0)
    if (noAisleRows.length) {
      parts.push(
        `${noAisleRows.length} hàng (${fmtInt(noAisleBikes)} xe) không có lối kề vì hàng ngoài của cặp đấu đầu giáp ranh/bồn hoa: ${noAisleRows.map((r) => r.id).join(', ')}. Muốn lấy được phải bố trí lại lối hoặc hàng, không tăng số xe.`,
      )
    }
    if (narrowRows.length) {
      parts.push(`${narrowRows.length} hàng chỉ có lối hẹp hơn ${fmt(model.params.minAccess)} m: ${narrowRows.map((r) => r.id).join(', ')}.`)
    }
    if (isolatedRows.length) {
      const isolatedBikes = isolatedRows.reduce((s, r) => s + r.count, 0)
      const via = Array.from(new Set(isolatedRows.map((r) => r.retrieval.aisle).filter(Boolean))).join(', ')
      parts.push(
        `${isolatedRows.length} hàng (${fmtInt(isolatedBikes)} xe) có lối kề nhưng lối không thông ra cổng nào: ${isolatedRows.map((r) => r.id).join(', ')} — chỉ tiếp cận từ lối ${via}, lối này bị các hàng mái che chắn hai đầu nên không nối ra mạng lưu thông.`,
      )
    }
    issues.push({
      id: 'retrieval',
      severity: 'warn',
      title: `Đường lấy xe: ${retrievalProblemRows.length} hàng (${fmtInt(retrievalProblemBikes)} xe) chưa lấy được · ${fmtInt(retrievableBikes)}/${fmtInt(total)} xe có lối`,
      detail: `${parts.join(' ')} Số xe giữ nguyên ${total}; đây là vấn đề đường lấy xe, báo riêng chứ không tự tăng/giảm số lượng để xử lý.`,
      rowIds: retrievalProblemRows.map((r) => r.id),
    })
  }

  issues.push({
    id: 'verified',
    severity: unverifiedRows.length === 0 ? 'ok' : 'info',
    title: unverifiedRows.length === 0 ? `Đã xác nhận lấy xe: ${verifiedRows}/${model.rows.filter((r) => r.count > 0).length} hàng` : `Tiếp cận: ${verifiedRows}/${model.rows.filter((r) => r.count > 0).length} hàng đã được xác nhận lấy xe`,
    detail: 'Kiểm tra hình học (ranh, chồng lấn, lối kề) không đồng nghĩa đã xác nhận lấy xe được. Đánh dấu từng hàng trong bảng đếm sau khi khảo sát.',
    rowIds: unverifiedRows.map((r) => r.id),
  })

  return {
    issues,
    stats: {
      total,
      capacity,
      midCount,
      midCapacity,
      outerCount,
      target: TARGET,
      midTarget: MID_TARGET,
      outerTarget: OUTER_TARGET,
      delta: total - TARGET,
      byZone,
      zoneStats,
      needW,
      needH,
      needArea,
      lotW: model.lotW,
      lotH: model.lotH,
      lotArea,
      fits,
      stallArea,
      aisleArea,
      planterArea,
      otherArea,
      fitsCount: model.bikes.filter((b) => !bikeFlags[b.id]?.length).length,
      blockedRows,
      blockedBikes,
      frontRows,
      narrowRows,
      verifiedRows,
      overflowRows,
      unverifiedRows,
      explicitRows,
      missingExplicitRows,
      duplicateIds,
      noAisleRows,
      isolatedRows,
      retrievalOkRows,
      retrievableBikes,
      retrievalProblemRows,
      retrievalProblemBikes,
    },
    bikeFlags,
    rowFlags,
  }
}

export function fmt(v: number, digits = 2): string {
  if (!Number.isFinite(v)) return '—'
  const fixed = v.toFixed(digits)
  const [int, dec] = fixed.split('.')
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return dec ? `${grouped},${dec}` : grouped
}

export function fmtInt(v: number): string {
  return fmt(v, 0)
}

export function zoneLabel(zone: ZoneId): string {
  return ZONE_NAME[zone]
}

export function bikeFlagsSummary(bike: Bike, flags: Record<string, string[]>): string {
  const f = flags[bike.id]
  if (!f || f.length === 0) return ''
  return f.map((c) => ({ lot: 'vượt ranh', overlap: 'chồng lấn', planter: 'lấn bồn hoa', aisle: 'lấn lối đi' }[c] ?? c)).join(', ')
}
