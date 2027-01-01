'use client'

import { useEffect, useState } from 'react'
import { Check, Info, RotateCcw, TriangleAlert, X } from 'lucide-react'
import { fmt, fmtInt, type CheckReport, type Issue } from '@/lib/plan/checks'
import { PROVISIONAL_NOTES } from '@/lib/plan/defaults'
import { MID_TARGET, TARGET, ZONES, type PlanModel, type PlanParams, type Row, type ZoneId } from '@/lib/plan/types'
import { cn } from '@/lib/utils'

interface InspectorProps {
  params: PlanParams
  update: (patch: Partial<PlanParams>) => void
  model: PlanModel
  report: CheckReport
  onReset: () => void
}

type Tab = 'layout' | 'counts' | 'checks'

const TABS: { id: Tab; label: string }[] = [
  { id: 'counts', label: 'Bảng đếm' },
  { id: 'layout', label: 'Bố cục' },
  { id: 'checks', label: 'Kiểm tra' },
]

const GATE_LABEL: Record<string, string> = {
  main: 'cổng chính',
  rear: 'cổng sau',
  stadium: 'lối nhà thi đấu',
}

function rowAccessBadge(row: Row, minAccess: number): { label: string; tone: 'ok' | 'alert'; title: string } {
  const a = row.access
  const r = row.retrieval
  const bits: string[] = []
  if (a.rear) bits.push(`sau: ${a.rear.aisle} (${fmt(a.rear.width)} m)`)
  if (a.front) bits.push(`trước: ${a.front.aisle} (${fmt(a.front.width)} m)`)
  if (r.status === 'ok') {
    return { label: a.status === 'rear' ? 'Lối sau' : 'Lối trước', tone: 'ok', title: `Đi bộ ${bits.join(' · ')} → ra ${GATE_LABEL[r.gate ?? ''] ?? r.gate}` }
  }
  if (r.status === 'isolated') {
    return { label: 'Cô lập', tone: 'alert', title: `Chỉ tiếp cận từ lối ${r.aisle} nhưng lối này không nối ra cổng nào` }
  }
  if (r.status === 'narrow') {
    return { label: 'Lối hẹp', tone: 'alert', title: `Lối kề hẹp hơn ${fmt(minAccess)} m — ${bits.join(' · ')}` }
  }
  return { label: 'Không lối', tone: 'alert', title: 'Không có khoảng trống kề hàng (giáp ranh / bồn hoa / hàng khác)' }
}

/** Ô số xe: số cụ thể luôn được ghi rõ; để trống = 0 xe, không tự lấp đầy tối đa. */
function CountInput({ row, flagged, onCommit }: { row: Row; flagged: boolean; onCommit: (n: number) => void }) {
  const [text, setText] = useState(String(row.count))
  const [focused, setFocused] = useState(false)
  useEffect(() => {
    if (!focused) setText(String(row.count))
  }, [row.count, focused])
  const commit = (raw: string) => {
    const t = raw.trim().replace(',', '.')
    const n = Number(t)
    onCommit(t !== '' && Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0)
  }
  return (
    <input
      type="text"
      inputMode="numeric"
      aria-label={`Số xe hàng ${row.id}`}
      value={text}
      onFocus={() => setFocused(true)}
      onChange={(e) => {
        setText(e.target.value)
        if (e.target.value.trim() !== '') commit(e.target.value)
      }}
      onBlur={(e) => {
        setFocused(false)
        commit(e.target.value)
      }}
      className={cn(
        'h-6 w-full rounded border bg-panel px-1 text-right font-mono text-[11.5px] tabular-nums outline-none focus:border-flow focus:ring-2 focus:ring-flow/25',
        flagged ? 'border-alert/70 text-alert' : 'border-line text-ink',
      )}
    />
  )
}

/* --------------------------------------------------------------- số liệu */

