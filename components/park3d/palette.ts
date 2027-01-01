/** Bảng màu vật liệu tự nhiên cho mô hình kiến trúc (không dùng màu neon). */
export const PAL = {
  concrete: '#d6d3cb',
  concreteDark: '#c2beb4',
  kerb: '#b4b0a4',
  paint: '#f4f3ed',
  steel: '#6d7775',
  steelLight: '#9ba4a1',
  chrome: '#c7cccd',
  roof: '#dde0da',
  ground: '#b7beb1',
  road: '#8f9290',
  sidewalk: '#cfcdc5',
  stone: '#c9c5bb',
  glass: '#3a494d',
  windowDark: '#334347',
  wall: '#d8d4ca',
  wallShadow: '#c2beb3',
  soil: '#6c5948',
  foliage: ['#4f7a52', '#5f8a5b', '#447049', '#6b9362'],
  flowers: ['#efe7d6', '#e3c464', '#cf8d90', '#dcd5c8'],
  alert: '#bf3f2c',
  sign: '#f0efe9',
  signInk: '#26383a',
} as const

/** Màu thân xe — phối màu vừa phải, tất định theo mã xe. */
export const BIKE_PAINT = ['#d9d6cf', '#5c6b73', '#8c3c33', '#3d4a45', '#31353a', '#b3a07d', '#78858a']

export function hashString(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

export function bikeColor(id: string): string {
  return BIKE_PAINT[hashString(id) % BIKE_PAINT.length]
}
