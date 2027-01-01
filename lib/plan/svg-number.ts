/** Stable SVG serialization: trig results can differ by an ulp between JS engines. */
export function svgNumber(value: number): string {
  // Four decimals preserve 0.1 mm in plan coordinates; Number removes negative zero.
  return String(Number(value.toFixed(4)))
}