function StatCell({ label, value, unit, sub, tone = 'ink' }: { label: string; value: string; unit?: string; sub: string; tone?: 'ink' | 'alert' | 'flow' }) {
  return (
    <div className="bg-panel px-3 py-3">
      <div className="font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-ink-3">{label}</div>
      <div className="mt-1 flex items-baseline gap-1">
        <span className={cn('font-mono text-[27px] font-semibold leading-none tracking-tight tabular-nums', tone === 'alert' ? 'text-alert' : tone === 'flow' ? 'text-flow-ink' : 'text-ink')}>{value}</span>
        {unit && <span className="font-mono text-[11px] text-ink-2">{unit}</span>}
      </div>
      <div className="mt-1.5 text-[11px] leading-snug text-ink-2">{sub}</div>
    </div>
  )
}

/* ------------------------------------------------------------- trường số */

function toText(v: number): string {
  return String(Number(v.toFixed(3)))
}

function NumField({ label, value, onCommit, step = 0.01, min = 0, max = 9999, unit, hint, tone }: { label: string; value: number; onCommit: (v: number) => void; step?: number; min?: number; max?: number; unit?: string; hint?: string; tone?: 'alert' }) {
  const [text, setText] = useState(toText(value))
  useEffect(() => {
    setText(toText(value))
  }, [value])
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[11px] leading-tight text-ink-2">{label}</span>
      <span className="flex items-center gap-1.5">
        <input
          type="text"
          inputMode="decimal"
          value={text}
          onChange={(e) => {
            const raw = e.target.value
            setText(raw)
            const n = Number(raw.replace(',', '.').replace(/\s/g, ''))
            if (raw.trim() !== '' && Number.isFinite(n)) onCommit(Math.min(max, Math.max(min, Math.round(n / step) * step)))
          }}
          onBlur={() => setText(toText(value))}
          className={cn(
            'h-7 w-full rounded-md border bg-panel px-2 font-mono text-[12px] tabular-nums text-ink outline-none transition-colors focus:border-flow focus:ring-2 focus:ring-flow/25',
            tone === 'alert' ? 'border-alert/60' : 'border-line',
          )}
        />
        {unit && <span className="w-6 shrink-0 font-mono text-[10px] text-ink-3">{unit}</span>}
      </span>
      {hint && <span className="text-[10px] leading-tight text-ink-3">{hint}</span>}
    </label>
  )
}

function Section({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-line-2 px-4 py-3.5 first:border-t-0">
      <h3 className="font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-3">{title}</h3>
      {note && <p className="mt-1 text-[11px] leading-relaxed text-ink-3">{note}</p>}
      <div className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-2.5">{children}</div>
    </section>
  )
}

function Segmented<T extends string | number>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="col-span-2 flex gap-1 rounded-lg border border-line bg-panel-2 p-1">
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            'flex-1 rounded-md px-2 py-1 text-[11.5px] font-medium transition-colors',
            o.value === value ? 'bg-ink text-panel shadow-sm' : 'text-ink-2 hover:bg-line-2',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

function ActionButton({ children, onClick, tone = 'quiet' }: { children: React.ReactNode; onClick: () => void; tone?: 'quiet' | 'solid' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'inline-flex items-center justify-center gap-1.5 rounded-md px-2.5 py-1.5 text-[11.5px] font-medium transition-colors',
        tone === 'solid' ? 'bg-ink text-panel hover:bg-ink/85' : 'border border-line bg-panel text-ink hover:bg-line-2',
      )}
    >
      {children}
    </button>
  )
}

/* ------------------------------------------------------------ tab bố cục */

