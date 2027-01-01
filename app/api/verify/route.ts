import { NextResponse } from 'next/server'
import { buildModel } from '@/lib/plan/build'
import { runChecks } from '@/lib/plan/checks'
import { DEFAULT_PARAMS } from '@/lib/plan/defaults'
import { MID_TARGET, OUTER_TARGET, TARGET, ZONES } from '@/lib/plan/types'

export const dynamic = 'force-dynamic'

/** Tự kiểm tra phương án mặc định từ đúng dữ liệu dựng hình (không dùng số đếm tay). */
export function GET() {
  const model = buildModel(DEFAULT_PARAMS)
  const report = runChecks(model)
  const ids = model.bikes.map((b) => b.id)
  const uniqueIds = new Set(ids)
  const rowSum = model.rows.reduce((s, r) => s + r.count, 0)
  const zoneSum = ZONES.reduce((s, z) => s + report.stats.byZone[z.id], 0)
  const explicitCount = model.rows.filter((r) => typeof DEFAULT_PARAMS.counts[r.id] === 'number').length

  const checks = [
    { id: 'total', label: `Tổng đối tượng xe = ${TARGET}`, pass: model.bikes.length === TARGET, actual: model.bikes.length },
    { id: 'unique-ids', label: 'ID xe không trùng', pass: uniqueIds.size === ids.length, actual: `${uniqueIds.size} mã / ${ids.length} xe` },
    { id: 'mid', label: `Khu giữa = ${MID_TARGET}`, pass: report.stats.midCount === MID_TARGET, actual: report.stats.midCount },
    { id: 'mid-shape', label: '8 cụm × 2 hàng × 30 xe', pass: model.groups.filter((g) => g.zone === 'mid').length === 8 && model.rows.filter((r) => r.zone === 'mid').every((r) => r.count === 30), actual: `${model.groups.filter((g) => g.zone === 'mid').length} cụm · ${model.rows.filter((r) => r.zone === 'mid').length} hàng` },
    { id: 'outer', label: `Các khu còn lại (viền + mái che) = ${OUTER_TARGET}`, pass: report.stats.outerCount === OUTER_TARGET, actual: report.stats.outerCount },
    { id: 'stats-eq-render', label: 'Tổng bảng thống kê = số xe dựng 2D = 3D', pass: report.stats.total === rowSum && rowSum === zoneSum && zoneSum === model.bikes.length, actual: `bảng ${report.stats.total} · hàng ${rowSum} · khu ${zoneSum} · model.bikes ${model.bikes.length}` },
    { id: 'explicit', label: 'Mọi hàng có số xe cụ thể (không tự lấp đầy tối đa)', pass: explicitCount === model.rows.length, actual: `${explicitCount}/${model.rows.length} hàng` },
  ]

  return NextResponse.json(
    {
      ok: checks.every((c) => c.pass),
      checks,
      totals: { total: report.stats.total, mid: report.stats.midCount, outer: report.stats.outerCount, retrievableBikes: report.stats.retrievableBikes, retrievalProblemBikes: report.stats.retrievalProblemBikes },
      zones: report.stats.zoneStats,
      rows: model.rows.map((r) => ({ id: r.id, zone: r.zone, group: r.group, label: r.label, count: r.count, capacity: r.capacity, access: r.access.status, retrieval: r.retrieval })),
      issues: report.issues.map((i) => ({ id: i.id, severity: i.severity, title: i.title })),
    },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}
