'use client'

import { Component, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls, Sky } from '@react-three/drei'
import * as THREE from 'three'
import {
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  DoorClosed,
  DoorOpen,
  Download,
  Eye,
  EyeOff,
  Layers,
  MonitorX,
  Move3d,
  Navigation,
  SlidersHorizontal,
  Warehouse,
} from 'lucide-react'
import { fmt, type CheckReport } from '@/lib/plan/checks'
import { lotOverflow, lotRuns, lotShape, type LotShape } from '@/lib/plan/lot'
import { downloadBlob } from '@/lib/plan/export'
import { TARGET, ZONES, type PlanModel } from '@/lib/plan/types'
import { cn } from '@/lib/utils'
import { PAL } from './palette'
import { Boundary } from './scene/Boundary'
import { Canopy, type CanopyMode } from './scene/Canopy'
import { Planters } from './scene/Planters'
import { Scooters } from './scene/Scooters'
import { Stadium } from './scene/Stadium'
import { Yard } from './scene/Yard'

type Preset = 'top' | 'overview' | 'gate' | 'gateIn' | 'rear' | 'rearIn' | 'canopy'

const PRESET_SLUG: Record<Preset, string> = {
  top: 'nhin-tu-tren',
  overview: 'phoi-canh',
  gate: 'cong-chinh-ngoai',
  gateIn: 'cong-chinh-trong',
  rear: 'cong-sau-ngoai',
  rearIn: 'cong-sau-trong',
  canopy: 'mai-che',
}

export interface CameraGoal {
  pos: THREE.Vector3
  target: THREE.Vector3
  up: THREE.Vector3
}

interface OrbitHandle {
  target: THREE.Vector3
  update: () => void
}

export interface ExportApi {
  exportPng: (longEdge?: number) => Promise<Blob | null>
}

interface Park3DProps {
  model: PlanModel
  report: CheckReport
  /** Cho phép thanh tiêu đề gọi lệnh xuất ảnh 3D. */
  registerExport?: (fn: (() => Promise<void>) | null) => void
}

function cameraGoal(kind: Preset, model: PlanModel): CameraGoal {
  const W = model.W
  const H = model.H
  const cx = W / 2
  const cz = H / 2
  const main = model.gates.find((g) => g.id === 'main')
  const gateCenter = main?.center ?? { x: W - 4, y: 2 }
  const gateOut = main?.edge?.outward ?? { x: 0, y: -1 }
  const inLaneEnd = main?.lanes.find((l) => l.dir === 'in')?.axis?.slice(-1)[0]
  switch (kind) {
    case 'top':
      return { pos: new THREE.Vector3(cx, 96, cz + 0.02), target: new THREE.Vector3(cx, 0, cz), up: new THREE.Vector3(0, 0, -1) }
    case 'gate':
      // từ ngoài cổng chính (phía cạnh vát) nhìn vào bãi theo hướng làn VÀO
      return {
        pos: new THREE.Vector3(gateCenter.x + gateOut.x * 9.4, 3.5, gateCenter.y + gateOut.y * 9.4),
        target: new THREE.Vector3(gateCenter.x - gateOut.x * 6.4, 1.0, gateCenter.y - gateOut.y * 6.4),
        up: new THREE.Vector3(0, 1, 0),
      }
    case 'gateIn':
      // từ trong bãi (trên lối bao phải) nhìn ra cổng chính trên cạnh vát
      return {
        pos: new THREE.Vector3(
          inLaneEnd ? inLaneEnd.x - 0.2 : gateCenter.x - gateOut.x * 8,
          2.35,
          inLaneEnd ? inLaneEnd.y + 4.0 : gateCenter.y - gateOut.y * 8,
        ),
        target: new THREE.Vector3(gateCenter.x - 0.2, 0.95, gateCenter.y + 0.4),
        up: new THREE.Vector3(0, 1, 0),
      }
    case 'rear': {
      const rear = model.gates.find((g) => g.id === 'rear')
      const gy = rear ? rear.rect.y + rear.rect.h / 2 : model.marks.yAB0 + model.params.aisleBottom / 2
      return {
        pos: new THREE.Vector3(-5.9, 3.0, gy - 4.3),
        target: new THREE.Vector3(0.8, 0.95, gy + 0.4),
        up: new THREE.Vector3(0, 1, 0),
      }
    }
    case 'rearIn': {
      const rear = model.gates.find((g) => g.id === 'rear')
      const gy = rear ? rear.rect.y + rear.rect.h / 2 : model.marks.yAB0 + model.params.aisleBottom / 2
      return {
        pos: new THREE.Vector3(model.marks.xAL0 + 2.4, 1.9, gy),
        target: new THREE.Vector3(-2.4, 0.85, gy),
        up: new THREE.Vector3(0, 1, 0),
      }
    }
    case 'canopy':
      return {
        pos: new THREE.Vector3(W - 1.3, 1.95, model.marks.yAB0 + 0.45),
        target: new THREE.Vector3(0, 2.5, model.marks.yAB0 + 1.1),
        up: new THREE.Vector3(0, 1, 0),
      }
    default:
      return {
        pos: new THREE.Vector3(cx + 37, 41, H + 31),
        target: new THREE.Vector3(cx - 2, 0.5, cz + 2),
        up: new THREE.Vector3(0, 1, 0),
      }
  }
}