function LayoutTab({ params, update, model, report, onReset }: InspectorProps) {
  const s = report.stats
  const delta = s.needArea - s.lotArea
  return (
    <div>
      <Section
        title="Ranh khu · diện tích"
        note="Bản vẽ ghi cạnh vát 5,784 m ở góc trên–phải, nối cạnh trên với cạnh phải (ngay trên bồn hoa phải). Chiều sâu suy ra để diện tích đa giác đúng bằng diện tích khu."
      >
        <NumField label="Diện tích khu" unit="m²" value={params.lotArea} step={1} min={100} max={20000} onCommit={(v) => update({ lotArea: v })} />
        <div className="col-span-2 rounded-md border border-line bg-panel-2 px-2.5 py-2 text-[11px] leading-relaxed text-ink-2">
          Ranh đa giác: <span className="font-mono text-ink">{fmt(model.lotW, 2)}</span> × <span className="font-mono text-ink">{fmt(model.lotH, 2)}</span> m, vát góc trên–phải{' '}
          <span className="font-mono text-ink">5,784 m</span> = <span className="font-mono text-ink">{fmt(s.lotArea, 0)}</span> m². Bố cục cần{' '}
          <span className="font-mono text-ink">{fmt(s.needW, 2)}</span> × <span className="font-mono text-ink">{fmt(s.needH, 2)}</span> m ={' '}
          <span className={cn('font-mono', s.fits ? 'text-flow-ink' : 'text-alert')}>{fmt(s.needArea, 2)}</span> m²
          {s.fits ? ' — vừa trong ranh.' : delta > 0 ? ` — vượt ${fmt(delta)} m².` : ' — không khớp chiều rộng/sâu.'}
        </div>
        <div className="col-span-2 flex flex-wrap gap-1.5 pt-0.5">
          <ActionButton onClick={onReset}>
            <RotateCcw className="h-3.5 w-3.5" />
            Về mặc định
          </ActionButton>
        </div>
      </Section>

      <Section title="Xe & ô đỗ" note="Kích thước là giả định để kiểm tra, không phải tiêu chuẩn. Thu nhỏ ô đỗ xuống dưới cỡ xe sẽ báo lỗi chồng lấn.">
        <NumField label="Bề rộng ô đỗ" unit="m" value={params.bayW} step={0.01} min={0.3} max={1.6} onCommit={(v) => update({ bayW: v })} />
        <NumField label="Chiều sâu ô đỗ" unit="m" value={params.bayL} step={0.01} min={0.8} max={3.5} onCommit={(v) => update({ bayL: v })} />
        <NumField label="Hình chiếu xe · dài" unit="m" value={params.bikeL} step={0.01} min={0.8} max={3.2} onCommit={(v) => update({ bikeL: v })} />
        <NumField label="Hình chiếu xe · rộng" unit="m" value={params.bikeW} step={0.01} min={0.3} max={1.4} onCommit={(v) => update({ bikeW: v })} />
        <NumField label="Lối tiếp cận tối thiểu" unit="m" value={params.minAccess} step={0.05} min={0.4} max={4} onCommit={(v) => update({ minAccess: v })} hint="Ngưỡng để xét một hàng có lối kề" />
      </Section>

      <Section title="Khu giữa" note="8 cụm, mỗi cụm 2 hàng đấu đầu. Yêu cầu gốc: mỗi hàng đúng 30 xe (tổng 480).">
        <NumField
          label="Số xe mỗi hàng"
          unit="xe"
          value={params.midPerRow}
          step={1}
          min={1}
          max={120}
          onCommit={(v) => {
            const n = Math.round(v)
            const counts = { ...params.counts }
            for (const r of model.rows) if (r.zone === 'mid') counts[r.id] = n
            update({ midPerRow: n, counts })
          }}
          tone={params.midPerRow !== 30 ? 'alert' : undefined}
          hint="Khác 30 sẽ báo lệch yêu cầu 480"
        />
        <Segmented label="Cách xếp 4 cụm trên / 4 cụm dưới" value={params.midColumns} options={[{ value: 1, label: '1 cột × 4 lớp' }, { value: 2, label: '2 cột × 2 lớp' }]} onChange={(v) => update({ midColumns: v })} />
        <NumField label="Lối ngang giữa các lớp cụm" unit="m" value={params.aisleInter} step={0.05} min={0} max={5} onCommit={(v) => update({ aisleInter: v })} />
        <NumField label="Lối vào nhà thi đấu" unit="m" value={params.aisleEntrance} step={0.05} min={0.5} max={4} onCommit={(v) => update({ aisleEntrance: v })} tone={Math.abs(params.aisleEntrance - 1.5) > 0.001 ? 'alert' : undefined} hint="Yêu cầu gốc: 1,50 m" />
      </Section>

      <Section
        title="Viền trên · cổng chính"
        note="2 hàng đấu đầu, thân xe vuông góc cạnh trên; hàng dừng trước làn RA. Cổng chính nằm trên cạnh vát góc trên–phải, không cắt ngang viền trên."
      >
        <NumField label="Lối bao trên" unit="m" value={params.aisleTop} step={0.05} min={0.4} max={5} onCommit={(v) => update({ aisleTop: v })} />
        <NumField
          label="Bề rộng mỗi làn cổng chính"
          unit="m"
          value={params.gateLane}
          step={0.05}
          min={0.6}
          max={3}
          onCommit={(v) => update({ gateLane: v })}
          hint="2 làn: VÀO + RA. Cạnh vát 5,784 m không phải bề rộng cửa."
          tone={Math.abs(params.gateLane - 1.5) > 0.001 ? 'alert' : undefined}
        />
        {(() => {
          const main = model.gates.find((g) => g.id === 'main')
          if (!main?.opening) return null
          return (
            <p className="col-span-2 text-[11px] leading-relaxed text-ink-2">
              Khoảng mở thực <span className="font-mono text-ink">{fmt(main.opening.width)}</span> m (2 × <span className="font-mono text-ink">{fmt(main.lanes[0]?.clearW ?? 0)}</span> m) trên cạnh vát{' '}
              <span className="font-mono text-ink">{fmt(main.edge?.length ?? 0, 3)}</span> m; còn lại là hàng rào và trụ khung, không đặt trụ kiểm soát.
            </p>
          )
        })()}
      </Section>

      <Section
        title="Viền trái / phải"
        note="Hai hàng chạy dọc cạnh, thân xe nằm ngang. Bên phải theo bản gốc: ranh → bồn hoa → 2 hàng → lối đi; hàng trên dừng dưới làn VÀO."
      >
        <NumField label="Lối bao trái" unit="m" value={params.aisleSide} step={0.05} min={0.4} max={5} onCommit={(v) => update({ aisleSide: v })} />
        <NumField
          label="Lối bao phải (làn vào đi tiếp)"
          unit="m"
          value={params.aisleRight}
          step={0.05}
          min={0.4}
          max={5}
          onCommit={(v) => update({ aisleRight: v })}
          hint="Làn VÀO 1,50 m đổ vào lối này rồi xuống bãi"
          tone={params.aisleRight < params.gateLane - 0.001 ? 'alert' : undefined}
        />
        <NumField label="Bề rộng bồn hoa" unit="m" value={params.planter} step={0.05} min={0} max={3} onCommit={(v) => update({ planter: v })} tone={Math.abs(params.planter - 1) > 0.001 ? 'alert' : undefined} hint="Yêu cầu gốc: 1,00 m" />
      </Section>

      <Section title="Cổng sau · cạnh trái" note="Khoảng mở thật trên cạnh trái: ngang lối lưu thông cuối khu giữa (lối bao dưới), ngay trên mái che, thông ra phía nhà thi đấu. Bề rộng chưa được xác nhận nên đang là tạm tính, không lấy từ khung chữ trên ảnh phác thảo.">
        <NumField
          label="Bề rộng cổng sau (tạm tính)"
          unit="m"
          value={params.gateRearW}
          step={0.05}
          min={0.6}
          max={params.aisleBottom}
          onCommit={(v) => update({ gateRearW: v })}
          hint={`Tối đa ${fmt(params.aisleBottom)} m (bề rộng lối bao dưới) để không lấn hàng xe phía trên và không cắt mái che.`}
        />
        {(() => {
          const w = model.gates.find((g) => g.id === 'rear')?.rect.h ?? 0
          return (
            <p className="col-span-2 text-[11px] leading-relaxed text-ink-2">
              Đang mở <span className="font-mono text-ink">{fmt(w)}</span> m ·{' '}
              {Math.abs(w - params.gateRearW) > 0.001 ? 'bị giới hạn bởi lối bao dưới.' : 'giá trị tạm tính, chưa xác nhận.'}
            </p>
          )
        })()}
      </Section>

      <Section title="Dải mái che" note="Phủ toàn bộ chiều ngang phía dưới, từ ranh trái đến ranh phải. Phương án mong muốn: 3 hàng.">
        <Segmented label="Số hàng dưới mái che" value={params.canopyRows} options={[{ value: 3, label: '3 hàng' }, { value: 2, label: '2 hàng' }]} onChange={(v) => update({ canopyRows: v })} />
        <NumField label="Lối trong mái che" unit="m" value={params.aisleCanopy} step={0.05} min={0.4} max={4} onCommit={(v) => update({ aisleCanopy: v })} />
        <NumField label="Lối bao dưới" unit="m" value={params.aisleBottom} step={0.05} min={0.4} max={5} onCommit={(v) => update({ aisleBottom: v })} hint="Nằm ngay trên mái che" />
      </Section>
    </div>
  )
}

