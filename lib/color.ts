/** Neon stops used across the rice: magenta → violet → cyan → lime → amber. */
export const PALETTE = ["#ff2bd6", "#9b5cff", "#22d3ee", "#a3ff12", "#ffb020"]

function parse(hex: string): [number, number, number] {
  const h = hex.replace("#", "")
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number]
}

function toHex(n: number) {
  return Math.round(Math.max(0, Math.min(255, n)))
    .toString(16)
    .padStart(2, "0")
}

export function lerpHex(a: string, b: string, t: number): string {
  const [ar, ag, ab] = parse(a)
  const [br, bg, bb] = parse(b)
  return "#" + toHex(ar + (br - ar) * t) + toHex(ag + (bg - ag) * t) + toHex(ab + (bb - ab) * t)
}

/** n colors sampled along the cyclic gradient through `stops`, shifted by `phase` (period 1). */
export function gradient(stops: string[], n: number, phase: number): string[] {
  const out: string[] = []
  for (let i = 0; i < n; i++) {
    // Round away float noise so phase and phase+1 sample identically.
    const raw = (((i / Math.max(1, n) + phase) % 1) + 1) % 1
    const p = (Math.round(raw * 1e9) / 1e9) % 1
    const pos = p * stops.length
    const idx = Math.floor(pos) % stops.length
    out.push(lerpHex(stops[idx], stops[(idx + 1) % stops.length], pos - Math.floor(pos)))
  }
  return out
}