function Lighting({ model }: { model: PlanModel }) {
  const cx = model.W / 2
  const cz = model.H / 2
  const lightRef = useRef<THREE.DirectionalLight>(null)
  const targetRef = useRef<THREE.Object3D>(null)

  useEffect(() => {
    const light = lightRef.current
    const target = targetRef.current
    if (light && target) {
      light.target = target
      target.updateMatrixWorld()
    }
  }, [])

  return (
    <>
      <Sky sunPosition={[58, 56, 50]} turbidity={5.5} rayleigh={2.1} mieCoefficient={0.005} mieDirectionalG={0.86} />
      <fog attach="fog" args={['#dce7ec', 320, 1400]} />
      <hemisphereLight args={['#dfeef8', '#9c9a8d', 0.45]} />
      <ambientLight intensity={0.08} />
      <object3D ref={targetRef} position={[cx, 0, cz]} />
      <directionalLight
        ref={lightRef}
        position={[cx + 58, 60, cz + 52]}
        intensity={3.3}
        color="#ffeccf"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-78}
        shadow-camera-right={78}
        shadow-camera-top={78}
        shadow-camera-bottom={-78}
        shadow-camera-near={10}
        shadow-camera-far={260}
        shadow-bias={-0.0003}
        shadow-normalBias={0.035}
        shadow-radius={2.5}
      />
      <directionalLight position={[cx - 40, 46, cz - 44]} intensity={0.32} color="#cfe1ef" />
    </>
  )
}

export function CameraDirector({ goal }: { goal: CameraGoal }) {
  const controls = useThree((s) => s.controls) as unknown as OrbitHandle | null
  const camera = useThree((s) => s.camera)
  const lastGoal = useRef<CameraGoal | null>(null)
  const anim = useRef<{
    t: number
    dur: number
    fromPos: THREE.Vector3
    toPos: THREE.Vector3
    fromTarget: THREE.Vector3
    toTarget: THREE.Vector3
    fromUp: THREE.Vector3
    toUp: THREE.Vector3
  } | null>(null)
  const mounted = useRef(false)

  useEffect(() => {
    if (!controls) return
    if (!mounted.current) {
      mounted.current = true
      lastGoal.current = goal
      camera.position.copy(goal.pos)
      controls.target.copy(goal.target)
      camera.up.copy(goal.up)
      camera.lookAt(goal.target)
      controls.update()
    }
  }, [controls, camera, goal])

  useFrame((_, delta) => {
    if (!controls) return
    if (lastGoal.current !== goal) {
      lastGoal.current = goal
      anim.current = {
        t: 0,
        dur: 0.9,
        fromPos: camera.position.clone(),
        toPos: goal.pos.clone(),
        fromTarget: controls.target.clone(),
        toTarget: goal.target.clone(),
        fromUp: camera.up.clone(),
        toUp: goal.up.clone(),
      }
    }
    const a = anim.current
    if (!a) return
    a.t = Math.min(1, a.t + delta / a.dur)
    const k = a.t * a.t * (3 - 2 * a.t)
    camera.position.lerpVectors(a.fromPos, a.toPos, k)
    controls.target.lerpVectors(a.fromTarget, a.toTarget, k)
    camera.up.lerpVectors(a.fromUp, a.toUp, k)
    if (camera.up.lengthSq() < 1e-6) camera.up.copy(a.toUp)
    camera.up.normalize()
    controls.update()
    if (a.t >= 1) anim.current = null
  })

  return null
}

