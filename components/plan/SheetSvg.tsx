'use client'

import type { CSSProperties, Ref } from 'react'
import type { CheckReport } from '@/lib/plan/checks'
import { fmt, fmtInt } from '@/lib/plan/checks'
import { rowUsedRect } from '@/lib/plan/build'
import { ASSUMPTIONS, PROVISIONAL_NOTES } from '@/lib/plan/defaults'
import { LOT_BEVEL_LEN, lotRuns, lotShape } from '@/lib/plan/lot'
import { TARGET, ZONES, type PlanModel, type Pt, type Rect } from '@/lib/plan/types'
import { PALETTE as C, FONT_MONO, FONT_SANS, monoWidth } from './theme'

export interface SheetView {
  canopy: boolean
  dims: boolean
  ids: boolean
}

export interface SheetGeometry {
  SW: number
  SH: number
  planX: number
  planY: number
  tbX: number
  tbW: number
  leftBand: { x: number; w: number }
  rightBand: { x: number; w: number }
}

export function sheetGeometry(model: PlanModel): SheetGeometry {
  const planX = 4.6
  const planY = 3.65
  const leftBand = { x: 0.55, w: 2.8 }
  const tbW = 8.9
  const rightBand = { x: planX + model.W + 2.12, w: 1.28 }
  const tbX = rightBand.x + rightBand.w + 0.55
  return {
    SW: tbX + tbW + 0.8,
    SH: planY + model.H + 0.95,
    planX,
    planY,
    tbX,
    tbW,
    leftBand,
    rightBand,
  }
}

interface SheetProps {
  model: PlanModel
  report: CheckReport
  view: SheetView
  svgRef?: Ref<SVGSVGElement>
  prefix?: string
  width?: number | string
  height?: number | string
  className?: string
  style?: CSSProperties
  date?: string
}

const T = (size: number, extra: Record<string, unknown> = {}) => ({
  fontSize: size,
  fontFamily: FONT_SANS,
  ...extra,
})

/* ------------------------------------------------------------------ defs */

export function SheetDefs({ p }: { p: string }) {
  return (
    <defs>
      <pattern id={`${p}canopy`} patternUnits="userSpaceOnUse" width={0.72} height={0.72} patternTransform="rotate(45)">
        <line x1={0} y1={0} x2={0} y2={0.72} stroke={C.ink} strokeWidth={0.05} strokeOpacity={0.17} />
      </pattern>
      <pattern id={`${p}shrub`} patternUnits="userSpaceOnUse" width={0.46} height={0.46}>
        <circle cx={0.14} cy={0.16} r={0.075} fill={C.paper} fillOpacity={0.15} />
        <circle cx={0.34} cy={0.36} r={0.05} fill={C.paper} fillOpacity={0.11} />
      </pattern>
      <pattern id={`${p}ctx`} patternUnits="userSpaceOnUse" width={0.6} height={0.6} patternTransform="rotate(45)">
        <line x1={0} y1={0} x2={0} y2={0.6} stroke={C.ink} strokeWidth={0.04} strokeOpacity={0.1} />
      </pattern>
      {/* Xe máy nhìn từ trên xuống: đầu xe hướng lên (-y). Dài 1,70 m × rộng 0,50 m. */}
      <g id={`${p}bike`}>
        <rect x={-0.055} y={-0.85} width={0.11} height={0.35} rx={0.055} fill="currentColor" />
        <rect x={-0.07} y={0.51} width={0.14} height={0.34} rx={0.07} fill="currentColor" />
        <path
          d="M 0 -0.74 C 0.1 -0.7 0.17 -0.56 0.17 -0.4 L -0.17 -0.4 C -0.17 -0.56 -0.1 -0.7 0 -0.74 Z"
          fill="currentColor"
          fillOpacity={0.2}
          stroke="currentColor"
          strokeWidth={0.035}
          strokeLinejoin="round"
        />
        <rect x={-0.11} y={-0.4} width={0.22} height={0.42} fill="currentColor" fillOpacity={0.12} />
        <path
          d="M -0.11 0.5 L 0.11 0.5 L 0.085 0.8 L -0.085 0.8 Z"
          fill="currentColor"
          fillOpacity={0.2}
          stroke="currentColor"
          strokeWidth={0.035}
          strokeLinejoin="round"
        />
        <rect x={-0.115} y={0.02} width={0.23} height={0.48} rx={0.07} fill="currentColor" fillOpacity={0.55} stroke="currentColor" strokeWidth={0.03} />
        <rect x={-0.245} y={-0.505} width={0.49} height={0.062} rx={0.03} fill="currentColor" />
        <circle cx={-0.232} cy={-0.575} r={0.03} fill="currentColor" />
        <circle cx={0.232} cy={-0.575} r={0.03} fill="currentColor" />
      </g>
    </defs>
  )
}

/* ---------------------------------------------------------------- helpers */

export function Chevrons({ x0, y0, x1, y1, step = 2.5, size = 0.42, color = C.green }: { x0: number; y0: number; x1: number; y1: number; step?: number; size?: number; color?: string }) {
  const dx = x1 - x0
  const dy = y1 - y0
  const len = Math.hypot(dx, dy)
  if (len < 0.6) return null
  const ux = dx / len
  const uy = dy / len
  const nx = -uy
  const ny = ux
  const n = Math.max(1, Math.floor(len / step))
  const parts: string[] = []
  for (let i = 0; i < n; i++) {
    const t = ((i + 0.5) / n) * len
    const px = x0 + ux * t
    const py = y0 + uy * t
    const b = size
    parts.push(
      `M ${(px - ux * b * 0.95 + nx * b * 0.72).toFixed(3)} ${(py - uy * b * 0.95 + ny * b * 0.72).toFixed(3)} ` +
        `L ${px.toFixed(3)} ${py.toFixed(3)} ` +
        `L ${(px - ux * b * 0.95 - nx * b * 0.72).toFixed(3)} ${(py - uy * b * 0.95 - ny * b * 0.72).toFixed(3)}`,
    )
  }
  return <path d={parts.join(' ')} fill="none" stroke={color} strokeWidth={0.09} strokeLinecap="round" strokeLinejoin="round" />
}

export function Arrow({ x0, y0, x1, y1, color = C.green, width = 0.11, head = 0.46 }: { x0: number; y0: number; x1: number; y1: number; color?: string; width?: number; head?: number }) {
  const dx = x1 - x0
  const dy = y1 - y0
  const len = Math.hypot(dx, dy)
  if (len < 1e-6) return null
  const ux = dx / len
  const uy = dy / len
  const nx = -uy
  const ny = ux
  const bx = x1 - ux * head
  const by = y1 - uy * head
  return (
    <g stroke={color} fill="none" strokeLinecap="round">
      <line x1={x0} y1={y0} x2={bx} y2={by} strokeWidth={width} />
      <path d={`M ${x1} ${y1} L ${(bx + nx * head * 0.52).toFixed(3)} ${(by + ny * head * 0.52).toFixed(3)} L ${(bx - nx * head * 0.52).toFixed(3)} ${(by - ny * head * 0.52).toFixed(3)} Z`} fill={color} stroke="none" />
    </g>
  )
}