/* ----------------------------------------------------------- tab bảng đếm */

function CountsTab({ params, update, model, report }: InspectorProps) {
  const setCount = (row: Row, n: number) => {
    update({ counts: { ...params.counts, [row.id]: Math.max(0, n) } })
  }
  const toggleVerified = (rowId: string, on: boolean) => {
    const next = { ...params.verified }
    if (on) next[rowId] = true
    else delete next[rowId]
    update({ verified: next })
  }

  return (
    <div className="pb-4">
      <div className="flex items-baseline justify-between gap-3 border-b border-line-2 px-4 py-2.5">
        <p className="text-[11px] leading-snug text-ink-2">
          Mỗi hàng có số xe cụ thể (không tự lấp đầy tối đa); ô trống = 0 xe. Nhãn: lối lấy xe có thông ra cổng hay không. Ô tích = đã khảo sát lấy xe được.
        </p>
      </div>
      {ZONES.map((zone) => {
        const zoneRows = model.rows.filter((r) => r.zone === zone.id)
        if (zoneRows.length === 0) return null
        const groups = model.groups.filter((g) => g.zone === zone.id)
        const zoneCount = zoneRows.reduce((s, r) => s + r.count, 0)
        return (
          <section key={zone.id}>
            <div className="sticky top-0 z-10 flex items-baseline justify-between border-y border-line bg-panel-2 px-4 py-1.5 first:border-t-0">
              <h3 className="text-[12px] font-semibold text-ink">{zone.name}</h3>
              <span className="font-mono text-[11px] tabular-nums text-ink">
                <span className={cn('font-semibold', zone.id === 'mid' && zoneCount !== MID_TARGET ? 'text-alert' : 'text-ink')}>{fmtInt(zoneCount)}</span> xe
              </span>
            </div>
            {groups.map((g) => {
              const rows = zoneRows.filter((r) => r.group === g.id)
              const groupCount = rows.reduce((s, r) => s + r.count, 0)
              return (
                <div key={g.id} className="border-b border-line-2 last:border-b-0">
                  <div className="flex items-baseline justify-between gap-2 px-4 pb-0.5 pt-2">
                    <span className="text-[11px] font-medium text-ink-2">
                      <span className="font-mono text-ink-2">{g.id}</span> · {g.label}
                    </span>
                    <span className="font-mono text-[11px] font-semibold tabular-nums text-ink">{fmtInt(groupCount)}</span>
                  </div>
                  {rows.map((row) => {
                    const badge = rowAccessBadge(row, params.minAccess)
                    const verified = !!params.verified[row.id]
                    return (
                      <div key={row.id} className="grid grid-cols-[34px_minmax(0,1fr)_54px_26px_62px_18px] items-center gap-1.5 px-4 py-[3px] hover:bg-panel-2">
                        <span className="font-mono text-[11px] font-semibold text-ink">{row.id}</span>
                        <span className="truncate text-[10.5px] text-ink-3" title={badge.title}>
                          {row.label}
                        </span>
                        <CountInput row={row} flagged={row.count > row.capacity || !!report.rowFlags[row.id]?.length} onCommit={(n) => setCount(row, n)} />
                        <span className="font-mono text-[10px] tabular-nums text-ink-3">/{row.capacity}</span>
                        <span
                          title={badge.title}
                          className={cn(
                            'justify-self-start whitespace-nowrap rounded px-1.5 py-px text-[9.5px] font-medium uppercase tracking-wide',
                            badge.tone === 'ok' && 'bg-flow/10 text-flow-ink',
                            badge.tone === 'alert' && 'bg-alert/10 text-alert',
                          )}
                        >
                          {badge.label}
                        </span>
                        <input
                          type="checkbox"
                          checked={verified}
                          onChange={(e) => toggleVerified(row.id, e.target.checked)}
                          aria-label={`Đã kiểm tra lấy xe hàng ${row.id}`}
                          title="Đã khảo sát: lấy xe được"
                          className="h-3.5 w-3.5 accent-[#1c7a43]"
                        />
                      </div>
                    )
                  })}
                </div>
              )
            })}
          </section>
        )
      })}
    </div>
  )
}

