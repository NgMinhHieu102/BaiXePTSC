'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import { Box, FileCode, FileImage, Hash, Layers, Maximize, Printer, Ruler, Square, ZoomIn, ZoomOut } from 'lucide-react'
import { fmt, runChecks } from '@/lib/plan/checks'
import { DEFAULT_PARAMS } from '@/lib/plan/defaults'
import { downloadBlob, downloadText, sheetToPngBlob, sheetToSvgString } from '@/lib/plan/export'
import { buildModel } from '@/lib/plan/build'
import { buildB2 } from '@/lib/plan/bai2'
import type { PlanParams } from '@/lib/plan/types'
import { Inspector } from './Inspector'
import { OverviewContent, OverviewSvg, overviewGeometry } from './OverviewSvg'
import { SheetContent, SheetSvg, sheetGeometry, type SheetView } from './SheetSvg'
import { cn } from '@/lib/utils'

const MIN_SCALE = 6
const MAX_SCALE = 220

const Park3D = dynamic(() => import('@/components/park3d/Park3D').then((m) => m.Park3D), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center bg-[#dce7ec] font-mono text-[11.5px] text-ink-2">Đang dựng mô hình 3D…</div>
  ),
})

const Lot2Park3D = dynamic(() => import('@/components/park3d/Lot2Park3D').then(m => m.Lot2Park3D), {
  ssr: false,
  loading: () => <div className="flex flex-1 items-center justify-center bg-panel-2 text-sm text-ink-2">Đang tải phối cảnh 3D Bãi 2…</div>,
})

const CombinedPark3D = dynamic(() => import('@/components/park3d/CombinedPark3D').then(m => m.CombinedPark3D), {
  ssr: false,
  loading: () => <div className="flex flex-1 items-center justify-center bg-panel-2 text-sm text-ink-2">Đang tải mô hình 3D tổng thể hai bãi…</div>,
})

interface ZoomView {
  scale: number
  cx: number
  cy: number
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v))
}

function ToolButton({ onClick, active, label, title, children }: { onClick: () => void; active?: boolean; label: string; title: string; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-label={title}
      aria-pressed={active}
      className={cn(
        'inline-flex h-7 md:h-8 shrink-0 items-center whitespace-nowrap gap-1 md:gap-1.5 rounded-md px-1.5 md:px-2 text-[10.5px] md:text-[11.5px] font-medium transition-colors',
        active ? 'bg-ink text-panel' : 'text-ink-2 hover:bg-line-2 hover:text-ink',
      )}
    >
      {children}
      <span className="hidden xl:inline">{label}</span>
    </button>
  )
}

type Scope = 'b1' | 'b2' | 'all3d'

const SCOPES: { id: Scope; label: string; title: string }[] = [
  { id: 'b1', label: 'Bãi 1', title: 'Bãi 1 — 1.524 m² · 850 xe (giữ nguyên)' },
  { id: 'b2', label: 'Bãi 2', title: 'Bãi 2 — 1.700 m² · bản kiểm tra 2D' },
  { id: 'all3d', label: '3D tổng thể', title: 'Ghép mô hình Bãi 1 và Bãi 2 · 2.050 xe' },
]

