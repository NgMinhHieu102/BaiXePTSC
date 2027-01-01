'use client'

import { Info, TriangleAlert, X } from 'lucide-react'
import { fmt, fmtInt } from '@/lib/plan/checks'
import { B2_BOUNDARY_NOTES, B2_MID_TARGET, B2_TARGET, B2_ZONE_NAME, type B2Model, type B2TableRow, type B2Zone } from '@/lib/plan/bai2'
import { cn } from '@/lib/utils'

interface B2PanelProps {
  b2: B2Model
  /** Tổng xe Bãi 1 đang có (giữ nguyên, đếm từ dữ liệu Bãi 1). */
  b1Total: number
}

function Stat({ label, value, unit, sub, tone = 'ink' }: { label: string; value: string; unit?: string; sub: string; tone?: 'ink' | 'alert' | 'flow' }) {
  return (
    <div className="bg-panel px-3 py-2.5">
      <div className="font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-ink-3">{label}</div>
      <div className="mt-1 flex items-baseline gap-1">
        <span className={cn('font-mono text-[24px] font-semibold leading-none tracking-tight tabular-nums', tone === 'alert' ? 'text-alert' : tone === 'flow' ? 'text-flow-ink' : 'text-ink')}>{value}</span>
        {unit && <span className="font-mono text-[11px] text-ink-2">{unit}</span>}
      </div>
      <div className="mt-1 text-[10.5px] leading-snug text-ink-2">{sub}</div>
    </div>
  )
}

function AccessBadge({ access }: { access: B2TableRow['access'] }) {
  return (
    <span
      className={cn(
        'justify-self-start whitespace-nowrap rounded px-1.5 py-px text-[9px] font-medium uppercase tracking-wide',
        access === 'ok' ? 'bg-flow/10 text-flow-ink' : 'bg-alert/10 text-alert',
      )}
    >
      {access === 'ok' ? 'Có lối' : 'Bị chắn'}
    </span>
  )
}

const ZONE_ORDER: B2Zone[] = ['mid', 'edge', 'canopy']