/* ---------------------------------------------------------- tab kiểm tra */

const ISSUE_ICON: Record<Issue['severity'], React.ReactNode> = {
  ok: <Check className="h-3.5 w-3.5" />,
  warn: <TriangleAlert className="h-3.5 w-3.5" />,
  error: <X className="h-3.5 w-3.5" />,
  info: <Info className="h-3.5 w-3.5" />,
}

function ChecksTab({ model, report }: InspectorProps) {
  const s = report.stats
  return (
    <div className="px-4 py-3">
      <div className="mb-3 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line">
        {[
          { k: 'Tổng xe', v: fmtInt(s.total), note: `mục tiêu ${TARGET}` },
          { k: 'Khu giữa', v: fmtInt(s.midCount), note: `yêu cầu ${MID_TARGET}` },
          { k: 'Bố cục', v: fmt(s.needArea, 0), note: 'm²' },
          { k: 'Khu', v: fmt(s.lotArea, 0), note: 'm²' },
        ].map((c) => (
          <div key={c.k} className="bg-panel px-2.5 py-2">
            <div className="font-mono text-[9.5px] uppercase tracking-widest text-ink-3">{c.k}</div>
            <div className="font-mono text-[17px] font-semibold leading-tight tabular-nums text-ink">{c.v}</div>
            <div className="text-[10px] text-ink-3">{c.note}</div>
          </div>
        ))}
      </div>

      <div className="mb-3 overflow-hidden rounded-lg border border-line">
        <div className="flex items-baseline justify-between border-b border-line bg-panel-2 px-3 py-1.5">
          <h3 className="font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-3">Số lượng theo khu</h3>
          <span className="font-mono text-[10px] text-ink-3">xe</span>
        </div>
        {s.zoneStats.map((z) => (
          <div key={z.zone} className="flex items-center justify-between gap-3 border-b border-line-2 px-3 py-1.5">
            <span className="text-[11.5px] text-ink-2">{z.name}</span>
            <span className="font-mono text-[11.5px] tabular-nums text-ink">
              <span className={cn('font-semibold', z.zone === 'mid' && z.count !== MID_TARGET ? 'text-alert' : undefined)}>{fmtInt(z.count)}</span>
            </span>
          </div>
        ))}
        <div className="flex items-center justify-between gap-3 border-b border-line-2 px-3 py-1.5">
          <span className="text-[11.5px] text-ink-2">Có lối lấy xe thông ra cổng</span>
          <span className="font-mono text-[11.5px] tabular-nums text-ink">
            <span className={cn('font-semibold', s.retrievalProblemBikes > 0 ? 'text-alert' : undefined)}>{fmtInt(s.retrievableBikes)}</span>
            <span className="text-ink-3"> / {fmtInt(s.total)}</span>
          </span>
        </div>
        <div className="flex items-center justify-between gap-3 bg-panel-2 px-3 py-1.5">
          <span className="text-[11.5px] font-semibold text-ink">Tổng cộng</span>
          <span className="font-mono text-[11.5px] font-semibold tabular-nums text-ink">{fmtInt(s.total)} xe</span>
        </div>
      </div>

      <ul className="space-y-1.5">
        {report.issues.map((issue) => (
          <li
            key={issue.id}
            className={cn(
              'rounded-lg border px-3 py-2',
              issue.severity === 'error' && 'border-alert/35 bg-alert/[0.045]',
              issue.severity === 'warn' && 'border-alert/25 bg-[#fdf6ef]',
              issue.severity === 'ok' && 'border-line bg-panel',
              issue.severity === 'info' && 'border-line bg-panel-2',
            )}
          >
            <div className="flex items-start gap-2">
              <span
                className={cn(
                  'mt-px flex h-5 w-5 shrink-0 items-center justify-center rounded-full',
                  issue.severity === 'ok' && 'bg-flow/12 text-flow-ink',
                  issue.severity === 'warn' && 'bg-[#e9a13b]/20 text-[#8a5a12]',
                  issue.severity === 'error' && 'bg-alert/12 text-alert',
                  issue.severity === 'info' && 'bg-line-2 text-ink-2',
                )}
                aria-hidden
              >
                {ISSUE_ICON[issue.severity]}
              </span>
              <div className="min-w-0">
                <p className={cn('text-[12px] font-semibold leading-snug', issue.severity === 'error' ? 'text-alert' : 'text-ink')}>{issue.title}</p>
                {issue.detail && <p className="mt-0.5 text-[11px] leading-relaxed text-ink-2">{issue.detail}</p>}
                {issue.rowIds && issue.rowIds.length > 0 && (
                  <p className="mt-1 font-mono text-[10px] leading-relaxed text-ink-3">
                    {issue.rowIds.slice(0, 40).join(' · ')}
                    {issue.rowIds.length > 40 ? ` … +${issue.rowIds.length - 40}` : ''}
                  </p>
                )}
                {issue.bikeIds && issue.bikeIds.length > 0 && (
                  <p className="mt-1 font-mono text-[10px] leading-relaxed text-ink-3">
                    {issue.bikeIds.slice(0, 14).join(' ')}
                    {issue.bikeIds.length > 14 ? ` … +${issue.bikeIds.length - 14} xe` : ''}
                  </p>
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-5 rounded-lg border border-line bg-panel-2 px-3 py-2.5">
        <h3 className="font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-alert">Dựng tạm — cần đối chiếu</h3>
        <ul className="mt-1.5 space-y-1.5">
          {PROVISIONAL_NOTES.map((n) => (
            <li key={n.item} className="text-[11px] leading-relaxed text-ink-2">
              <span className="font-medium text-ink">{n.item}:</span> {n.note}
            </li>
          ))}
        </ul>
      </div>

      <p className="mt-3 text-[10.5px] leading-relaxed text-ink-3">
        Kiểm tra hình học (ranh, chồng lấn, bồn hoa, lối đi, lối kề) chỉ dựa trên toạ độ dựng từ tham số. Không thay thế khảo sát hiện trường, không phải bản CAD đã thẩm định và không xác nhận điều kiện PCCC.
      </p>
      {s.otherArea > 0.05 && <p className="mt-1.5 font-mono text-[10px] text-ink-3">Diện tích chưa phân loại: {fmt(s.otherArea, 2)} m²</p>}
      <p className="sr-only">{model.bikes.length} đối tượng xe</p>
    </div>
  )
}

/* --------------------------------------------------------------- vỏ panel */

export function Inspector(props: InspectorProps) {
  const [tab, setTab] = useState<Tab>('counts')
  const s = props.report.stats
  const totalRows = props.model.rows.filter((r) => r.count > 0).length
  const errorCount = props.report.issues.filter((i) => i.severity === 'error').length
  return (
    <aside className="flex w-full lg:w-[404px] shrink-0 flex-col lg:border-l border-line bg-panel">
      <div className="grid grid-cols-2 gap-px border-b border-line bg-line">
        <StatCell
          label="Tổng xe · từ dữ liệu"
          value={fmtInt(s.total)}
          unit="xe"
          sub={s.delta === 0 ? `Đúng mục tiêu ${TARGET} xe` : s.delta > 0 ? `Vượt ${fmtInt(s.delta)} xe so với mục tiêu ${TARGET}` : `Thiếu ${fmtInt(-s.delta)} xe so với mục tiêu ${TARGET}`}
          tone={s.delta === 0 ? 'flow' : 'alert'}
        />
        <StatCell
          label="Khu giữa"
          value={fmtInt(s.midCount)}
          unit={`/ ${MID_TARGET}`}
          sub={s.midCount === MID_TARGET ? '8 cụm × 2 hàng × 30 xe — đúng yêu cầu' : `Lệch ${fmtInt(s.midCount - MID_TARGET)} so với yêu cầu 480`}
          tone={s.midCount === MID_TARGET ? 'ink' : 'alert'}
        />
        <StatCell
          label="Diện tích bố cục"
          value={fmt(s.needArea, 2)}
          unit="m²"
          sub={s.fits ? `Vừa khu ${fmt(s.lotArea, 0)} m² (${fmt(s.needW, 2)} × ${fmt(s.needH, 2)} m)` : `Vượt khu ${fmt(s.lotArea, 0)} m² — xem lỗi trên hình`}
          tone={s.fits ? 'ink' : 'alert'}
        />
        <StatCell
          label="Kiểm tra hình học"
          value={errorCount === 0 ? '0 lỗi' : `${errorCount} lỗi`}
          sub={`${s.retrievalProblemRows.length} hàng chưa lấy được xe · ${fmtInt(s.retrievableBikes)}/${fmtInt(s.total)} xe có lối · ${s.verifiedRows}/${totalRows} hàng đã xác nhận`}
          tone={errorCount === 0 ? 'ink' : 'alert'}
        />
      </div>

      <div role="tablist" aria-label="Bảng điều khiển" className="flex shrink-0 border-b border-line px-2 overflow-x-auto">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              'relative px-3 py-2.5 text-[12px] font-medium transition-colors whitespace-nowrap',
              tab === t.id ? 'text-ink' : 'text-ink-3 hover:text-ink-2',
            )}
          >
            {t.label}
            {t.id === 'checks' && errorCount > 0 && <span className="ml-1.5 inline-block h-1.5 w-1.5 rounded-full bg-alert align-middle" aria-label={`${errorCount} lỗi`} />}
            {tab === t.id && <span className="absolute inset-x-2 bottom-0 h-[2px] rounded-full bg-ink" />}
          </button>
        ))}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {tab === 'counts' && <CountsTab {...props} />}
        {tab === 'layout' && <LayoutTab {...props} />}
        {tab === 'checks' && <ChecksTab {...props} />}
      </div>
    </aside>
  )
}

export type { ZoneId }