export function ExportBridge({ api }: { api: React.RefObject<ExportApi | null> }) {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const size = useThree((s) => s.size)

  useEffect(() => {
    api.current = {
      exportPng: async (longEdge = 4096) => {
        const w = size.width
        const h = size.height
        if (!w || !h) return null
        const scale = Math.max(1, longEdge / Math.max(w, h))
        const prevDpr = gl.getPixelRatio()
        const prevAspect = camera.aspect
        gl.setPixelRatio(1)
        gl.setSize(Math.round(w * scale), Math.round(h * scale), false)
        camera.aspect = w / h
        camera.updateProjectionMatrix()
        gl.render(scene, camera)
        const blob = await new Promise<Blob | null>((resolve) => gl.domElement.toBlob((b) => resolve(b), 'image/png'))
        gl.setPixelRatio(prevDpr)
        gl.setSize(w, h, false)
        camera.aspect = prevAspect
        camera.updateProjectionMatrix()
        gl.render(scene, camera)
        return blob
      },
    }
    return () => {
      api.current = null
    }
  }, [gl, scene, camera, size, api])

  return null
}

function HudButton({
  onClick,
  active,
  title,
  children,
}: {
  onClick: () => void
  active?: boolean
  title: string
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-label={title}
      aria-pressed={active}
      className={cn(
        'inline-flex h-8 items-center gap-1.5 rounded-md px-2 sm:px-3 text-[11.5px] font-medium transition-colors',
        active ? 'bg-ink text-panel' : 'text-ink-2 hover:bg-line-2 hover:text-ink',
      )}
    >
      {children}
    </button>
  )
}

function LegendRow({ color, label, note }: { color: string; label: string; note?: string }) {
  return (
    <li className="flex items-center gap-2 text-[11px] leading-snug text-ink-2">
      <span className="h-3 w-3 shrink-0 rounded-[3px] border border-ink/15" style={{ backgroundColor: color }} aria-hidden />
      <span className="text-ink">{label}</span>
      {note ? <span className="text-ink-3">{note}</span> : null}
    </li>
  )
}

const CANOPY_LABEL: Record<CanopyMode, string> = { solid: 'đặc', ghost: 'trong suốt', hidden: 'ẩn' }

function canCreateWebGL(): boolean {
  try {
    const probe = document.createElement('canvas')
    return Boolean(probe.getContext('webgl2') ?? probe.getContext('webgl'))
  } catch {
    return false
  }
}

export class SceneErrorBoundary extends Component<{ children: ReactNode; onError: (message: string) => void }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: Error) {
    this.props.onError(error?.message || 'crashed')
  }

  render() {
    return this.state.failed ? null : this.props.children
  }
}