/** Mũi tên một nét (có thể cong) với đầu tam giác đặc, cùng tỷ lệ đầu mũi với Arrow. */
export function CurveArrow({ d, tip, dir, color, width = 0.12, head = 0.52 }: { d: string; tip: Pt; dir: Pt; color: string; width?: number; head?: number }) {
  const len = Math.hypot(dir.x, dir.y) || 1
  const ux = dir.x / len
  const uy = dir.y / len
  const hw = head * 0.52
  const bx = tip.x - ux * head
  const by = tip.y - uy * head
  const nx = -uy
  const ny = ux
  return (
    <g>
      <path d={d} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />
      <path
        d={`M ${tip.x.toFixed(3)} ${tip.y.toFixed(3)} L ${(bx + nx * hw).toFixed(3)} ${(by + ny * hw).toFixed(3)} L ${(bx - nx * hw).toFixed(3)} ${(by - ny * hw).toFixed(3)} Z`}
        fill={color}
      />
    </g>
  )
}

function PanelHead({ x, y, children, tone = C.inkSoft }: { x: number; y: number; children: string; tone?: string }) {
  return (
    <text x={x} y={y} fontSize={0.3} fontFamily={FONT_MONO} fill={tone} letterSpacing={0.06} fontWeight={600}>
      {children}
    </text>
  )
}

function Rule({ x, y, w, tone = C.ink, opacity = 0.22 }: { x: number; y: number; w: number; tone?: string; opacity?: number }) {
  return <line x1={x} y1={y} x2={x + w} y2={y} stroke={tone} strokeOpacity={opacity} strokeWidth={0.035} />
}

/** Nhãn dạng thẻ: nền giấy, viền mảnh, chữ mono. Gốc ở góc trên–trái thẻ. */
export function Tag({ x, y, text, size = 0.4, rotate = 0, tone = C.ink, fill = C.paper, border = true }: { x: number; y: number; text: string; size?: number; rotate?: number; tone?: string; fill?: string; border?: boolean }) {
  const w = monoWidth(text, size) + 0.3
  const h = size + 0.26
  return (
    <g transform={`translate(${x} ${y}) rotate(${rotate})`}>
      <rect x={0} y={0} width={w} height={h} rx={0.06} fill={fill} fillOpacity={0.94} stroke={border ? tone : 'none'} strokeOpacity={0.35} strokeWidth={0.03} />
      <text x={0.15} y={h - 0.115} fontSize={size} fontFamily={FONT_MONO} fill={tone} fontWeight={600} letterSpacing={0.01}>
        {text}
      </text>
    </g>
  )
}

export function DimH({ x0, x1, y, label, color = C.inkSoft }: { x0: number; x1: number; y: number; label: string; color?: string }) {
  const t = 0.13
  return (
    <g stroke={color} fill="none" strokeWidth={0.035}>
      <line x1={x0} y1={y - 0.24} x2={x0} y2={y + 0.24} strokeOpacity={0.4} />
      <line x1={x1} y1={y - 0.24} x2={x1} y2={y + 0.24} strokeOpacity={0.4} />
      <line x1={x0} y1={y} x2={x1} y2={y} />
      <line x1={x0 - t * 0.7} y1={y + t * 0.7} x2={x0 + t * 0.7} y2={y - t * 0.7} />
      <line x1={x1 - t * 0.7} y1={y + t * 0.7} x2={x1 + t * 0.7} y2={y - t * 0.7} />
      <text x={(x0 + x1) / 2} y={y - 0.13} textAnchor="middle" fontSize={0.36} fontFamily={FONT_MONO} fill={color} stroke="none">
        {label}
      </text>
    </g>
  )
}

export function DimV({ y0, y1, x, label, color = C.inkSoft }: { y0: number; y1: number; x: number; label: string; color?: string }) {
  const t = 0.13
  return (
    <g stroke={color} fill="none" strokeWidth={0.035}>
      <line x1={x - 0.24} y1={y0} x2={x + 0.24} y2={y0} strokeOpacity={0.4} />
      <line x1={x - 0.24} y1={y1} x2={x + 0.24} y2={y1} strokeOpacity={0.4} />
      <line x1={x} y1={y0} x2={x} y2={y1} />
      <line x1={x - t * 0.7} y1={y0 + t * 0.7} x2={x + t * 0.7} y2={y0 - t * 0.7} />
      <line x1={x - t * 0.7} y1={y1 + t * 0.7} x2={x + t * 0.7} y2={y1 - t * 0.7} />
      <text
        x={x - 0.14}
        y={(y0 + y1) / 2}
        textAnchor="middle"
        fontSize={0.36}
        fontFamily={FONT_MONO}
        fill={color}
        stroke="none"
        transform={`rotate(-90 ${x - 0.14} ${(y0 + y1) / 2})`}
      >
        {label}
      </text>
    </g>
  )
}

/** Kích thước song song một đoạn xiên, đặt lệch ra phía ngoài (theo pháp tuyến phải của a→b). */
function DimAligned({ a, b, off, label, color = C.inkSoft }: { a: Pt; b: Pt; off: number; label: string; color?: string }) {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len = Math.hypot(dx, dy)
  if (len < 1e-6) return null
  const ux = dx / len
  const uy = dy / len
  const nx = uy
  const ny = -ux
  const p0 = { x: a.x + nx * off, y: a.y + ny * off }
  const p1 = { x: b.x + nx * off, y: b.y + ny * off }
  const t = 0.13
  const tx = nx * t
  const ty = ny * t
  const mid = { x: (p0.x + p1.x) / 2 + nx * 0.24, y: (p0.y + p1.y) / 2 + ny * 0.24 }
  const raw = (Math.atan2(dy, dx) * 180) / Math.PI
  const rot = raw > 90 ? raw - 180 : raw < -90 ? raw + 180 : raw
  return (
    <g stroke={color} fill="none" strokeWidth={0.035}>
      <line x1={a.x} y1={a.y} x2={p0.x + nx * 0.14} y2={p0.y + ny * 0.14} strokeOpacity={0.4} />
      <line x1={b.x} y1={b.y} x2={p1.x + nx * 0.14} y2={p1.y + ny * 0.14} strokeOpacity={0.4} />
      <line x1={p0.x} y1={p0.y} x2={p1.x} y2={p1.y} />
      <line x1={p0.x - tx} y1={p0.y - ty} x2={p0.x + tx} y2={p0.y + ty} />
      <line x1={p1.x - tx} y1={p1.y - ty} x2={p1.x + tx} y2={p1.y + ty} />
      <text
        x={mid.x}
        y={mid.y}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={0.34}
        fontFamily={FONT_MONO}
        fill={color}
        stroke="none"
        transform={`rotate(${rot.toFixed(2)} ${mid.x.toFixed(3)} ${mid.y.toFixed(3)})`}
      >
        {label}
      </text>
    </g>
  )
}

/* ------------------------------------------------------------ plan layers */