export function B2Panel({ b2, b1Total }: B2PanelProps) {
  const s = b2.stats
  const errorCount = b2.issues.filter((i) => i.severity === 'error').length
  const edgeCanopy = s.edge + s.canopy
  const rowsByZone = (z: B2Zone) => b2.table.filter((r) => r.zone === z)

  return (
    <aside className="flex w-[432px] shrink-0 flex-col border-l border-line bg-panel">
      <div className="grid grid-cols-2 gap-px border-b border-line bg-line">
        <Stat
          label="Bãi 2 · đếm từ xe"
          value={fmtInt(s.total)}
          unit={`/ ${fmtInt(B2_TARGET)}`}
          sub={s.total === B2_TARGET ? 'Đúng 1.200 xe — không hơn, không kém' : `Lệch ${fmtInt(s.total - B2_TARGET)} xe so với yêu cầu`}
          tone={s.total === B2_TARGET ? 'flow' : 'alert'}
        />
        <Stat
          label="Khu giữa"
          value={fmtInt(s.mid)}
          unit={`/ ${B2_MID_TARGET}`}
          sub={`${s.clusters} cụm: 106 + 126 + 140 + 140 + 140 xe`}
          tone={s.mid === B2_MID_TARGET ? 'ink' : 'alert'}
        />
        <Stat
          label="Viền + mái che"
          value={fmtInt(edgeCanopy)}
          unit="/ 548"
          sub={`Viền 7 đoạn ${fmtInt(s.edge)} · mái che 4 hàng ${fmtInt(s.canopy)}`}
          tone={edgeCanopy === 548 ? 'ink' : 'alert'}
        />
        <Stat
          label="Toàn dự án"
          value={fmtInt(b1Total + s.total)}
          unit="xe"
          sub={`Bãi 1 ${fmtInt(b1Total)} (giữ nguyên) + Bãi 2 ${fmtInt(s.total)}`}
          tone="ink"
        />
      </div>

      {/* trạng thái kiểm tra */}
      <div
        className={cn(
          'flex items-start gap-2 border-b px-4 py-2.5',
          errorCount > 0 ? 'border-alert/30 bg-alert/[0.05]' : 'border-line-2 bg-panel-2',
        )}
      >
        <span className={cn('mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full', errorCount > 0 ? 'bg-alert/12 text-alert' : 'bg-flow/12 text-flow-ink')} aria-hidden>
          {errorCount > 0 ? <X className="h-3.5 w-3.5" /> : <Info className="h-3.5 w-3.5" />}
        </span>
        <div className="min-w-0">
          <p className={cn('text-[12px] font-semibold leading-snug', errorCount > 0 ? 'text-alert' : 'text-ink')}>
            {errorCount > 0 ? `Bố trí cần kiểm tra — ${errorCount} vướng mắc hình học` : 'Vừa kích thước thực'}
          </p>
          <p className="mt-0.5 text-[11px] leading-relaxed text-ink-2">
            Phác thảo mới: khu giữa 652 + hàng viền 228 + mái che 320 = 1.200 xe. Bản riêng trình bày theo dáng ảnh phác thảo, không dùng để đo kích thước. Các cảnh báo bên dưới kiểm tra mô hình theo ranh PDF và ô đỗ giả định 0,56 × 1,85 m; chưa xác nhận đủ chỗ thực tế.
          </p>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {/* vướng mắc */}
        <section className="border-b border-line-2 px-4 py-3">
          <h3 className="font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-3">Vướng mắc &amp; cần anh/chị quyết</h3>
          <ul className="mt-2 space-y-1.5">
            {b2.issues.map((issue) => (
              <li
                key={issue.code}
                className={cn(
                  'rounded-lg border px-3 py-2',
                  issue.severity === 'error' && 'border-alert/35 bg-alert/[0.045]',
                  issue.severity === 'warn' && 'border-[#e9a13b]/45 bg-[#fdf6ef]',
                  issue.severity === 'info' && 'border-line bg-panel-2',
                )}
              >
                <div className="flex items-start gap-2">
                  <span
                    className={cn(
                      'mt-px flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full',
                      issue.severity === 'error' && 'bg-alert/12 text-alert',
                      issue.severity === 'warn' && 'bg-[#e9a13b]/20 text-[#8a5a12]',
                      issue.severity === 'info' && 'bg-line-2 text-ink-2',
                    )}
                    aria-hidden
                  >
                    {issue.severity === 'info' ? <Info className="h-3 w-3" /> : <TriangleAlert className="h-3 w-3" />}
                  </span>
                  <div className="min-w-0">
                    <p className={cn('text-[11.5px] font-semibold leading-snug', issue.severity === 'error' ? 'text-alert' : 'text-ink')}>{issue.title}</p>
                    <p className="mt-0.5 text-[10.5px] leading-relaxed text-ink-2">{issue.detail}</p>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* bảng đếm */}
        <section className="pb-2">
          <div className="flex items-baseline justify-between px-4 pb-1 pt-3">
            <h3 className="font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-3">Bảng đếm chi tiết Bãi 2</h3>
            <span className="font-mono text-[10px] text-ink-3">xe · sức chứa · lấy xe · ngoài ranh</span>
          </div>

          <div className="grid grid-cols-[62px_minmax(0,1fr)_40px_48px_62px_42px] items-center gap-1.5 border-y border-line bg-panel-2 px-4 py-1.5 font-mono text-[9.5px] font-semibold uppercase tracking-wider text-ink-3">
            <span>Mã hàng</span>
            <span>Hạng mục</span>
            <span className="text-right">Đếm</span>
            <span className="text-right">Tối đa</span>
            <span>Lấy xe</span>
            <span className="text-right">Ngoài</span>
          </div>

          {ZONE_ORDER.map((zone) => {
            const rows = rowsByZone(zone)
            const subtotal = rows.reduce((a, r) => a + r.count, 0)
            const out = rows.reduce((a, r) => a + r.outside, 0)
            return (
              <div key={zone} className="border-b border-line-2">
                <div className="flex items-baseline justify-between bg-panel-2/60 px-4 py-1.5">
                  <span className="text-[11px] font-semibold text-ink">
                    {B2_ZONE_NAME[zone]}
                    {zone === 'mid' && <span className="font-normal text-ink-3"> · 5 cụm, mỗi cụm 2 hàng đấu đầu</span>}
                    {zone === 'canopy' && <span className="font-normal text-ink-3"> · 4 hàng bên trong mái che</span>}
                    {zone === 'edge' && <span className="font-normal text-ink-3"> · 1 hàng mỗi dải</span>}
                  </span>
                  <span className="font-mono text-[11px] font-semibold tabular-nums text-ink">{fmtInt(subtotal)} xe</span>
                </div>
                {rows.map((r) => (
                  <div key={r.id} className="grid grid-cols-[62px_minmax(0,1fr)_40px_48px_62px_42px] items-center gap-1.5 px-4 py-[3px] hover:bg-panel-2">
                    <span className="truncate font-mono text-[10.5px] font-semibold text-ink" title={r.id}>{r.id}</span>
                    <span className="truncate text-[10.5px] text-ink-2" title={`${r.label}${r.note ? ` — ${r.note}` : ''}`}>
                      {r.label}
                    </span>
                    <span className="text-right font-mono text-[11px] font-semibold tabular-nums text-ink">{fmtInt(r.count)}</span>
                    <span className="text-right font-mono text-[10px] tabular-nums text-ink-3">/{r.capacity}</span>
                    <AccessBadge access={r.access} />
                    <span className={cn('text-right font-mono text-[10px] tabular-nums', r.outside > 0 ? 'font-semibold text-alert' : 'text-ink-3')}>
                      {r.outside > 0 ? fmtInt(r.outside) : '—'}
                    </span>
                  </div>
                ))}
                <div className="flex items-center justify-between border-t border-line-2 px-4 py-1 font-mono text-[10.5px] tabular-nums">
                  <span className="text-ink-2">Cộng {B2_ZONE_NAME[zone].toLowerCase()}</span>
                  <span className="font-semibold text-ink">
                    {fmtInt(subtotal)} xe{out > 0 ? <span className="text-alert"> · {fmtInt(out)} xe ngoài ranh</span> : null}
                  </span>
                </div>
              </div>
            )
          })}

          <div className="space-y-1 px-4 py-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11.5px] font-semibold text-ink">Tổng Bãi 2 (đếm từ {fmtInt(s.total)} đối tượng xe)</span>
              <span className={cn('font-mono text-[12px] font-semibold tabular-nums', s.total === B2_TARGET ? 'text-flow-ink' : 'text-alert')}>{fmtInt(s.total)} xe</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[11.5px] text-ink-2">Bãi 1 (giữ nguyên, không sửa)</span>
              <span className="font-mono text-[11.5px] tabular-nums text-ink">{fmtInt(b1Total)} xe</span>
            </div>
            <div className="flex items-center justify-between border-t border-line-2 pt-1">
              <span className="text-[11.5px] font-semibold text-ink">Tổng toàn dự án</span>
              <span className="font-mono text-[12px] font-semibold tabular-nums text-ink">{fmtInt(b1Total + s.total)} xe</span>
            </div>
          </div>
        </section>

        {/* đối chiếu ranh & kích thước */}
        <section className="border-t border-line-2 px-4 py-3">
          <h3 className="font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-3">Ranh · kích thước · phần tạm tính</h3>
          <p className="mt-1.5 text-[11px] leading-relaxed text-ink-2">
            Diện tích đa giác tính được <b className="font-mono text-ink">{fmt(b2.area, 1)} m²</b> (bản vẽ ghi 1.700 m²). Cạnh đáy <b className="font-mono text-ink">44,751 m</b>, cạnh phải <b className="font-mono text-ink">32,700 m</b>, đáy trái <b className="font-mono text-ink">5,851 m</b>, khe với Bãi 1 ở cạnh trên <b className="font-mono text-ink">10,329 m</b>.
          </p>
          <div className="mt-2 divide-y divide-line-2 overflow-hidden rounded-lg border border-line">
            {B2_BOUNDARY_NOTES.map((n) => (
              <div key={n.item} className="flex items-start justify-between gap-3 px-2.5 py-1.5">
                <div className="min-w-0">
                  <div className="text-[11px] leading-snug text-ink">{n.item}</div>
                  <div className="text-[10px] leading-snug text-ink-3">{n.source}</div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="font-mono text-[10.5px] text-ink">{n.value}</div>
                  {n.provisional && <div className="font-mono text-[9px] uppercase tracking-wider text-[#8a5a12]">tạm tính</div>}
                </div>
              </div>
            ))}
          </div>
          <ul className="mt-2.5 space-y-1">
            {b2.notes.map((note) => (
              <li key={note} className="text-[10.5px] leading-relaxed text-ink-3">
                • {note}
              </li>
            ))}
          </ul>
          <p className="mt-2.5 text-[10.5px] leading-relaxed text-ink-3">
            Bản kiểm tra 2D — chưa hoàn thiện phối cảnh 3D Bãi 2 (làm sau khi mặt bằng được duyệt). Bãi 1 vẫn giữ nguyên phiên bản 850 xe (sao lưu: git tag <span className="font-mono">bai1-850-baseline</span>).
          </p>
        </section>
      </div>
    </aside>
  )
}