export function Park3D({ model, report, registerExport }: Park3DProps) {
  const [preset, setPreset] = useState<Preset>('overview')
  const [nonce, setNonce] = useState(0)
  const [canopyMode, setCanopyMode] = useState<CanopyMode>('solid')
  const [showLines, setShowLines] = useState(true)
  const [showArrows, setShowArrows] = useState(true)
  const [panelOpen, setPanelOpen] = useState(true)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const [sceneError, setSceneError] = useState<string | null>(null)

  useEffect(() => {
    if (!canCreateWebGL()) setSceneError('unsupported')
  }, [])

  const exportApi = useRef<ExportApi | null>(null)
  const initialGoal = useRef<CameraGoal | null>(null)
  if (!initialGoal.current) initialGoal.current = cameraGoal('overview', model)

  const shape: LotShape = useMemo(() => lotShape(model), [model])
  const runs = useMemo(() => lotRuns(model, shape), [model, shape])
  const overflow = useMemo(() => lotOverflow(model, shape), [model, shape])
  const flaggedIds = useMemo(() => {
    const set = new Set<string>(overflow.bikeIds)
    for (const [id, flags] of Object.entries(report.bikeFlags)) {
      if (flags.length > 0) set.add(id)
    }
    return Array.from(set)
  }, [overflow, report.bikeFlags])

  const goal = useMemo(() => cameraGoal(preset, model), [preset, nonce, model])

  const go = useCallback((next: Preset) => {
    setPreset(next)
    setNonce((n) => n + 1)
  }, [])

  const cycleCanopy = useCallback(() => {
    setCanopyMode((m) => (m === 'solid' ? 'ghost' : m === 'ghost' ? 'hidden' : 'solid'))
  }, [])

  const exportPng = useCallback(async () => {
    if (busy) return
    setBusy(true)
    setNote(null)
    try {
      const blob = await exportApi.current?.exportPng(4096)
      if (blob) {
        downloadBlob(blob, `bai-xe-may-1524m2-3d-${PRESET_SLUG[preset]}.png`)
        setNote('Đã xuất PNG 3D (cạnh dài 4096 px, không có giao diện điều khiển).')
      } else {
        setNote('Mô hình chưa sẵn sàng để xuất ảnh — thử lại sau vài giây.')
      }
    } catch {
      setNote('Không xuất được PNG 3D. Thử lại sau khi mô hình hiện xong.')
    } finally {
      setBusy(false)
    }
  }, [busy, preset])

  useEffect(() => {
    if (!registerExport) return
    registerExport(exportPng)
    return () => registerExport(null)
  }, [registerExport, exportPng])

  useEffect(() => {
    if (!note) return
    const id = window.setTimeout(() => setNote(null), 5200)
    return () => window.clearTimeout(id)
  }, [note])

  const flaggedCount = flaggedIds.length
  const rearGate = model.gates.find((g) => g.id === 'rear')
  const mainGate = model.gates.find((g) => g.id === 'main')

  if (sceneError) {
    return (
      <div className="flex h-full min-h-0 w-full items-center justify-center overflow-auto bg-panel-2 p-4">
        <div role="alert" className="max-w-md rounded-xl border border-line bg-panel p-5 text-center shadow-sm">
          <MonitorX className="mx-auto h-8 w-8 text-ink-3" aria-hidden />
          <h2 className="mt-3 text-balance text-base font-semibold text-ink">Không dựng được phối cảnh 3D</h2>
          <p className="mt-2 text-pretty text-sm leading-relaxed text-ink-2">
            {sceneError === 'unsupported'
              ? 'Trình duyệt đang tắt WebGL nên không vẽ được mô hình 3D. Hãy bật tăng tốc phần cứng hoặc mở bằng trình duyệt khác — tab “Mặt bằng” vẫn dùng bình thường.'
              : 'WebGL gặp lỗi khi khởi tạo mô hình 3D. Hãy tải lại trang hoặc chuyển sang tab “Mặt bằng”.'}
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="relative h-full min-h-0 w-full overflow-hidden bg-[#dce7ec]">
      <div
        className="absolute inset-0"
        role="img"
        aria-label={`Phối cảnh 3D bãi xe máy 1.524 m² — ${report.stats.total} xe, ${report.stats.midCount} xe khu giữa, nhà thi đấu bên trái, mái che ở dải dưới`}
      >
        <SceneErrorBoundary onError={() => setSceneError('crashed')}>
        <Canvas
          shadows
          dpr={[1, 1.8]}
          gl={{ antialias: true, preserveDrawingBuffer: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
          camera={{ fov: 36, near: 0.1, far: 900, position: [initialGoal.current.pos.x, initialGoal.current.pos.y, initialGoal.current.pos.z] }}
        >
          <Lighting model={model} />
          <Yard model={model} shape={shape} runs={runs} showLines={showLines} showArrows={showArrows} flaggedIds={flaggedIds} />
          <Scooters bikes={model.bikes} />
          <Planters planters={model.planters} />
          <Canopy model={model} mode={canopyMode} />
          <Boundary model={model} shape={shape} runs={runs} />
          <Stadium model={model} />
          <OrbitControls
            makeDefault
            enableDamping
            dampingFactor={0.085}
            minDistance={2.2}
            maxDistance={230}
            maxPolarAngle={Math.PI / 2 - 0.015}
            screenSpacePanning
          />
          <CameraDirector goal={goal} />
          <ExportBridge api={exportApi} />
        </Canvas>
        </SceneErrorBoundary>
      </div>

      {/* thanh công cụ nổi */}
      <div className="pointer-events-none absolute inset-x-3 top-3 z-10 flex items-start justify-between gap-3">
        <div className="pointer-events-auto flex flex-wrap items-center gap-1 rounded-lg border border-line bg-panel/95 p-1.5 shadow-sm backdrop-blur">
          <HudButton onClick={() => go('top')} active={preset === 'top'} title="Nhìn từ trên">
            <ArrowUp className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Nhìn từ trên</span>
          </HudButton>
          <HudButton onClick={() => go('overview')} active={preset === 'overview'} title="Phối cảnh toàn bãi">
            <Move3d className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Phối cảnh</span>
          </HudButton>
          <HudButton onClick={() => go('gate')} active={preset === 'gate'} title="Cổng chính trên cạnh vát — nhìn từ ngoài vào bãi">
            <DoorOpen className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">Cổng chính · ngoài</span>
          </HudButton>
          <HudButton onClick={() => go('gateIn')} active={preset === 'gateIn'} title="Cổng chính trên cạnh vát — nhìn từ trong bãi ra">
            <Navigation className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">Cổng chính · trong</span>
          </HudButton>
          <HudButton onClick={() => go('rear')} active={preset === 'rear'} title="Cận cảnh cổng sau nhìn từ phía nhà thi đấu">
            <DoorClosed className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">Cổng sau · ngoài</span>
          </HudButton>
          <HudButton
            onClick={() => go('rearIn')}
            active={preset === 'rearIn'}
            title="Góc nhìn mới: đứng trong lối bao dưới nhìn xuyên cổng sau ra lối dẫn phía nhà thi đấu"
          >
            <Navigation className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">Cổng sau · trong</span>
          </HudButton>
          <HudButton onClick={() => go('canopy')} active={preset === 'canopy'} title="Cận cảnh dải mái che nhìn dọc lối bao dưới">
            <Warehouse className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">Mái che</span>
          </HudButton>
          <span className="mx-1 h-5 w-px bg-line hidden sm:block" aria-hidden />
          <HudButton onClick={cycleCanopy} active={canopyMode !== 'hidden'} title="Ẩn/hiện mái che (đặc → trong suốt → ẩn)">
            {canopyMode === 'hidden' ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">Mái: {CANOPY_LABEL[canopyMode]}</span>
          </HudButton>
          <label className="hidden md:flex items-center gap-1.5 px-2 text-[11px] text-ink-2">
            <input type="checkbox" checked={showLines} onChange={(e) => setShowLines(e.target.checked)} className="h-3.5 w-3.5 accent-[var(--color-ink)]" />
            Vạch đỗ
          </label>
          <label className="hidden md:flex items-center gap-1.5 px-2 text-[11px] text-ink-2">
            <input type="checkbox" checked={showArrows} onChange={(e) => setShowArrows(e.target.checked)} className="h-3.5 w-3.5 accent-[var(--color-ink)]" />
            Hướng đi
          </label>
          <button
            onClick={exportPng}
            disabled={busy}
            title="Xuất PNG 3D độ phân giải cao, không có giao diện điều khiển"
            className={cn(
              'ml-auto inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-[11.5px] font-medium transition-colors',
              busy ? 'bg-ink/50 text-panel' : 'bg-ink text-panel hover:bg-ink/85'
            )}
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{busy ? 'Đang xuất…' : 'Xuất PNG'}</span>
          </button>
        </div>

        {/* bảng điều khiển thu gọn được */}
        <div className="pointer-events-auto">
          {panelOpen ? (
            <aside
              aria-label="Bảng điều khiển 3D"
              className="w-[300px] max-w-[78vw] rounded-lg border border-line bg-panel/95 shadow-sm backdrop-blur hidden md:block"
            >
              <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2">
                <span className="flex items-center gap-1.5 text-[12px] font-semibold text-ink">
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  Bảng điều khiển 3D
                </span>
                <button
                  type="button"
                  onClick={() => setPanelOpen(false)}
                  aria-expanded
                  aria-label="Thu gọn bảng điều khiển"
                  title="Thu gọn bảng điều khiển"
                  className="inline-flex h-6 w-6 items-center justify-center rounded text-ink-2 transition-colors hover:bg-line-2 hover:text-ink"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              <div className="max-h-[calc(100dvh-150px)] space-y-3 overflow-y-auto px-3 py-3 text-[11.5px] leading-snug">
                <dl className="grid grid-cols-2 gap-2">
                  <div className="rounded-md bg-panel-2 px-2 py-1.5">
                    <dt className="font-mono text-[9.5px] uppercase tracking-wider text-ink-3">Tổng xe (dữ liệu 2D)</dt>
                    <dd className="font-mono text-[15px] font-semibold text-ink">{fmt(report.stats.total, 0)}</dd>
                  </div>
                  <div className="rounded-md bg-panel-2 px-2 py-1.5">
                    <dt className="font-mono text-[9.5px] uppercase tracking-wider text-ink-3">Khu giữa</dt>
                    <dd className="font-mono text-[15px] font-semibold text-ink">
                      {report.stats.midCount}
                      <span className="text-[11px] font-normal text-ink-3"> / {report.stats.midTarget}</span>
                    </dd>
                  </div>
                  <div className="rounded-md bg-panel-2 px-2 py-1.5">
                    <dt className="font-mono text-[9.5px] uppercase tracking-wider text-ink-3">Xe ngoài ranh / lỗi</dt>
                    <dd className={cn('font-mono text-[15px] font-semibold', flaggedCount > 0 ? 'text-alert' : 'text-ink')}>{flaggedCount}</dd>
                  </div>
                  <div className="rounded-md bg-panel-2 px-2 py-1.5">
                    <dt className="font-mono text-[9.5px] uppercase tracking-wider text-ink-3">Bồn hoa ngoài ranh</dt>
                    <dd className={cn('font-mono text-[15px] font-semibold', overflow.planterOutsideArea > 0.5 ? 'text-alert' : 'text-ink')}>
                      {fmt(overflow.planterOutsideArea, 0)} <span className="text-[11px] font-normal text-ink-3">m²</span>
                    </dd>
                  </div>
                </dl>

                <div>
                  <div className="mb-1 font-mono text-[9.5px] uppercase tracking-wider text-ink-3">Số lượng theo khu</div>
                  <dl className="space-y-1">
                    {ZONES.map((z) => (
                      <div key={z.id} className="flex items-baseline justify-between gap-2">
                        <dt className="text-ink-2">{z.name}</dt>
                        <dd className="font-mono tabular-nums text-ink">{fmt(report.stats.byZone[z.id], 0)}</dd>
                      </div>
                    ))}
                    <div className="flex items-baseline justify-between gap-2 border-t border-line pt-1">
                      <dt className="text-ink-2">Có lối lấy xe</dt>
                      <dd className="font-mono tabular-nums text-ink">
                        {fmt(report.stats.retrievableBikes, 0)} <span className="text-ink-3">/ {fmt(report.stats.total, 0)}</span>
                      </dd>
                    </div>
                    <div className="flex items-baseline justify-between gap-2 border-t border-line pt-1">
                      <dt className="font-semibold text-ink">Tổng cộng</dt>
                      <dd className="font-mono font-semibold tabular-nums text-ink">
                        {fmt(report.stats.total, 0)} <span className="font-normal text-ink-3">/ mục tiêu {TARGET}</span>
                      </dd>
                    </div>
                  </dl>
                </div>

                {flaggedCount > 0 && (
                  <p className="rounded-md border border-alert/35 bg-[#fdf3ef] px-2 py-1.5 text-[11px] text-alert">
                    Vòng đỏ đánh dấu xe nằm ngoài ranh đa giác hoặc bị kiểm tra hình học. Xe vẫn vẽ nguyên vẹn, không cắt hình, không dời xe.
                  </p>
                )}

                <div className="space-y-1.5">
                  <label className="flex items-center justify-between gap-2 text-ink">
                    <span>Vạch đỗ trắng</span>
                    <input type="checkbox" checked={showLines} onChange={(e) => setShowLines(e.target.checked)} className="h-3.5 w-3.5 accent-[var(--color-ink)]" />
                  </label>
                  <label className="flex items-center justify-between gap-2 text-ink">
                    <span>Mũi tên lưu thông</span>
                    <input type="checkbox" checked={showArrows} onChange={(e) => setShowArrows(e.target.checked)} className="h-3.5 w-3.5 accent-[var(--color-ink)]" />
                  </label>
                </div>

                <div>
                  <div className="mb-1 font-mono text-[9.5px] uppercase tracking-wider text-ink-3">Cổng chính · cạnh vát 5,784 m</div>
                  <p className="text-[11px] leading-snug text-ink-2">
                    Khung cổng xoay theo hướng cạnh vát nối cạnh trên với cạnh phải (ngay trên bồn hoa phải). Khoảng mở{' '}
                    <span className="font-mono text-ink">{mainGate?.opening ? fmt(mainGate.opening.width) : '—'} m</span> = 2 làn ×{' '}
                    <span className="font-mono text-ink">{mainGate?.lanes[0] ? fmt(mainGate.lanes[0].clearW) : '—'} m</span> (RA + VÀO) theo mặt bằng. Mô hình 3D bổ sung đảo giữa rộng 0,44 m, trụ phát/thu vé, camera biển số và hai barrier. Bấm trụ barrier để mở/đóng. Đảo làm giảm bề rộng thông xe thực tế; kích thước làn cần được điều chỉnh khi chốt mặt bằng.
                  </p>
                </div>

                <div>
                  <div className="mb-1 font-mono text-[9.5px] uppercase tracking-wider text-ink-3">Cổng sau · cạnh trái</div>
                  <p className="text-[11px] leading-snug text-ink-2">
                    Khoảng mở thật <span className="font-mono text-ink">{rearGate ? fmt(rearGate.rect.h, 2) : '—'} m</span> trên cạnh trái, ngang lối bao dưới, ngay trên mái che, thông ra lối dẫn phía nhà thi đấu. Bề rộng đang là tạm tính — đổi trong tab “Mặt bằng” → Bố cục.
                  </p>
                </div>

                <div>
                  <div className="mb-1 font-mono text-[9.5px] uppercase tracking-wider text-ink-3">Vật liệu trong mô hình</div>
                  <ul className="space-y-1">
                    <LegendRow color={PAL.concrete} label="Sân bê tông" note="vạch đỗ + mũi tên sơn" />
                    <LegendRow color={PAL.kerb} label="Bồn hoa" note="bó vỉa, đất, cây thấp, hoa" />
                    <LegendRow color={PAL.roof} label="Mái che" note="cột, khung thép, tôn" />
                    <LegendRow color={PAL.wall} label="Nhà thi đấu" note="khối minh họa" />
                    <LegendRow color={PAL.steel} label="Hàng rào, cổng" note="theo đúng vị trí dữ liệu" />
                  </ul>
                </div>

                <p className="border-t border-line pt-2 text-[10.5px] leading-relaxed text-ink-3">
                  Mô hình 3D dùng chung dữ liệu từng xe với bản 2D (cùng id, vị trí, góc quay, số lượng). Không thêm cây hoặc công trình vào khu đỗ;
                  nhà thi đấu và vật liệu chỉ là minh họa bối cảnh. Dựng hình đẹp không xác nhận đã đủ {TARGET} chỗ sử dụng được.
                </p>
              </div>
            </aside>
          ) : (
            <button
              type="button"
              onClick={() => setPanelOpen(true)}
              aria-expanded={false}
              aria-label="Mở bảng điều khiển 3D"
              title="Mở bảng điều khiển 3D"
              className="hidden md:inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-panel/95 px-3 text-[11.5px] font-medium text-ink shadow-sm backdrop-blur transition-colors hover:bg-panel"
            >
              <Layers className="h-3.5 w-3.5" />
              Bảng điều khiển
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* chú thích dưới */}
      <div className="pointer-events-none absolute inset-x-3 bottom-3 z-10 flex flex-wrap items-end justify-between gap-2">
        <p className="pointer-events-auto rounded-lg border border-line bg-panel/92 px-2.5 py-1.5 text-[10.5px] text-ink-2 shadow-sm backdrop-blur">
          Rê để xoay · cuộn để phóng to · giữ chuột phải hoặc hai ngón để di chuyển · mô hình minh họa, không phải CAD thẩm định.
        </p>
        {note ? (
          <p role="status" className="pointer-events-auto rounded-lg border border-line bg-panel/95 px-2.5 py-1.5 text-[10.5px] text-ink shadow-sm backdrop-blur">
            {note}
          </p>
        ) : null}
      </div>
    </div>
  )
}