export function PlanLayer({ model, report, view, p }: { model: PlanModel; report: CheckReport; view: SheetView; p: string }) {
  const { W, H, marks: m } = model
  const flags = report.bikeFlags
  const errorBikes = model.bikes.filter((b) => flags[b.id]?.length)
  const errorSet = new Set(errorBikes.map((b) => b.id))

  // ranh đa giác dùng chung với 3D: chữ nhật vát góc trên–phải bằng cạnh vát 5,784 m
  const shape = lotShape(model)
  const runs = lotRuns(model, shape)
  const mainGate = model.gates.find((g) => g.id === 'main')
  const outLane = mainGate?.lanes.find((l) => l.dir === 'out')
  const inLane = mainGate?.lanes.find((l) => l.dir === 'in')
  const bevelIn = mainGate?.edge?.inward ?? { x: -0.64, y: 0.77 }
  const bevelOut = mainGate?.edge?.outward ?? { x: 0.64, y: -0.77 }

  // cổng sau: khoảng mở thật trên cạnh trái, ngang lối bao dưới, ngay trên mái che
  const rearGate = model.gates.find((g) => g.id === 'rear')
  const stadiumGate = model.gates.find((g) => g.id === 'stadium')
  const rearY0 = rearGate ? rearGate.rect.y : m.yRearGate0
  const rearY1 = rearGate ? rearGate.rect.y + rearGate.rect.h : m.yRearGate1
  const rearW = rearY1 - rearY0
  const rearLeaf = Math.max(0.28, rearW / 2 - 0.06)
  const entY0 = stadiumGate ? stadiumGate.rect.y : m.yE0
  const entY1 = stadiumGate ? stadiumGate.rect.y + stadiumGate.rect.h : m.yE1
  const app = model.rearApproach

  const jambs: [number, number, number, number][] = [
    [0.16, rearY0, -0.2, rearY0],
    [0.16, rearY1, -0.2, rearY1],
    [0.16, entY0, -0.2, entY0],
    [0.16, entY1, -0.2, entY1],
  ]

  const ringCy = m.yTop1 + model.params.aisleTop / 2
  const botCy = m.yAB0 + model.params.aisleBottom / 2
  const leftCx = m.xAL0 + model.params.aisleSide / 2
  const rightCx = m.xAR0 + model.params.aisleRight / 2

  const polyPath = (pts: Pt[]) => pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(3)} ${p.y.toFixed(3)}`).join(' ') + ' Z'

  const clusters = model.groups.filter((g) => g.cluster)
  const canopyLabel = `MÁI CHE · ${model.rows.filter((r) => r.zone === 'canopy').length} HÀNG · ${fmtInt(report.stats.byZone.canopy)} XE`
  const midLabel = `KHU GIỮA · ${fmtInt(report.stats.midCount)} XE`
  const canopyAisle = model.aisles.find((a) => a.id === 'canopy')

  return (
    <g>
      {/* nền khu — đúng ranh đa giác (vát góc trên–phải) */}
      <path d={polyPath(shape.points)} fill={C.ground} />

      {/* lối đi: lớp xanh rất nhạt */}
      {model.aisles.map((a) => (
        <rect key={a.id} x={a.rect.x} y={a.rect.y} width={a.rect.w} height={a.rect.h} fill={C.greenWash} fillOpacity={0.09} />
      ))}

      {/* lối dẫn cổng sau: nối liền lối bao dưới qua cửa cổng ra nhà thi đấu */}
      <g>
        <rect x={app.x} y={app.y} width={app.w} height={app.h} fill={C.ground} />
        <rect x={app.x} y={app.y} width={app.w} height={app.h} fill={C.greenWash} fillOpacity={0.09} />
        <line x1={app.x} y1={app.y} x2={0} y2={app.y} stroke={C.ink} strokeOpacity={0.55} strokeWidth={0.045} strokeDasharray="0.32 0.2" />
        <line x1={app.x} y1={app.y + app.h} x2={0} y2={app.y + app.h} stroke={C.ink} strokeOpacity={0.55} strokeWidth={0.045} strokeDasharray="0.32 0.2" />
        <line x1={app.x} y1={app.y} x2={app.x} y2={app.y + app.h} stroke={C.ink} strokeOpacity={0.22} strokeWidth={0.04} strokeDasharray="0.18 0.16" />
      </g>

      {/* hai làn cổng chính trên cạnh vát: nền rất nhạt, không viền, không chồng màu;
          làn RA loe mềm vào lối bao trên, làn VÀO dừng ở mép lối bao phải */}
      {outLane && (() => {
        const [mA, mB, rEnd, lEnd] = outLane.poly
        const chord = Math.hypot(lEnd.x - mA.x, lEnd.y - mA.y) || 1
        const cP1 = { x: mA.x + bevelIn.x * chord * 0.38, y: mA.y + bevelIn.y * chord * 0.38 }
        const cP2 = { x: lEnd.x + chord * 0.27, y: lEnd.y }
        const mouthMid = outLane.axis[outLane.axis.length - 1]
        const tip = { x: mouthMid.x + bevelIn.x * 0.45, y: mouthMid.y + bevelIn.y * 0.45 }
        const start = { x: m.xAR0 - 1.2, y: ringCy }
        const c1 = { x: start.x + 2, y: ringCy }
        const c2 = { x: tip.x + bevelIn.x * 1.55, y: tip.y + bevelIn.y * 1.55 }
        const dFill = `M ${mA.x.toFixed(3)} ${mA.y.toFixed(3)} L ${mB.x.toFixed(3)} ${mB.y.toFixed(3)} L ${rEnd.x.toFixed(3)} ${rEnd.y.toFixed(3)} L ${lEnd.x.toFixed(3)} ${lEnd.y.toFixed(3)} C ${cP2.x.toFixed(3)} ${cP2.y.toFixed(3)} ${cP1.x.toFixed(3)} ${cP1.y.toFixed(3)} ${mA.x.toFixed(3)} ${mA.y.toFixed(3)} Z`
        const dArrow = `M ${start.x.toFixed(3)} ${start.y.toFixed(3)} C ${c1.x.toFixed(3)} ${c1.y.toFixed(3)} ${c2.x.toFixed(3)} ${c2.y.toFixed(3)} ${tip.x.toFixed(3)} ${tip.y.toFixed(3)}`
        return (
          <g>
            <path d={dFill} fill={C.red} fillOpacity={0.07} />
            <CurveArrow d={dArrow} tip={tip} dir={bevelOut} color={C.red} />
          </g>
        )
      })()}
      {inLane && (() => {
        const pts = inLane.poly
        const clipY = m.yTop1
        const atY = (p: Pt, q: Pt): Pt => {
          const t = (clipY - p.y) / (q.y - p.y)
          return { x: p.x + (q.x - p.x) * t, y: clipY }
        }
        const dFill = polyPath([pts[0], pts[1], atY(pts[1], pts[2]), atY(pts[4], pts[0])])
        const mouthMid = inLane.axis[0]
        const bend = inLane.axis[1]
        const last = inLane.axis[inLane.axis.length - 1]
        const start = { x: mouthMid.x + bevelIn.x * 0.5, y: mouthMid.y + bevelIn.y * 0.5 }
        const before = { x: bend.x - bevelIn.x * 0.9, y: bend.y - bevelIn.y * 0.9 }
        const after = { x: bend.x, y: bend.y + 0.9 }
        const dArrow = `M ${start.x.toFixed(3)} ${start.y.toFixed(3)} L ${before.x.toFixed(3)} ${before.y.toFixed(3)} Q ${bend.x.toFixed(3)} ${bend.y.toFixed(3)} ${after.x.toFixed(3)} ${after.y.toFixed(3)} L ${last.x.toFixed(3)} ${last.y.toFixed(3)}`
        return (
          <g>
            <path d={dFill} fill={C.green} fillOpacity={0.09} />
            <CurveArrow d={dArrow} tip={last} dir={{ x: 0, y: 1 }} color={C.green} />
          </g>
        )
      })()}

      {/* dải hàng đỗ: chỉ vẽ phần có ô đỗ thực dùng, hai đầu bỏ trống là mặt sân */}
      {model.rows.map((r) => {
        const used = rowUsedRect(r, model.params.bayW)
        if (!used) return null
        return <rect key={r.id} x={used.x} y={used.y} width={used.w} height={used.h} fill={C.strip} stroke={C.stripLine} strokeWidth={0.022} />
      })}

      {/* bồn hoa */}
      {model.planters.map((pl) => (
        <g key={pl.id}>
          <rect x={pl.rect.x} y={pl.rect.y} width={pl.rect.w} height={pl.rect.h} fill={C.dark} />
          <rect x={pl.rect.x} y={pl.rect.y} width={pl.rect.w} height={pl.rect.h} fill={`url(#${p}shrub)`} />
          <rect x={pl.rect.x + 0.055} y={pl.rect.y + 0.055} width={pl.rect.w - 0.11} height={pl.rect.h - 0.11} fill="none" stroke={C.paper} strokeOpacity={0.55} strokeWidth={0.03} strokeDasharray="0.34 0.2" />
          <text
            x={pl.rect.x + pl.rect.w / 2}
            y={pl.rect.y + pl.rect.h / 2}
            transform={`rotate(-90 ${pl.rect.x + pl.rect.w / 2} ${pl.rect.y + pl.rect.h / 2})`}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={0.38}
            fontFamily={FONT_SANS}
            fontWeight={700}
            letterSpacing={0.1}
            fill={C.paper}
            fillOpacity={0.9}
          >
            BỒN HOA
          </text>
        </g>
      ))}

      {/* xe: mỗi đối tượng dữ liệu là một ký hiệu */}
      {model.bikes.map((b) => (
        <use
          key={b.id}
          data-bike-id={b.id}
          href={`#${p}bike`}
          transform={`translate(${b.x.toFixed(3)} ${b.y.toFixed(3)}) rotate(${b.angle})`}
          color={errorSet.has(b.id) ? C.red : C.ink}
        />
      ))}

      {/* mã xe */}
      {view.ids &&
        model.bikes.map((b) => (
          <text
            key={`id-${b.id}`}
            x={b.x}
            y={b.y}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={0.19}
            fontFamily={FONT_MONO}
            fontWeight={600}
            fill={errorSet.has(b.id) ? C.red : C.inkSoft}
            stroke={C.paper}
            strokeWidth={0.1}
            paintOrder="stroke"
          >
            {b.code}
          </text>
        ))}

      {/* lỗi: khoanh đỏ đúng hình xe, không cắt bớt */}
      {errorBikes.map((b) => (
        <rect
          key={`err-${b.id}`}
          x={b.x - b.w / 2 - 0.07}
          y={b.y - b.h / 2 - 0.07}
          width={b.w + 0.14}
          height={b.h + 0.14}
          fill="none"
          stroke={C.red}
          strokeWidth={0.07}
          strokeDasharray="0.2 0.12"
          rx={0.06}
        />
      ))}

      {/* mái che: nét đứt + lớp trong suốt */}
      {view.canopy && (
        <g>
          <rect x={model.canopy.x} y={model.canopy.y} width={model.canopy.w} height={model.canopy.h} fill={C.paper} fillOpacity={0.18} />
          <rect x={model.canopy.x} y={model.canopy.y} width={model.canopy.w} height={model.canopy.h} fill={`url(#${p}canopy)`} />
          <rect x={model.canopy.x + 0.06} y={model.canopy.y + 0.06} width={model.canopy.w - 0.12} height={model.canopy.h - 0.12} fill="none" stroke={C.ink} strokeOpacity={0.6} strokeWidth={0.075} strokeDasharray="0.62 0.3" />
        </g>
      )}

      {/* ranh khu + hàng rào: các đoạn viền thật, chừa khoảng mở cổng chính / cổng sau / lối nhà thi đấu */}
      {runs.map((r, i) => (
        <line key={`run-${i}`} x1={r.x0} y1={r.y0} x2={r.x1} y2={r.y1} stroke={C.ink} strokeWidth={0.1} strokeLinecap="butt" />
      ))}
      {jambs.map((j, i) => (
        <line key={i} x1={j[0]} y1={j[1]} x2={j[2]} y2={j[3]} stroke={C.ink} strokeWidth={0.14} />
      ))}

      {/* cổng chính: trụ khung 2 đầu khoảng mở, xoay theo hướng cạnh vát */}
      {mainGate?.posts?.map((post, i) => (
        <g key={`post-${i}`} transform={`translate(${post.x.toFixed(3)} ${post.y.toFixed(3)}) rotate(${((post.angle * 180) / Math.PI).toFixed(2)})`}>
          <rect x={-post.w / 2} y={-post.d / 2} width={post.w} height={post.d} fill={C.ink} stroke={C.paper} strokeWidth={0.035} />
        </g>
      ))}

      {/* ============ PHÂN LUỒNG (xanh sáng) ============ */}
      {/* vòng bao quanh khu giữa: trái lên, trên sang phải, phải xuống, dưới sang trái */}
      <Chevrons
        x0={m.xAL1 + 3.4}
        y0={ringCy}
        x1={m.xAR0 - 2.9}
        y1={ringCy}
      />
      <Chevrons
        x0={rightCx}
        y0={(inLane?.axis[inLane.axis.length - 1].y ?? m.yM0) + 2.5}
        x1={rightCx}
        y1={m.yM1 - 1.0}
      />
      <Chevrons x0={m.xAR0 - 0.9} y0={botCy} x1={app.x + 1.9} y1={botCy} />
      <Chevrons x0={leftCx} y0={m.yM1 - 1.0} x1={leftCx} y1={m.yM0 + 5.2} />
      {/* lối ngang giữa các cụm: hai chiều */}
      {model.aisles
        .filter((a) => a.kind === 'cross')
        .map((a) => {
          const cy = a.rect.y + a.rect.h / 2
          const xr = a.rect.x + a.rect.w - 0.22
          return (
            <g key={`arr-${a.id}`}>
              <Arrow x0={xr - 0.62} y0={cy} x1={xr} y1={cy} width={0.075} head={0.32} />
              <Arrow x0={xr - 1.0} y0={cy} x1={xr - 1.62} y1={cy} width={0.075} head={0.32} />
            </g>
          )
        })}
      {/* cổng sau: hai cánh mở hướng ra nhà thi đấu, lối thông liên tục qua cửa */}
      <line x1={0} y1={rearY0} x2={-rearLeaf * 0.94} y2={rearY0 - rearLeaf * 0.34} stroke={C.dark} strokeWidth={0.085} strokeLinecap="round" />
      <line x1={0} y1={rearY1} x2={-rearLeaf * 0.94} y2={rearY1 + rearLeaf * 0.34} stroke={C.dark} strokeWidth={0.085} strokeLinecap="round" />
      <circle cx={0} cy={rearY0} r={0.07} fill={C.dark} />
      <circle cx={0} cy={rearY1} r={0.07} fill={C.dark} />
      <Arrow x0={-0.5} y0={botCy} x1={app.x + 1.1} y1={botCy} width={0.13} head={0.5} />
      {/* lối vào nhà thi đấu: hai chiều, thông sang nhà thi đấu bên trái */}
      <g>
        <Arrow x0={-0.35} y0={m.yE0 + model.params.aisleEntrance / 2} x1={0.22} y1={m.yE0 + model.params.aisleEntrance / 2} width={0.1} head={0.4} />
        <Arrow x0={-0.35} y0={m.yE0 + model.params.aisleEntrance / 2} x1={-1.15} y1={m.yE0 + model.params.aisleEntrance / 2} width={0.1} head={0.4} />
      </g>

      {/* ============ NHÃN ============ */}
      {/* nhãn cụm giữa: đặt trong lối ngang ngay dưới cụm */}
      {clusters.map((g) => {
        const total = model.rows.filter((r) => r.group === g.id).reduce((sum, r) => sum + r.count, 0)
        const label = `${g.id} · ${fmtInt(total)} XE`
        const upper = g.id.startsWith('T')
        const n = clusters.filter((c) => c.id.startsWith(upper ? 'T' : 'D')).length
        const last = g.id === `${upper ? 'T' : 'D'}${n}`
        let tx = g.rect.x + 0.22
        let ty = g.rect.y + g.rect.h + 0.52
        let anchor: 'start' | 'end' = 'start'
        if (upper && last) {
          tx = Math.max(g.rect.x + 0.22, 0.34 + monoWidth('LỐI VÀO NHÀ THI ĐẤU · 1,5 m', 0.36) + 0.3 + 0.4)
          ty = m.yE0 + 0.95
        } else if (!upper && last) {
          tx = m.xM1 - 0.22
          ty = m.yAB0 + 0.74
          anchor = 'end'
        }
        return (
          <text key={`lab-${g.id}`} x={tx} y={ty} textAnchor={anchor} fontSize={0.36} fontFamily={FONT_MONO} fontWeight={600} fill={C.ink} letterSpacing={0.01}>
            {label}
          </text>
        )
      })}

      {/* thẻ khu */}
      <Tag x={0.16} y={m.yTop1 + 0.35} text={`VIỀN TRÊN · 2 HÀNG ĐẤU ĐẦU · ${fmtInt(report.stats.byZone.top)} XE`} size={0.38} />
      <Tag x={m.xAL0 + 0.66} y={m.yM0 + 0.45} rotate={90} text={`VIỀN TRÁI · ${fmtInt(report.stats.byZone.left)} XE`} size={0.38} />
      <Tag x={m.xAR0 + 0.66} y={Math.max(m.yM0, m.yRightRows0) + 0.45} rotate={90} text={`VIỀN PHẢI · ${fmtInt(report.stats.byZone.right)} XE`} size={0.38} />
      <Tag x={m.xM0 + (m.xM1 - m.xM0) / 2 - monoWidth(midLabel, 0.42) / 2 - 0.15} y={m.yE0 + (model.params.aisleEntrance - 0.68) / 2} text={midLabel} size={0.42} tone={C.ink} />
      <text x={m.xM1 - 0.22} y={m.yE0 + model.params.aisleEntrance / 2} textAnchor="end" dominantBaseline="central" fontSize={0.34} fontFamily={FONT_MONO} fill={C.inkSoft}>
        {`8 cụm × 2 hàng × 30`}
      </text>
      {canopyAisle && <Tag x={W / 2 - monoWidth(canopyLabel, 0.4) / 2 - 0.15} y={canopyAisle.rect.y + (canopyAisle.rect.h - 0.66) / 2} text={canopyLabel} size={0.4} />}

      {/* cổng sau & lối vào nhà thi đấu */}
      <Tag x={0.16} y={m.yAB0 + (model.params.aisleBottom - 0.66) / 2} text={`CỔNG SAU · ${fmt(rearW)} m (TẠM TÍNH) · RA NHÀ THI ĐẤU`} size={0.38} tone={C.dark} />
      <Tag x={0.34} y={m.yE0 + (model.params.aisleEntrance - 0.64) / 2} text={`LỐI VÀO NHÀ THI ĐẤU · 1,5 m`} size={0.36} tone={C.dark} fill={C.paper} />

      {/* khe ngắt viền phải */}
      {model.params.aisleRight > 0 && (
        <text
          x={(m.xAR1 + W) / 2}
          y={m.yE0 + model.params.aisleEntrance / 2}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={0.32}
          fontFamily={FONT_MONO}
          fill={C.inkSoft}
          letterSpacing={0.04}
        >
          KHE NGẮT ĐOẠN
        </text>
      )}

      {/* nhãn hai làn cổng chính: đặt ngoài mặt bằng phía trên, đường dẫn mảnh tới nền làn */}
      {mainGate?.lanes.map((ln) => {
        const isOut = ln.dir === 'out'
        const tone = isOut ? C.red : C.greenInk
        const labelY = -0.36
        const textEnd = isOut ? 24.35 : 29.65
        const leadStart = { x: isOut ? 24.44 : 29.75, y: labelY + 0.04 }
        const target = isOut ? { x: 24.86, y: 2.56 } : { x: 27.43, y: 3.22 }
        return (
          <g key={`lanelab-${ln.id}`}>
            <line x1={leadStart.x} y1={leadStart.y} x2={target.x} y2={target.y} stroke={tone} strokeOpacity={0.5} strokeWidth={0.03} strokeLinecap="round" />
            <circle cx={target.x} cy={target.y} r={0.055} fill={tone} />
            <text x={textEnd} y={labelY} textAnchor="end" fontSize={0.34} fontFamily={FONT_MONO} fontWeight={700} fill={tone} letterSpacing={0.02}>
              {`${isOut ? 'RA' : 'VÀO'} — ${fmt(ln.clearW, 1)} m`}
            </text>
          </g>
        )
      })}

      {/* tên cổng chính + ghi chú: 5,784 m là cạnh vát, không phải bề rộng cửa */}
      <text x={W} y={-3.22} textAnchor="end" fontSize={0.4} fontFamily={FONT_SANS} fontWeight={700} fill={C.ink} letterSpacing={0.04}>
        {'CỔNG CHÍNH · TRÊN CẠNH VÁT 5,784 m · 2 LÀN × 1,50 m'}
      </text>
      <text x={W} y={-2.72} textAnchor="end" fontSize={0.31} fontFamily={FONT_MONO} fill={C.inkSoft}>
        {'5,784 m là chiều dài cạnh vát — không phải bề rộng thông thủy cửa (cửa mở 3,00 m)'}
      </text>

      {/* ============ KÍCH THƯỚC ============ */}
      {view.dims && (
        <g>
          {/* cạnh vát: chiều dài đoạn cạnh 5,784 m và khoảng mở cửa 3,00 m (2 × 1,50 m) */}
          {mainGate?.edge && mainGate.opening && (
            <>
              <DimAligned a={mainGate.edge.a} b={mainGate.edge.b} off={1.3} label={`${fmt(mainGate.edge.length, 3)} m`} color={C.ink} />
              <DimAligned a={mainGate.opening.a} b={mainGate.opening.b} off={0.66} label={fmt(mainGate.opening.width)} color={C.greenInk} />
            </>
          )}
          <DimH x0={0} x1={m.xLB1} y={-1.58} label={fmt(m.xLB1, 2)} />
          <DimH x0={m.xLB1} x1={m.xM0} y={-1.58} label={fmt(m.xM0 - m.xLB1, 2)} />
          <DimH x0={m.xM0} x1={m.xM1} y={-1.58} label={fmt(m.xM1 - m.xM0, 2)} />
          <DimH x0={m.xM1} x1={m.xAR1} y={-1.58} label={fmt(m.xAR1 - m.xM1, 2)} />
          <DimH x0={m.xAR1} x1={m.xR1} y={-1.58} label={fmt(m.xR1 - m.xAR1, 2)} />
          <DimH x0={m.xR1} x1={W} y={-1.58} label={fmt(W - m.xR1, 2)} />
          <DimH x0={0} x1={W} y={-2.32} label={`${fmt(W, 2)} m ≈`} color={C.ink} />

          <DimV y0={0} y1={m.yTop1} x={W + 1.08} label={fmt(m.yTop1, 2)} />
          <DimV y0={m.yTop1} y1={m.yM0} x={W + 1.08} label={fmt(m.yM0 - m.yTop1, 2)} />
          <DimV y0={m.yM0} y1={m.yM1} x={W + 1.08} label={`${fmt(m.yM1 - m.yM0, 2)} (4+4 cụm)`} />
          <DimV y0={m.yM1} y1={m.yAB1} x={W + 1.08} label={fmt(m.yAB1 - m.yM1, 2)} />
          <DimV y0={m.yAB1} y1={H} x={W + 1.08} label={fmt(H - m.yAB1, 2)} />
          <DimV y0={0} y1={H} x={W + 1.78} label={`${fmt(H, 2)} m ≈`} color={C.ink} />
          <DimV y0={rearY0} y1={rearY1} x={app.x + 0.42} label={`${fmt(rearW)} m`} color={C.dark} />

          <text
            x={-0.78}
            y={m.yE0 / 2}
            transform={`rotate(-90 -0.78 ${m.yE0 / 2})`}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={0.33}
            fontFamily={FONT_MONO}
            fill={C.inkSoft}
            letterSpacing={0.04}
          >
            {`RANH: CHỮ NHẬT VÁT GÓC TRÊN–PHẢI 5,784 m · DIỆN TÍCH ${fmt(model.params.lotArea, 0)} m²`}
          </text>
        </g>
      )}

      {/* chú thích hàng không có lối kề (chỉ hiện khi bật lỗi tự động -> không vẽ đè) */}
      {errorBikes.length > 0 && (
        <g>
          <Tag x={W / 2 - 1.6} y={m.yAB0 - 2.2} text={`${errorBikes.length} XE LỖI — XEM BẢNG KIỂM TRA`} size={0.38} tone={C.red} border />
        </g>
      )}
      {/* vạch chỉ hàng vượt chiều dài */}
      {model.rows
        .filter((r) => report.rowFlags[r.id]?.includes('overflow'))
        .map((r) => (
          <rect key={`ov-${r.id}`} x={r.rect.x} y={r.rect.y} width={r.rect.w} height={r.rect.h} fill="none" stroke={C.red} strokeWidth={0.06} strokeDasharray="0.5 0.25" />
        ))}
    </g>
  )
}