export function PlanWorkspace({initialScope='b2',initialMode='2d'}:{initialScope?:Scope;initialMode?:'2d'|'3d'}={}) {
  const [params, setParams] = useState<PlanParams>(DEFAULT_PARAMS)
  const [mode, setMode] = useState<'2d' | '3d'>(initialMode)
  const [scope, setScope] = useState<Scope>(initialScope)
  const [view, setView] = useState<SheetView>({ canopy: true, dims: true, ids: false })
  const [zoomView, setZoomView] = useState<ZoomView | null>(null)
  const [size, setSize] = useState({ w: 960, h: 800 })
  const [date, setDate] = useState('')
  const [busy, setBusy] = useState(false)
  const [mobileDrawer, setMobileDrawer] = useState(false)
  const export3dRef = useRef<(() => Promise<void>) | null>(null)

  const registerExport3d = useCallback((fn: (() => Promise<void>) | null) => {
    export3dRef.current = fn
  }, [])

  const model = useMemo(() => buildModel(params), [params])
  const report = useMemo(() => runChecks(model), [model])
  const b2 = useMemo(() => buildB2(), [])
  const geom = useMemo(() => (scope === 'b1' ? sheetGeometry(model) : overviewGeometry(b2, model.H, 'b2')), [scope, b2, model])

  const wrapRef = useRef<HTMLDivElement>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const dragRef = useRef<{ id: number; x: number; y: number; cx: number; cy: number } | null>(null)
  const zoomViewRef = useRef<ZoomView | null>(null)
  const fitRef = useRef<ZoomView>({ scale: 14, cx: 0, cy: 0 })

  useEffect(() => {
    const d = new Date()
    setDate(`${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`)
  }, [])

  useEffect(() => {
    setZoomView(null)
  }, [scope])

  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const measure = () => {
      const w=el.clientWidth,h=el.clientHeight
      if(w>0&&h>0)setSize({w,h})
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [mode])

  const fit = useMemo<ZoomView>(() => {
    const scale = Math.min(Math.max(1,size.w) / geom.SW, Math.max(1,size.h) / geom.SH) * 0.97
    return { scale, cx: geom.SW / 2, cy: geom.SH / 2 }
  }, [size, geom])

  const cur = zoomView ?? fit
  const vbW = Math.max(1,size.w) / cur.scale
  const vbH = Math.max(1,size.h) / cur.scale
  const viewBox = `${(cur.cx - vbW / 2).toFixed(4)} ${(cur.cy - vbH / 2).toFixed(4)} ${vbW.toFixed(4)} ${vbH.toFixed(4)}`

  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const rect = el.getBoundingClientRect()
      const px = e.clientX - rect.left
      const py = e.clientY - rect.top
      const base = zoomViewRef.current ?? fitRef.current
      const wx = base.cx + (px - size.w / 2) / base.scale
      const wy = base.cy + (py - size.h / 2) / base.scale
      const factor = Math.exp(-e.deltaY * 0.0014)
      const scale = clamp(base.scale * factor, MIN_SCALE, MAX_SCALE)
      setZoomView({ scale, cx: wx - (px - size.w / 2) / scale, cy: wy - (py - size.h / 2) / scale })
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [size])

  zoomViewRef.current = zoomView
  fitRef.current = fit

  const zoomBy = useCallback(
    (factor: number) => {
      setZoomView((prev) => {
        const base = prev ?? fitRef.current
        return { scale: clamp(base.scale * factor, MIN_SCALE, MAX_SCALE), cx: base.cx, cy: base.cy }
      })
    },
    [],
  )

  const update = useCallback((patch: Partial<PlanParams>) => {
    setParams((p) => ({ ...p, ...patch }))
  }, [])

  const reset = useCallback(() => {
    setParams(DEFAULT_PARAMS)
    setZoomView(null)
  }, [])

  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return
    ;(e.currentTarget as Element).setPointerCapture?.(e.pointerId)
    dragRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY, cx: cur.cx, cy: cur.cy }
  }
  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const d = dragRef.current
    if (!d || d.id !== e.pointerId) return
    setZoomView({ scale: cur.scale, cx: d.cx - (e.clientX - d.x) / cur.scale, cy: d.cy - (e.clientY - d.y) / cur.scale })
  }
  const endDrag = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragRef.current?.id === e.pointerId) dragRef.current = null
  }

  const fileBase = scope === 'b2' ? 'bai-xe-may-bai2-1700m2' : 'bai-xe-may-1524m2'

  const exportSvg = () => {
    const svg = svgRef.current
    if (!svg) return
    downloadText(sheetToSvgString(svg, geom.SW, geom.SH), `${fileBase}.svg`, 'image/svg+xml')
  }

  const exportPng = async () => {
    const svg = svgRef.current
    if (!svg || busy) return
    setBusy(true)
    try {
      const blob = await sheetToPngBlob(svg, geom.SW, geom.SH, 4961 / geom.SH)
      downloadBlob(blob, `${fileBase}.png`)
    } finally {
      setBusy(false)
    }
  }

  const zoomPct = Math.round((cur.scale / fit.scale) * 100)
  const errorBanner = !report.stats.fits

  return (
    <>
      <div className="screen-root flex h-dvh flex-col overflow-hidden bg-desk text-ink">
        {/* ------------------------------------------------ thanh tiêu đề */}
        <header className="flex h-auto md:h-13 shrink-0 items-center gap-2 md:gap-4 border-b border-line bg-panel px-2 py-2 md:px-4 md:py-0 flex-wrap md:flex-nowrap">
          <div className="flex min-w-0 items-center gap-2 md:gap-3 flex-1 md:flex-initial">
            <span className="flex h-7 w-7 md:h-8 md:w-8 shrink-0 items-center justify-center rounded-md bg-ink text-panel">
              <svg viewBox="0 0 20 20" className="h-3.5 w-3.5 md:h-4.5 md:w-4.5" aria-hidden fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round">
                <circle cx="5" cy="14.5" r="2.6" />
                <circle cx="15" cy="14.5" r="2.6" />
                <path d="M5 14.5 8 8h4l1.6 3.2M8 8 6.6 5.6H5M12 8l3 6.5" />
                <path d="M11.2 5.4h2.2" />
              </svg>
            </span>
            <div className="min-w-0 leading-tight">
              <div className="truncate font-mono text-[8px] md:text-[9.5px] font-medium uppercase tracking-[0.14em] text-ink-3">
                {mode === '3d'
                  ? scope === 'all3d' ? 'PTSC M&C · Bãi 1 + Bãi 2 · Phối cảnh 3D tổng thể' : `PTSC M&C · Bãi ${scope === 'b2' ? '2 · 1.700' : '1 · 1.524'} m² · Phối cảnh 3D`
                  : scope === 'b2'
                      ? 'PTSC M&C · Bãi xe máy 1.700 m² · Bãi 2'
                      : 'PTSC M&C · Bãi xe máy 1.524 m² · Bãi 1'}
              </div>
              <h1 className="whitespace-nowrap text-[13px] md:text-[15px] font-semibold tracking-tight text-ink">
                {mode === '3d'
                  ? scope === 'all3d' ? `3D tổng thể · ${(model.bikes.length+b2.stats.total).toLocaleString('vi-VN')} xe` : `Phối cảnh 3D Bãi ${scope === 'b2' ? '2 · 1.200 xe' : '1 · 850 xe'}`
                  : scope === 'b2'
                      ? `Bãi 2 · ${b2.stats.total} xe · mặt bằng riêng`
                      : 'Bãi 1 · 850 xe · mặt bằng riêng'}
              </h1>
            </div>
          </div>

          <div role="group" aria-label="Chế độ xem" className="inline-flex items-center rounded-md border border-line bg-panel-2 p-0.5 order-3 md:order-none md:ml-2">
            <button
              type="button"
              onClick={() => { if(scope === 'all3d')setScope('b2');setMode('2d') }}
              aria-pressed={mode === '2d'}
              className={cn(
                'inline-flex h-6 md:h-7 shrink-0 items-center gap-1 md:gap-1.5 whitespace-nowrap rounded px-1.5 md:px-2.5 text-[11px] md:text-[12px] font-medium transition-colors',
                mode === '2d' ? 'bg-ink text-panel' : 'text-ink-2 hover:text-ink',
              )}
            >
              <Square className="h-3 w-3 md:h-3.5 md:w-3.5" />
              <span className="hidden xs:inline">Mặt bằng</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('3d')}
              aria-pressed={mode === '3d'}
              className={cn(
                'inline-flex h-6 md:h-7 shrink-0 items-center gap-1 md:gap-1.5 whitespace-nowrap rounded px-1.5 md:px-2.5 text-[11px] md:text-[12px] font-medium transition-colors',
                mode === '3d' ? 'bg-ink text-panel' : 'text-ink-2 hover:text-ink',
              )}
            >
              <Box className="h-3 w-3 md:h-3.5 md:w-3.5" />
              <span className="hidden xs:inline">3D</span>
            </button>
          </div>

          {(
            <div role="group" aria-label="Phạm vi bản vẽ" className="inline-flex items-center rounded-md border border-line bg-panel-2 p-0.5">
              {SCOPES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {setScope(s.id);if(s.id === 'all3d')setMode('3d')}}
                  aria-pressed={scope === s.id}
                  title={s.title}
                  className={cn(
                    'inline-flex h-6 md:h-7 shrink-0 items-center whitespace-nowrap rounded px-1.5 md:px-2.5 text-[11px] md:text-[12px] font-medium transition-colors',
                    scope === s.id ? 'bg-ink text-panel' : 'text-ink-2 hover:text-ink',
                  )}
                >
                  {s.label}
                </button>
              ))}
            </div>
          )}

          <div className="ml-auto flex items-center gap-1 md:gap-1.5 w-full md:w-auto justify-end order-last md:order-none">
            {mode === '2d' ? (
              <>
                <button
                  type="button"
                  onClick={exportSvg}
                  className="inline-flex h-7 md:h-8 shrink-0 items-center whitespace-nowrap gap-1 md:gap-1.5 rounded-md border border-line bg-panel px-2 md:px-2.5 text-[11px] md:text-[12px] font-medium text-ink transition-colors hover:bg-line-2"
                >
                  <FileCode className="h-3 w-3 md:h-3.5 md:w-3.5" />
                  <span className="hidden md:inline">Xuất SVG</span>
                </button>
                <button
                  type="button"
                  onClick={exportPng}
                  disabled={busy}
                  className="inline-flex h-7 md:h-8 shrink-0 items-center whitespace-nowrap gap-1 md:gap-1.5 rounded-md border border-line bg-panel px-2 md:px-2.5 text-[11px] md:text-[12px] font-medium text-ink transition-colors hover:bg-line-2 disabled:opacity-50"
                >
                  <FileImage className="h-3 w-3 md:h-3.5 md:w-3.5" />
                  <span className="hidden md:inline">{busy ? 'Đang xuất…' : 'Xuất PNG'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  title="In khổ A3, ẩn toàn bộ nút và bảng chỉnh sửa. Trong hộp thoại in: chọn A3, tỉ lệ 100%, bỏ đầu trang/chân trang."
                  className="inline-flex h-7 md:h-8 shrink-0 items-center whitespace-nowrap gap-1 md:gap-1.5 rounded-md bg-ink px-2 md:px-3 text-[11px] md:text-[12px] font-semibold text-panel transition-colors hover:bg-ink/85"
                >
                  <Printer className="h-3 w-3 md:h-3.5 md:w-3.5" />
                  <span className="hidden sm:inline">In PDF</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => export3dRef.current?.()}
                  className="inline-flex h-7 md:h-8 shrink-0 items-center whitespace-nowrap gap-1 md:gap-1.5 rounded-md bg-ink px-2 md:px-3 text-[11px] md:text-[12px] font-semibold text-panel transition-colors hover:bg-ink/85"
                >
                  <FileImage className="h-3 w-3 md:h-3.5 md:w-3.5" />
                  <span className="hidden sm:inline">Xuất PNG</span>
                </button>
                {scope !== 'all3d' && (<button
                  type="button"
                  onClick={() => window.print()}
                  title="Trang in A3 luôn dùng bản mặt bằng 2D sạch."
                  className="inline-flex h-7 md:h-8 shrink-0 items-center whitespace-nowrap gap-1 md:gap-1.5 rounded-md border border-line bg-panel px-2 md:px-2.5 text-[11px] md:text-[12px] font-medium text-ink transition-colors hover:bg-line-2"
                >
                  <Printer className="h-3 w-3 md:h-3.5 md:w-3.5" />
                  <span className="hidden sm:inline">In PDF</span>
                </button>)}
              </>
            )}
          </div>
        </header>

        {/* ------------------------------------------------- vùng làm việc */}
        {mode === '3d' ? (
          <div className="flex min-h-0 flex-1 relative">
            {scope === 'all3d' ? <CombinedPark3D model={model} registerExport={registerExport3d}/> : scope === 'b2' ? <Lot2Park3D registerExport={registerExport3d}/> : <Park3D model={model} report={report} registerExport={registerExport3d} />}
            
            {/* Mobile Inspector Button for 3D view - chỉ Bãi 1 */}
            {scope === 'b1' && (
              <div className="lg:hidden absolute bottom-4 right-4 z-50">
                <button
                  onClick={() => setMobileDrawer(true)}
                  className="flex h-14 w-14 items-center justify-center rounded-full bg-ink text-panel shadow-lg hover:bg-ink/90 transition-colors"
                  aria-label="Mở bảng điều khiển"
                >
                  <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2}>
                    <rect x="3" y="3" width="7" height="7" rx="1" />
                    <rect x="14" y="3" width="7" height="7" rx="1" />
                    <rect x="14" y="14" width="7" height="7" rx="1" />
                    <rect x="3" y="14" width="7" height="7" rx="1" />
                  </svg>
                </button>
              </div>
            )}
          </div>
        ) : (
        <div className="flex min-h-0 flex-1">
          <div className="flex min-w-0 flex-1 flex-col">
            {/* thanh công cụ */}
            <div className="flex h-10 md:h-11 shrink-0 items-center gap-0.5 border-b border-line bg-panel px-2 md:px-3 overflow-x-auto">
              <ToolButton onClick={() => zoomBy(1.3)} label="Phóng to" title="Phóng to">
                <ZoomIn className="h-3.5 w-3.5" />
              </ToolButton>
              <ToolButton onClick={() => zoomBy(1 / 1.3)} label="Thu nhỏ" title="Thu nhỏ">
                <ZoomOut className="h-3.5 w-3.5" />
              </ToolButton>
              <ToolButton onClick={() => setZoomView(null)} label="Vừa màn hình" title="Vừa màn hình">
                <Maximize className="h-3.5 w-3.5" />
              </ToolButton>
              <span className="mx-0.5 md:mx-1 h-5 w-px bg-line" aria-hidden />
              <span className="w-8 md:w-10 text-right font-mono text-[10px] md:text-[11px] tabular-nums text-ink-2" aria-live="polite">
                {zoomPct}%
              </span>
              <span className="mx-1 md:mx-2 h-5 w-px bg-line" aria-hidden />
              <ToolButton onClick={() => setView((v) => ({ ...v, canopy: !v.canopy }))} active={view.canopy} label="Mái che" title="Bật/tắt lớp mái che">
                <Layers className="h-3.5 w-3.5" />
              </ToolButton>
              <ToolButton onClick={() => setView((v) => ({ ...v, dims: !v.dims }))} active={view.dims} label="Kích thước" title="Bật/tắt kích thước">
                <Ruler className="h-3.5 w-3.5" />
              </ToolButton>
              <ToolButton onClick={() => setView((v) => ({ ...v, ids: !v.ids }))} active={view.ids} label="Mã xe" title="Bật/tắt mã từng xe">
                <Hash className="h-3.5 w-3.5" />
              </ToolButton>
              <span className="ml-auto hidden items-center gap-1.5 font-mono text-[10.5px] text-ink-3 lg:flex whitespace-nowrap">
                Cuộn để phóng to · kéo để di chuyển · nhấp đúp để phóng nhanh
              </span>
            </div>

          <div ref={wrapRef} className="relative min-h-0 min-w-0 flex-1 overflow-hidden bg-[#e7e9e2]">
            <svg
              ref={svgRef}
              xmlns="http://www.w3.org/2000/svg"
              viewBox={viewBox}
              preserveAspectRatio="xMidYMid meet"
              role="img"
              aria-label={
                scope === 'b2'
                    ? `Mặt bằng Bãi 2 1.700 m² — ${b2.stats.total} xe`
                    : `Mặt bằng bãi xe máy 1.524 m² — ${report.stats.total} xe`
              }
              className="block h-full w-full cursor-grab touch-none select-none active:cursor-grabbing"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              onDoubleClick={() => zoomBy(1.6)}
            >
              {scope === 'b1' ? (
                <SheetContent model={model} report={report} view={view} prefix="scr" date={date} />
              ) : (
                <OverviewContent b1={model} b1Report={report} b2={b2} scope="b2" view={view} prefix="scr" date={date} />
              )}
            </svg>

            {scope === 'b1' && errorBanner && (
              <div className="absolute left-1/2 top-2 md:top-4 z-10 flex max-w-[90%] md:max-w-[560px] -translate-x-1/2 items-start gap-1.5 md:gap-2 rounded-lg border border-alert/40 bg-[#fdf3ef] px-2 py-1.5 md:px-3 md:py-2 text-[10px] md:text-[11.5px] leading-snug text-alert shadow-sm">
                <span className="mt-px font-mono font-bold">!</span>
                <span>
                  Bố cục cần <b className="font-mono">{fmt(report.stats.needArea, 0)} m²</b> nhưng khu chỉ có <b className="font-mono">{fmt(report.stats.lotArea, 0)} m²</b>. Phần vượt
                  {report.stats.needArea > report.stats.lotArea ? ` ${fmt(report.stats.needArea - report.stats.lotArea, 0)} m²` : ''} được vẽ nguyên vẹn ra ngoài ranh và khoanh đỏ — không cắt hình để che lỗi.
                </span>
              </div>
            )}
            {/* chân vùng vẽ */}
            <div className="pointer-events-none absolute inset-x-2 md:inset-x-4 bottom-2 md:bottom-3 z-10 flex flex-col md:flex-row items-start md:items-end justify-between gap-2 md:gap-4">
              <div className="pointer-events-auto flex items-center gap-1.5 md:gap-2 rounded-lg border border-line bg-panel/92 px-2 md:px-2.5 py-1 md:py-1.5 text-[9px] md:text-[10.5px] text-ink-2 shadow-sm backdrop-blur">
                <span className="flex items-center gap-1 md:gap-1.5" aria-hidden>
                  <span className="block h-1 border-x border-b border-ink/60" style={{ width: `${Math.round(5 * cur.scale)}px` }} />
                  <span className="font-mono">5 m</span>
                </span>
              </div>
              <p className="pointer-events-auto rounded-lg border border-line bg-panel/92 px-2 md:px-2.5 py-1 md:py-1.5 text-[9px] md:text-[10.5px] text-ink-2 shadow-sm backdrop-blur">
                Bản kiểm tra nội bộ — không phải CAD đã thẩm định, không xác nhận PCCC.
              </p>
            </div>
          </div>
          </div>

          {scope === 'b1' && <div className="hidden lg:block"><Inspector params={params} update={update} model={model} report={report} onReset={reset} /></div>}

          {/* Mobile Inspector Button - chỉ hiện cho Bãi 1 trên mobile, ở chế độ 2D */}
          {scope === 'b1' && (
            <div className="lg:hidden fixed bottom-4 right-4 z-50">
              <button
                onClick={() => setMobileDrawer(true)}
                className="flex h-14 w-14 items-center justify-center rounded-full bg-ink text-panel shadow-lg hover:bg-ink/90 transition-colors"
                aria-label="Mở bảng điều khiển"
              >
                <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2}>
                  <rect x="3" y="3" width="7" height="7" rx="1" />
                  <rect x="14" y="3" width="7" height="7" rx="1" />
                  <rect x="14" y="14" width="7" height="7" rx="1" />
                  <rect x="3" y="14" width="7" height="7" rx="1" />
                </svg>
              </button>
            </div>
          )}

        </div>
        )}

        {/* Mobile Inspector Drawer - đặt ngoài điều kiện mode để hoạt động cho cả 2D và 3D */}
        {scope === 'b1' && mobileDrawer && (
          <div className="lg:hidden fixed inset-0 z-50 flex items-end">
            {/* Backdrop */}
            <div 
              className="absolute inset-0 bg-ink/60 backdrop-blur-sm"
              onClick={() => setMobileDrawer(false)}
            />
            
            {/* Drawer */}
            <div className="relative w-full max-h-[85vh] bg-panel rounded-t-2xl shadow-2xl flex flex-col animate-slide-up">
              {/* Handle bar */}
              <div className="flex justify-center py-3 border-b border-line">
                <div className="w-12 h-1 bg-line-2 rounded-full" />
              </div>
              
              {/* Content */}
              <div className="flex-1 overflow-y-auto">
                <Inspector params={params} update={update} model={model} report={report} onReset={reset} />
              </div>
              
              {/* Close button */}
              <div className="sticky bottom-0 border-t border-line bg-panel px-4 py-3">
                <button
                  onClick={() => setMobileDrawer(false)}
                  className="w-full h-11 rounded-lg bg-ink text-panel font-medium text-sm hover:bg-ink/90 transition-colors"
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ------------------------------------------------- trang in A3 */}
      {scope !== 'all3d' && (
      <div className="print-only" aria-hidden>
        <div className="print-sheet">
          {scope === 'b1' ? (
            <SheetSvg model={model} report={report} view={{ canopy: true, dims: true, ids: view.ids }} prefix="prt" date={date} width="100%" height="100%" />
          ) : (
            <OverviewSvg b1={model} b1Report={report} b2={b2} scope="b2" view={{ canopy: true, dims: true, ids: view.ids }} prefix="prt" date={date} width="100%" height="100%" />
          )}
        </div>
      </div>
      )}
    </>
  )
}
