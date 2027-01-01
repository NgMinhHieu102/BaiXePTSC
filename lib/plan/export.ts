const FONT_IMPORT =
  "@import url('https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600;700&display=swap');"

function num(v: number, digits = 2): string {
  return Number(v.toFixed(digits)).toString()
}

function cloneForExport(svg: SVGSVGElement, widthAttr: string, heightAttr: string, viewBox: string): SVGSVGElement {
  const clone = svg.cloneNode(true) as SVGSVGElement
  clone.removeAttribute('class')
  clone.removeAttribute('style')
  clone.removeAttribute('aria-label')
  clone.removeAttribute('role')
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  clone.setAttribute('width', widthAttr)
  clone.setAttribute('height', heightAttr)
  clone.setAttribute('viewBox', viewBox)
  const style = document.createElementNS('http://www.w3.org/2000/svg', 'style')
  style.textContent = FONT_IMPORT
  clone.insertBefore(style, clone.firstChild)
  return clone
}

/** SVG vector, tỉ lệ 1:100 (1 m mặt bằng = 10 mm trên bản xuất). */
export function sheetToSvgString(svg: SVGSVGElement, SW: number, SH: number): string {
  const clone = cloneForExport(svg, `${num(SW * 10)}mm`, `${num(SH * 10)}mm`, `0 0 ${num(SW, 3)} ${num(SH, 3)}`)
  return `<?xml version="1.0" encoding="UTF-8"?>\n${new XMLSerializer().serializeToString(clone)}`
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
}

export function downloadText(text: string, filename: string, mime: string): void {
  downloadBlob(new Blob([text], { type: mime }), filename)
}

export async function sheetToPngBlob(svg: SVGSVGElement, SW: number, SH: number, scale: number): Promise<Blob> {
  const clone = cloneForExport(svg, `${num(SW * scale, 1)}`, `${num(SH * scale, 1)}`, `0 0 ${num(SW, 3)} ${num(SH, 3)}`)
  const xml = new XMLSerializer().serializeToString(clone)
  const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`
  const img = new Image()
  img.decoding = 'sync'
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve()
    img.onerror = () => reject(new Error('Không vẽ được ảnh từ SVG'))
    img.src = dataUrl
  })
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(SW * scale)
  canvas.height = Math.round(SH * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Không tạo được canvas')
  ctx.fillStyle = '#fbfbf7'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error('Không xuất được PNG'))
    }, 'image/png')
  })
}