/* --------------------------------------------------------- title block */

function TitleBlock({ model, report, p, date }: { model: PlanModel; report: CheckReport; p: string; date: string }) {
  const g = sheetGeometry(model)
  const x0 = g.tbX + 0.48
  const iw = g.tbW - 0.96
  const s = report.stats
  const errorCount = report.issues.filter((i) => i.severity === 'error').length
  const y0 = g.planY
  const y1 = g.planY + model.H
  const rowCount = model.rows.filter((r) => r.count > 0).length

  const nodes: React.ReactNode[] = []
  let k = 0
  const add = (node: React.ReactNode) => {
    nodes.push(<g key={k++}>{node}</g>)
  }
  const hr = (yy: number, opacity = 0.22) => add(<Rule x={x0} y={yy} w={iw} opacity={opacity} />)

  let y = y0

  // ---------------------------------------------------------- đầu trang
  add(
    <>
      <text x={x0} y={y + 0.55} fontSize={0.32} fontFamily={FONT_MONO} fill={C.inkSoft} letterSpacing={0.08} fontWeight={600}>
        PTSC M&amp;C · BÃI XE MÁY
      </text>
      <text x={x0} y={y + 1.44} fontSize={0.9} fontFamily={FONT_SANS} fill={C.ink} fontWeight={800} letterSpacing={-0.01}>
        MẶT BẰNG 1.524 m²
      </text>
      <text x={x0} y={y + 2.0} fontSize={0.42} fontFamily={FONT_SANS} fill={C.inkSoft}>
        Sơ đồ kiểm đếm &amp; chỉnh sửa xe máy
      </text>
    </>,
  )
  hr(y + 2.3)
  y += 2.72

  // ------------------------------------------------------------ 4 ô số
  const fitFont = (text: string, maxW: number, base: number) => Math.min(base, maxW / Math.max(1, text.length * 0.62))
  const totalText = fmtInt(s.total)
  const midText = fmtInt(s.midCount)
  const areaText = fmt(s.needArea, 2)
  const errText = errorCount === 0 ? '0 lỗi' : `${errorCount} lỗi`
  const half = iw / 2
  // hàng 1: tổng xe | khu giữa
  add(
    <>
      <text x={x0} y={y + 0.3} fontSize={0.29} fontFamily={FONT_MONO} fill={C.inkSoft} letterSpacing={0.06} fontWeight={600}>
        TỔNG XE · TỪ DỮ LIỆU
      </text>
      <text x={x0} y={y + 1.6} fontSize={fitFont(totalText, half - 0.5, 1.5)} fontFamily={FONT_SANS} fill={s.delta === 0 ? C.ink : C.red} fontWeight={800} letterSpacing={-0.02}>
        {totalText}
      </text>
      <text x={x0} y={y + 2.1} fontSize={0.31} fontFamily={FONT_SANS} fill={C.inkSoft}>
        {s.delta === 0 ? `xe · đúng mục tiêu ${TARGET}` : s.delta > 0 ? `xe · vượt ${fmtInt(s.delta)} so với ${TARGET}` : `xe · thiếu ${fmtInt(-s.delta)} so với ${TARGET}`}
      </text>
      <text x={x0 + half} y={y + 0.3} fontSize={0.29} fontFamily={FONT_MONO} fill={C.inkSoft} letterSpacing={0.06} fontWeight={600}>
        KHU GIỮA
      </text>
      <text x={x0 + half} y={y + 1.6} fontSize={fitFont(midText, half - 0.5, 1.5)} fontFamily={FONT_SANS} fill={s.midCount === s.midTarget ? C.ink : C.red} fontWeight={800} letterSpacing={-0.02}>
        {midText}
      </text>
      <text x={x0 + half} y={y + 2.1} fontSize={0.31} fontFamily={FONT_SANS} fill={C.inkSoft}>
        {s.midCount === s.midTarget ? 'xe · 8 cụm × 2 hàng × 30' : `xe · lệch ${fmtInt(s.midCount - s.midTarget)} so với 480`}
      </text>
      <line x1={x0} y1={y + 2.55} x2={x0 + iw} y2={y + 2.55} stroke={C.ink} strokeOpacity={0.12} strokeWidth={0.03} />
    </>,
  )
  y += 3.05
  // hàng 2: diện tích bố cục (full width)
  add(
    <>
      <text x={x0} y={y + 0.3} fontSize={0.29} fontFamily={FONT_MONO} fill={C.inkSoft} letterSpacing={0.06} fontWeight={600}>
        DIỆN TÍCH BỐ CỤC
      </text>
      <text x={x0} y={y + 1.6} fontSize={fitFont(areaText, iw - 1.5, 1.5)} fontFamily={FONT_SANS} fill={s.fits ? C.ink : C.red} fontWeight={800} letterSpacing={-0.02}>
        {areaText}
      </text>
      <text x={x0 + iw} y={y + 1.6} textAnchor="end" fontSize={0.4} fontFamily={FONT_MONO} fill={C.inkSoft}>
        m²
      </text>
      <text x={x0} y={y + 2.1} fontSize={0.31} fontFamily={FONT_SANS} fill={C.inkSoft}>
        {s.fits ? `vừa khu ${fmt(s.lotArea, 0)} m² · ${fmt(s.needW, 2)} × ${fmt(s.needH, 2)} m` : `vượt khu ${fmt(s.lotArea, 0)} m² · cần ${fmt(s.needW, 2)} × ${fmt(s.needH, 2)} m`}
      </text>
      <line x1={x0} y1={y + 2.55} x2={x0 + iw} y2={y + 2.55} stroke={C.ink} strokeOpacity={0.12} strokeWidth={0.03} />
    </>,
  )
  y += 3.05
  // hàng 3: kiểm tra (full width)
  add(
    <>
      <text x={x0} y={y + 0.3} fontSize={0.29} fontFamily={FONT_MONO} fill={C.inkSoft} letterSpacing={0.06} fontWeight={600}>
        KIỂM TRA HÌNH HỌC
      </text>
      <text x={x0} y={y + 1.35} fontSize={0.86} fontFamily={FONT_SANS} fill={errorCount === 0 ? C.ink : C.red} fontWeight={800} letterSpacing={-0.01}>
        {errText}
      </text>
      <text x={x0 + iw} y={y + 1.35} textAnchor="end" fontSize={0.34} fontFamily={FONT_SANS} fill={C.inkSoft}>
        {`${s.blockedRows.length} không lối · ${s.isolatedRows.length} cô lập · ${s.verifiedRows}/${rowCount} xác nhận`}
      </text>
    </>,
  )
  y += 1.85
  hr(y)
  y += 0.64

  // -------------------------------------------------------- bảng theo khu
  add(
    <text x={x0} y={y} fontSize={0.29} fontFamily={FONT_MONO} fill={C.inkSoft} letterSpacing={0.08} fontWeight={600}>
      BẢNG ĐẾM THEO KHU
    </text>,
  )
  y += 0.82
  ZONES.forEach((z) => {
    const count = s.byZone[z.id]
    add(
      <>
        <text x={x0} y={y} fontSize={0.44} fontFamily={FONT_SANS} fill={C.ink}>
          {z.name}
        </text>
        <text x={x0 + iw} y={y} textAnchor="end" fontSize={0.46} fontFamily={FONT_MONO} fontWeight={600} fill={C.ink}>
          {fmtInt(count)}
        </text>
        <line x1={x0} y1={y + 0.24} x2={x0 + iw} y2={y + 0.24} stroke={C.ink} strokeOpacity={0.12} strokeWidth={0.025} />
      </>,
    )
    y += 0.82
  })
  add(
    <>
      <text x={x0} y={y + 0.14} fontSize={0.46} fontFamily={FONT_SANS} fill={C.ink} fontWeight={700}>
        TỔNG CỘNG
      </text>
      <text x={x0 + iw} y={y + 0.14} textAnchor="end" fontSize={0.58} fontFamily={FONT_MONO} fontWeight={700} fill={C.ink}>
        {fmtInt(s.total)}
      </text>
    </>,
  )
  y += 0.8
  hr(y)
  y += 0.64

  // ---------------------------------------------------------- thanh mục tiêu
  const barMax = Math.max(s.total, TARGET)
  const barW = iw
  const barY = y + 0.34
  add(
    <>
      <text x={x0} y={y} fontSize={0.29} fontFamily={FONT_MONO} fill={C.inkSoft} letterSpacing={0.08} fontWeight={600}>
        SO VỚI MỤC TIÊU {TARGET} XE
      </text>
      <rect x={x0} y={barY} width={barW} height={0.32} rx={0.05} fill={C.ink} fillOpacity={0.08} />
      <rect x={x0} y={barY} width={Math.min(barW, (s.total / barMax) * barW)} height={0.32} rx={0.05} fill={s.delta === 0 ? C.green : s.delta > 0 ? C.red : C.inkSoft} fillOpacity={0.8} />
      <line x1={x0 + (TARGET / barMax) * barW} y1={barY - 0.13} x2={x0 + (TARGET / barMax) * barW} y2={barY + 0.45} stroke={C.ink} strokeWidth={0.055} />
      <text x={x0} y={y + 1.24} fontSize={0.3} fontFamily={FONT_MONO} fill={C.inkSoft}>
        0
      </text>
      <text x={x0 + (TARGET / barMax) * barW} y={y + 1.24} textAnchor="middle" fontSize={0.3} fontFamily={FONT_MONO} fill={C.inkSoft}>
        {TARGET}
      </text>
      <text x={x0 + barW} y={y + 1.24} textAnchor="end" fontSize={0.3} fontFamily={FONT_MONO} fill={C.inkSoft}>
        {fmtInt(barMax)}
      </text>
    </>,
  )
  y += 1.7
  hr(y)
  y += 0.64

  // -------------------------------------------------------------- ký hiệu
  add(
    <text x={x0} y={y} fontSize={0.29} fontFamily={FONT_MONO} fill={C.inkSoft} letterSpacing={0.08} fontWeight={600}>
      KÝ HIỆU
    </text>,
  )
  y += 0.66
  const legend: { node: React.ReactNode; text: string }[] = [
    { node: <use href={`#${p}bike`} transform={`translate(${x0 + 0.33} ${y + 0.26}) rotate(90) scale(0.62)`} color={C.ink} />, text: 'Xe máy — 1 ký hiệu = 1 đối tượng đếm' },
    { node: <rect x={x0} y={y + 0.04} width={0.66} height={0.44} fill={C.dark} />, text: 'Bồn hoa — dải xanh đậm (2 đoạn trái, 2 đoạn phải)' },
    { node: <Chevrons x0={x0 + 0.02} y0={y + 0.26} x1={x0 + 0.72} y1={y + 0.26} step={0.4} size={0.2} />, text: 'Phân luồng lối đi — nét xanh sáng, không phải bồn hoa' },
    {
      node: (
        <>
          <rect x={x0} y={y + 0.06} width={0.32} height={0.4} fill={C.red} fillOpacity={0.14} stroke={C.red} strokeWidth={0.03} strokeDasharray="0.12 0.08" />
          <rect x={x0 + 0.34} y={y + 0.06} width={0.32} height={0.4} fill={C.green} fillOpacity={0.16} stroke={C.green} strokeWidth={0.03} strokeDasharray="0.12 0.08" />
        </>
      ),
      text: 'Làn cổng chính trên cạnh vát — đỏ: RA 1,50 m · xanh: VÀO 1,50 m',
    },
    {
      node: (
        <>
          <rect x={x0} y={y + 0.04} width={0.66} height={0.44} fill={`url(#${p}canopy)`} />
          <rect x={x0} y={y + 0.04} width={0.66} height={0.44} fill="none" stroke={C.ink} strokeOpacity={0.6} strokeWidth={0.05} strokeDasharray="0.22 0.12" />
        </>
      ),
      text: 'Mái che — nét đứt, lớp trong suốt, phủ hết chiều ngang',
    },
    {
      node: (
        <>
          <use href={`#${p}bike`} transform={`translate(${x0 + 0.33} ${y + 0.26}) rotate(90) scale(0.62)`} color={C.red} />
          <rect x={x0 - 0.05} y={y - 0.04} width={0.76} height={0.6} fill="none" stroke={C.red} strokeWidth={0.05} strokeDasharray="0.14 0.09" />
        </>
      ),
      text: 'Xe lỗi — vượt ranh / chồng lấn / lấn bồn hoa / lấn lối đi',
    },
    { node: <line x1={x0} y1={y + 0.26} x2={x0 + 0.66} y2={y + 0.26} stroke={C.ink} strokeWidth={0.07} strokeDasharray="0.26 0.14" />, text: 'Nét đứt — dựng tạm, cần đối chiếu bản gốc' },
  ]
  legend.forEach((it) => {
    const lines = wrapText(it.text, 41)
    add(
      <>
        {it.node}
        {lines.map((ln, li) => (
          <text key={li} x={x0 + 0.84} y={y + 0.34 + li * 0.4} fontSize={0.33} fontFamily={FONT_SANS} fill={C.ink}>
            {ln}
          </text>
        ))}
      </>,
    )
    y += Math.max(0.66, 0.44 + lines.length * 0.4)
  })
  y += 0.1
  hr(y)
  y += 0.64

  // -------------------------------------------------------------- giả định
  add(
    <text x={x0} y={y} fontSize={0.29} fontFamily={FONT_MONO} fill={C.inkSoft} letterSpacing={0.08} fontWeight={600}>
      GIẢ ĐỊNH HÌNH HỌC — KHÔNG PHẢI TIÊU CHUẨN
    </text>,
  )
  y += 0.62
  ASSUMPTIONS.forEach((a) => {
    add(
      <>
        <text x={x0} y={y} fontSize={0.33} fontFamily={FONT_SANS} fill={C.inkSoft}>
          {a.label}
        </text>
        <text x={x0 + iw} y={y} textAnchor="end" fontSize={0.33} fontFamily={FONT_MONO} fill={C.ink} fontWeight={600}>
          {a.value}
        </text>
        <text x={x0} y={y + 0.37} fontSize={0.28} fontFamily={FONT_SANS} fill={C.inkFaint}>
          {a.note}
        </text>
      </>,
    )
    y += 0.82
  })
  hr(y)
  y += 0.62

  // ---------------------------------------------------------- dựng tạm
  add(
    <text x={x0} y={y} fontSize={0.29} fontFamily={FONT_MONO} fill={C.red} letterSpacing={0.08} fontWeight={700}>
      DỰNG TẠM — CẦN ĐỐI CHIẾU BẢN GỐC
    </text>,
  )
  y += 0.6
  PROVISIONAL_NOTES.forEach((n) => {
    const lines = wrapText(n.note, 58).slice(0, 3)
    add(
      <>
        <text x={x0} y={y} fontSize={0.33} fontFamily={FONT_SANS} fill={C.ink} fontWeight={600}>
          {n.item}
        </text>
        {lines.map((ln, li) => (
          <text key={li} x={x0} y={y + 0.36 + li * 0.36} fontSize={0.28} fontFamily={FONT_SANS} fill={C.inkSoft}>
            {ln}
          </text>
        ))}
      </>,
    )
    y += 0.4 + lines.length * 0.36 + 0.16
  })

  // ---------------------------------------------------------- chân trang
  hr(y1 - 5.5)
  add(
    <>
      <text x={x0} y={y1 - 4.82} fontSize={0.3} fontFamily={FONT_MONO} fill={C.inkSoft} fontWeight={600} letterSpacing={0.07}>
        NGUỒN &amp; PHẠM VI
      </text>
      {['PDF gốc: khu 1.524 m² bên trái (ranh, diện tích).', 'Phác thảo: bố trí xe, bồn hoa, cổng, mái che.', 'Không dùng khu 1.700 m² bên phải.', 'Mọi con số sinh từ dữ liệu xe — không ghi tay.'].map((ln, i) => (
        <text key={i} x={x0} y={y1 - 4.16 + i * 0.45} fontSize={0.3} fontFamily={FONT_SANS} fill={C.inkSoft}>
          {ln}
        </text>
      ))}
      <text x={x0} y={y1 - 1.7} fontSize={0.32} fontFamily={FONT_SANS} fill={C.red} fontWeight={700}>
        Không phải bản CAD đã được thẩm định.
      </text>
      <text x={x0} y={y1 - 1.2} fontSize={0.32} fontFamily={FONT_SANS} fill={C.red} fontWeight={700}>
        Không xác nhận điều kiện PCCC.
      </text>
      <text x={x0} y={y1 - 0.56} fontSize={0.29} fontFamily={FONT_MONO} fill={C.inkSoft} letterSpacing={0.02}>
        {`LẬP ${date} · KIỂM TRA NỘI BỘ · IN A3`}
      </text>
    </>,
  )

  return (
    <g>
      <rect x={g.tbX} y={y0} width={g.tbW} height={model.H} fill={C.paper} stroke={C.ink} strokeOpacity={0.35} strokeWidth={0.05} />
      {nodes}
      <line x1={g.tbX} y1={y0} x2={g.tbX} y2={y1} stroke={C.ink} strokeOpacity={0.35} strokeWidth={0.05} />
    </g>
  )
}

