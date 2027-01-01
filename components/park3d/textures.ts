import * as THREE from 'three'

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d') as CanvasRenderingContext2D]
}

function rng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function finish(canvas: HTMLCanvasElement, repeatX: number, repeatY: number): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(repeatX, repeatY)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

const cache = new Map<string, THREE.CanvasTexture>()

/** Bê tông nhạt: đốm mịn + khe co giãn mờ (tile 2 m). */
export function concreteTexture(repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const key = `concrete:${repeatX}:${repeatY}`
  const hit = cache.get(key)
  if (hit) return hit
  const [c, g] = makeCanvas(256, 256)
  g.fillStyle = '#d8d5cd'
  g.fillRect(0, 0, 256, 256)
  const r = rng(7)
  for (let i = 0; i < 2600; i++) {
    const x = r() * 256
    const y = r() * 256
    const a = 0.03 + r() * 0.05
    g.fillStyle = r() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(70,68,60,${a})`
    const s = 1 + r() * 2.2
    g.fillRect(x, y, s, s)
  }
  g.strokeStyle = 'rgba(120,116,106,0.22)'
  g.lineWidth = 2
  g.strokeRect(1, 1, 254, 254)
  const tex = finish(c, repeatX, repeatY)
  cache.set(key, tex)
  return tex
}

/** Tôn mái: sọc sóng dọc. */
export function corrugatedTexture(repeatX = 12, repeatY = 1): THREE.CanvasTexture {
  const key = `corrugated:${repeatX}:${repeatY}`
  const hit = cache.get(key)
  if (hit) return hit
  const [c, g] = makeCanvas(128, 8)
  g.fillStyle = '#e6e8e3'
  g.fillRect(0, 0, 128, 8)
  for (let x = 0; x < 128; x += 8) {
    const grad = g.createLinearGradient(x, 0, x + 8, 0)
    grad.addColorStop(0, 'rgba(255,255,255,0.55)')
    grad.addColorStop(0.45, 'rgba(255,255,255,0.0)')
    grad.addColorStop(1, 'rgba(60,66,66,0.26)')
    g.fillStyle = grad
    g.fillRect(x, 0, 8, 8)
  }
  const tex = finish(c, repeatX, repeatY)
  cache.set(key, tex)
  return tex
}

/** Lưới thép hàng rào (nền trong suốt). */
export function fenceTexture(repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const key = `fence:${repeatX}:${repeatY}`
  const hit = cache.get(key)
  if (hit) return hit
  const [c, g] = makeCanvas(64, 64)
  g.clearRect(0, 0, 64, 64)
  g.strokeStyle = 'rgba(140,150,148,0.95)'
  g.lineWidth = 2.2
  for (let i = 4; i < 64; i += 13) {
    g.beginPath()
    g.moveTo(i, 0)
    g.lineTo(i, 64)
    g.stroke()
    g.beginPath()
    g.moveTo(0, i)
    g.lineTo(64, i)
    g.stroke()
  }
  const tex = finish(c, repeatX, repeatY)
  tex.anisotropy = 4
  cache.set(key, tex)
  return tex
}

/** Đất trồng trong bồn hoa. */
export function soilTexture(repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const key = `soil:${repeatX}:${repeatY}`
  const hit = cache.get(key)
  if (hit) return hit
  const [c, g] = makeCanvas(128, 128)
  g.fillStyle = '#6c5948'
  g.fillRect(0, 0, 128, 128)
  const r = rng(19)
  for (let i = 0; i < 1400; i++) {
    const a = 0.06 + r() * 0.12
    g.fillStyle = r() > 0.5 ? `rgba(40,30,22,${a})` : `rgba(148,124,98,${a})`
    g.fillRect(r() * 128, r() * 128, 1 + r() * 3, 1 + r() * 3)
  }
  const tex = finish(c, repeatX, repeatY)
  cache.set(key, tex)
  return tex
}

/** Mặt đường nhựa. */
export function asphaltTexture(repeatX = 12, repeatY = 2): THREE.CanvasTexture {
  const key = `asphalt:${repeatX}:${repeatY}`
  const hit = cache.get(key)
  if (hit) return hit
  const [c, g] = makeCanvas(128, 128)
  g.fillStyle = '#9c9f9c'
  g.fillRect(0, 0, 128, 128)
  const r = rng(31)
  for (let i = 0; i < 2200; i++) {
    const a = 0.05 + r() * 0.12
    g.fillStyle = r() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(30,32,32,${a})`
    g.fillRect(r() * 128, r() * 128, 1 + r() * 2, 1 + r() * 2)
  }
  const tex = finish(c, repeatX, repeatY)
  cache.set(key, tex)
  return tex
}

/** Biển chữ trên cổng (chỉ vẽ chữ, nền đặc). */
export function signTexture(text: string): THREE.CanvasTexture {
  const key = `sign:${text}`
  const hit = cache.get(key)
  if (hit) return hit
  const [c, g] = makeCanvas(1024, 192)
  g.fillStyle = '#f0efe9'
  g.fillRect(0, 0, 1024, 192)
  g.strokeStyle = '#c8c5bc'
  g.lineWidth = 6
  g.strokeRect(8, 8, 1008, 176)
  g.fillStyle = '#26383a'
  g.font = '700 96px "Be Vietnam Pro", system-ui, -apple-system, sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(text, 512, 104, 950)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  cache.set(key, tex)
  return tex
}
