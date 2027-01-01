export type Facing = 'up' | 'down' | 'left' | 'right'

export type ZoneId = 'mid' | 'top' | 'left' | 'right' | 'canopy'

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export interface Pt {
  x: number
  y: number
}

export interface PlanParams {
  /** Diện tích khu đất theo bản gốc (m²). */
  lotArea: number
  bayW: number
  bayL: number
  bikeW: number
  bikeL: number
  planter: number
  /** Lối bao bên trái (m). */
  aisleSide: number
  /** Lối bao bên phải (m) — làn VÀO của cổng chính đi tiếp xuống bãi theo lối này. */
  aisleRight: number
  aisleTop: number
  aisleBottom: number
  aisleInter: number
  aisleEntrance: number
  aisleCanopy: number
  minAccess: number
  /** Bề rộng thông thủy mỗi làn cổng chính (m). Cổng chính nằm trên cạnh vát góc trên–phải. */
  gateLane: number
  /** Bề rộng cổng sau (m) trên cạnh trái. Chưa có kích thước xác nhận → tạm tính. */
  gateRearW: number
  canopyRows: number
  midColumns: number
  midPerRow: number
  /**
   * Số xe cụ thể của từng hàng. Không có khoá = 0 xe — không còn cơ chế tự lấp
   * đầy tối đa theo chiều dài đoạn, nên bảng đếm phải đặt số cho mọi hàng.
   */
  counts: Record<string, number>
  /** Hàng đã được người dùng xác nhận kiểm tra lấy xe. */
  verified: Record<string, boolean>
}

export interface Bike {
  id: string
  code: string
  zone: ZoneId
  group: string
  rowId: string
  index: number
  /** Tâm xe trong hệ toạ độ mặt bằng (m). */
  x: number
  y: number
  /** 0 = đầu xe quay lên (bắc), 90 = sang phải, 180 = xuống, 270 = sang trái. */
  angle: number
  facing: Facing
  /** Kích thước hình chiếu bao (m). */
  w: number
  h: number
}

export interface RowAccess {
  status: 'rear' | 'front' | 'blocked' | 'narrow'
  rear?: { aisle: string; width: number }
  front?: { aisle: string; width: number }
}

/**
 * Kết luận lấy xe của một hàng, tính từ hình học:
 * - no-aisle: không có khoảng trống nào kề hàng (giáp ranh / bồn hoa / hàng khác);
 * - narrow: có lối kề nhưng hẹp hơn ngưỡng tiếp cận;
 * - isolated: có lối kề đủ rộng nhưng lối đó không nối ra cổng nào;
 * - ok: có lối kề đủ rộng và lối đó thông ra một cổng.
 */
export interface RowRetrieval {
  status: 'ok' | 'no-aisle' | 'narrow' | 'isolated'
  aisle?: string
  gate?: string
  viaRear?: boolean
}

export interface Row {
  id: string
  zone: ZoneId
  group: string
  label: string
  facing: Facing
  orient: 'v' | 'h'
  rect: Rect
  span: number
  capacity: number
  count: number
  access: RowAccess
  retrieval: RowRetrieval
  bikeIds: string[]
}

export interface Group {
  id: string
  zone: ZoneId
  label: string
  rect: Rect
  rowIds: string[]
  cluster: boolean
}

export interface Aisle {
  id: string
  label: string
  rect: Rect
  kind: 'ring' | 'cross' | 'entrance' | 'break' | 'throat' | 'canopy' | 'central'
}

export interface Planter {
  id: string
  label: string
  rect: Rect
}

export interface Lane {
  id: string
  label: string
  dir: 'in' | 'out'
  /** Bề rộng thông thủy vuông góc với trục làn (m). */
  clearW: number
  /** Đa giác làn trong mặt bằng (m) — dùng chung cho 2D và 3D. */
  poly: Pt[]
  /** Đường trục làn theo chiều lưu thông (ra: tới cổng, vào: vào bãi) — dùng vẽ mũi tên. */
  axis: Pt[]
  /** Tham số (m) của làn dọc cạnh cổng, tính từ đầu a của cạnh. */
  s0: number
  s1: number
}

/** Trụ khung cổng: tâm, kích thước dọc cạnh × vuông góc, góc xoay theo cạnh. */
export interface GatePost {
  x: number
  y: number
  w: number
  d: number
  angle: number
}

export interface GateEdge {
  a: Pt
  b: Pt
  length: number
  angle: number
  inward: Pt
  outward: Pt
}

export interface GateOpening {
  a: Pt
  b: Pt
  width: number
  s0: number
  s1: number
}

export interface Gate {
  id: 'main' | 'rear' | 'stadium'
  label: string
  rect: Rect
  side: 'top' | 'left' | 'bevel'
  lanes: Lane[]
  /** Vị trí hoặc bề rộng chưa được xác nhận trong bản gốc. */
  provisional?: boolean
  /** Cạnh ranh thật mà cổng nằm trên (cổng chính: đoạn cạnh vát). */
  edge?: GateEdge
  /** Khoảng mở thông thủy giữa hai trụ khung. */
  opening?: GateOpening
  posts?: GatePost[]
  center?: Pt
}

export interface PlanModel {
  params: PlanParams
  W: number
  H: number
  lotW: number
  lotH: number
  rows: Row[]
  bikes: Bike[]
  groups: Group[]
  aisles: Aisle[]
  planters: Planter[]
  gates: Gate[]
  canopy: Rect
  /** Lối dẫn từ cửa cổng sau ra phía nhà thi đấu (ngoài ranh, cùng bề rộng cửa). */
  rearApproach: Rect
  marks: {
    xLB1: number
    xAL0: number
    xAL1: number
    xM0: number
    xM1: number
    xAR0: number
    xAR1: number
    xR0: number
    xR1: number
    yTop1: number
    yAT1: number
    yM0: number
    yE0: number
    yE1: number
    yM1: number
    yAB0: number
    yAB1: number
    yRearGate0: number
    yRearGate1: number
    yC0: number
    /** Cao độ (y) điểm kết thúc cạnh vát trên cạnh phải — đỉnh lối bao trên. */
    yBevelEnd: number
    /** Mép phải hàng viền trên (dừng trước làn RA của cổng chính). */
    xTopEnd: number
    /** Mép trên hàng viền phải đoạn trên (dưới làn VÀO). */
    yRightRows0: number
    stacks: number
    columns: number
    stacksPerSide: number
  }
}

export const ZONES: { id: ZoneId; name: string; short: string }[] = [
  { id: 'mid', name: 'Khu giữa', short: 'Giữa' },
  { id: 'top', name: 'Viền trên', short: 'Trên' },
  { id: 'left', name: 'Viền trái', short: 'Trái' },
  { id: 'right', name: 'Viền phải', short: 'Phải' },
  { id: 'canopy', name: 'Dải mái che', short: 'Mái che' },
]

export const ZONE_NAME: Record<ZoneId, string> = {
  mid: 'Khu giữa',
  top: 'Viền trên',
  left: 'Viền trái',
  right: 'Viền phải',
  canopy: 'Dải mái che',
}

/** Mục tiêu theo yêu cầu; chỉ dùng để so sánh, không dùng để sinh số xe. */
export const TARGET = 850
export const MID_TARGET = 480
/** Tổng của 4 khu còn lại (viền trên, viền trái, viền phải, mái che) — không gộp khi báo cáo từng khu. */
export const OUTER_TARGET = 370
