export type Flake = { x: number; y: number; speed: number }

/** Rows per tick (10 fps): far, middle, near. */
export const SPEEDS = [0.2, 0.4, 0.7] as const
export const SNOW_CHARS = ["·", ".", "*"] as const

export function snowChar(speed: number): string {
  const i = SPEEDS.indexOf(speed as (typeof SPEEDS)[number])
  return SNOW_CHARS[i < 0 ? 0 : i]
}

const pick = <T>(items: readonly T[], rand: () => number) => items[Math.min(items.length - 1, Math.floor(rand() * items.length))]

export function createSnow(count: number, width: number, height: number, rand: () => number): Flake[] {
  return Array.from({ length: count }, () => ({
    x: Math.floor(rand() * Math.max(1, width)),
    y: rand() * Math.max(1, height),
    speed: pick(SPEEDS, rand),
  }))
}

export function stepSnow(flakes: Flake[], width: number, height: number, rand: () => number): Flake[] {
  const w = Math.max(1, width)
  return flakes.map((f) => {
    const y = f.y + f.speed
    if (y >= height) return { x: Math.floor(rand() * w), y: y - Math.floor(y / Math.max(1, height)) * height, speed: f.speed }
    return { x: f.x % w, y, speed: f.speed }
  })
}

/** Most common RGBA among `cells` cells of a 4-channel background plane (sampled for big screens). */
export function pageBackground(bg: ArrayLike<number>, cells: number): [number, number, number, number] {
  const counts = new Map<string, number>()
  const stride = cells > 4096 ? 7 : 1
  let best = "0,0,0,0"
  let bestCount = 0
  for (let i = 0; i < cells; i += stride) {
    const key = `${bg[i * 4]},${bg[i * 4 + 1]},${bg[i * 4 + 2]},${bg[i * 4 + 3]}`
    const n = (counts.get(key) ?? 0) + 1
    counts.set(key, n)
    if (n > bestCount) {
      bestCount = n
      best = key
    }
  }
  return best.split(",").map(Number) as [number, number, number, number]
}

/** True when any cell within rx columns and ry rows of (x, y) is occupied. */
export function nearOccupied(
  x: number,
  y: number,
  width: number,
  height: number,
  occupied: (i: number) => boolean,
  rx: number,
  ry: number,
): boolean {
  for (let yy = Math.max(0, y - ry); yy <= Math.min(height - 1, y + ry); yy++)
    for (let xx = Math.max(0, x - rx); xx <= Math.min(width - 1, x + rx); xx++) if (occupied(yy * width + xx)) return true
  return false
}