function wrapText(text: string, max: number): string[] {
  const words = text.split(' ')
  const lines: string[] = []
  let cur = ''
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > max) {
      if (cur) lines.push(cur)
      cur = w
    } else {
      cur = (cur + ' ' + w).trim()
    }
  }
  if (cur) lines.push(cur)
  return lines
}

/* -------------------------------------------------------------- the sheet */

export function SheetContent({ model, report, view, prefix = 's', date = '31/12/2026' }: { model: PlanModel; report: CheckReport; view: SheetView; prefix?: string; date?: string }) {
  const g = sheetGeometry(model)
  const p = `${prefix}-`
  return (
    <>
      <SheetDefs p={p} />
      <rect x={0} y={0} width={g.SW} height={g.SH} fill={C.sheet} />
      <rect x={0.3} y={0.3} width={g.SW - 0.6} height={g.SH - 0.6} fill="none" stroke={C.ink} strokeOpacity={0.3} strokeWidth={0.05} />

      {/* dải bối cảnh bên trái: nhà thi đấu */}
      <g>
        <rect x={g.leftBand.x} y={g.planY} width={g.leftBand.w} height={model.H} fill={C.context} />
        <rect x={g.leftBand.x} y={g.planY} width={g.leftBand.w} height={model.H} fill={`url(#${p}ctx)`} />
        <rect x={g.leftBand.x} y={g.planY} width={g.leftBand.w} height={model.H} fill="none" stroke={C.ink} strokeOpacity={0.35} strokeWidth={0.05} />
        <text
          x={g.leftBand.x + g.leftBand.w / 2}
          y={g.planY + model.H / 2}
          transform={`rotate(-90 ${g.leftBand.x + g.leftBand.w / 2} ${g.planY + model.H / 2})`}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={0.62}
          fontFamily={FONT_SANS}
          fontWeight={700}
          letterSpacing={0.14}
          fill={C.inkSoft}
        >
          NHÀ THI ĐẤU
        </text>
      </g>

      {/* dải bối cảnh bên phải: khu 1.700 m² không dùng */}
      <g>
        <rect x={g.rightBand.x} y={g.planY} width={g.rightBand.w} height={model.H} fill={C.context} />
        <rect x={g.rightBand.x} y={g.planY} width={g.rightBand.w} height={model.H} fill={`url(#${p}ctx)`} />
        <rect x={g.rightBand.x} y={g.planY} width={g.rightBand.w} height={model.H} fill="none" stroke={C.ink} strokeOpacity={0.3} strokeWidth={0.05} />
        <text
          x={g.rightBand.x + g.rightBand.w / 2}
          y={g.planY + model.H / 2}
          transform={`rotate(90 ${g.rightBand.x + g.rightBand.w / 2} ${g.planY + model.H / 2})`}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={0.36}
          fontFamily={FONT_MONO}
          letterSpacing={0.06}
          fill={C.inkFaint}
        >
          KHU 1.700 m² · KHÔNG THUỘC PHẠM VI
        </text>
      </g>

      <g transform={`translate(${g.planX} ${g.planY})`}>
        <PlanLayer model={model} report={report} view={view} p={p} />
      </g>

      <TitleBlock model={model} report={report} p={p} date={date} />
    </>
  )
}

/** Bản vẽ hoàn chỉnh (dùng cho trang in và các ngữ cảnh tĩnh). */
export function SheetSvg({
  model,
  report,
  view,
  svgRef,
  prefix = 's',
  width,
  height,
  className,
  style,
  date = '31/12/2026',
}: SheetProps) {
  const g = sheetGeometry(model)
  return (
    <svg
      ref={svgRef}
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${g.SW} ${g.SH}`}
      width={width}
      height={height}
      className={className}
      style={style}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={`Mặt bằng bãi xe máy 1.524 m² — ${report.stats.total} xe`}
    >
      <SheetContent model={model} report={report} view={view} prefix={prefix} date={date} />
    </svg>
  )
}
