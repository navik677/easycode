export type CpuSample = { idle: number; total: number }

/** Aggregate "cpu" line of /proc/stat; idle includes iowait. */
export function parseProcStat(text: string): CpuSample {
  const line = text.split("\n").find((l) => l.startsWith("cpu "))
  if (!line) throw new Error("no cpu line")
  const v = line.trim().split(/\s+/).slice(1).map(Number)
  const total = v.reduce((a, b) => a + b, 0)
  return { idle: (v[3] ?? 0) + (v[4] ?? 0), total }
}

export function cpuPercent(prev: CpuSample, next: CpuSample): number {
  const total = next.total - prev.total
  if (total <= 0) return 0
  return Math.round(((total - (next.idle - prev.idle)) / total) * 100)
}

export function parseMeminfo(text: string): { total: number; available: number } {
  const kb = (key: string) => Number(text.match(new RegExp(`^${key}:\\s+(\\d+) kB`, "m"))?.[1] ?? 0) * 1024
  return { total: kb("MemTotal"), available: kb("MemAvailable") }
}

export function pushHistory(history: readonly number[], value: number, size: number): number[] {
  return [...history, value].slice(-size)
}

type Sensors = Record<string, Record<string, unknown>>

/** First `*_input` reading of the first chip whose name starts with `prefix` (from `sensors -j`). */
export function pickTemp(sensors: Sensors, prefix: string): number | undefined {
  for (const [chip, features] of Object.entries(sensors)) {
    if (!chip.startsWith(prefix)) continue
    for (const feature of Object.values(features)) {
      if (!feature || typeof feature !== "object") continue
      for (const [key, value] of Object.entries(feature as Record<string, unknown>))
        if (key.endsWith("_input") && typeof value === "number") return value
    }
  }
  return undefined
}
