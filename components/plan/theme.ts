export const PALETTE = {
  sheet: '#fbfbf7',
  paper: '#ffffff',
  ink: '#1b2a2b',
  inkSoft: '#586a69',
  inkFaint: '#9ba8a5',
  line: '#c3cdc7',
  grid: '#e4e9e3',
  ground: '#f5f6f1',
  strip: '#e7ece5',
  stripLine: '#b3c1b8',
  dark: '#1e5b40',
  darkHi: '#2f7757',
  green: '#2fa05a',
  greenInk: '#1c7a43',
  greenWash: '#2fa05a',
  red: '#bf3f2c',
  redWash: '#bf3f2c',
  context: '#eef0ea',
} as const

export const FONT_SANS = "'Be Vietnam Pro', 'Segoe UI', Roboto, Arial, sans-serif"
export const FONT_MONO = "'JetBrains Mono', 'SF Mono', Consolas, monospace"

/** Bề rộng xấp xỉ của chữ mono (đơn vị mét), dùng để căn nhãn và nền nhãn. */
export function monoWidth(text: string, size: number): number {
  return text.length * size * 0.62
}
