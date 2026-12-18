const LEVELS = "▁▂▃▄▅▆▇█"

function dayStart(ms: number) {
  const d = new Date(ms)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
}

/** Session counts for the last `days` local calendar days, oldest first, today last. */
export function sessionsPerDay(sessions: ReadonlyArray<{ time: { created: number } }>, days: number, now: number): number[] {
  const out = new Array<number>(days).fill(0)
  const today = dayStart(now)
  for (const s of sessions) {
    const back = Math.round((today - dayStart(s.time.created)) / 86_400_000)
    if (back >= 0 && back < days) out[days - 1 - back]++
  }
  return out
}

export function sparkBar(values: readonly number[]): string {
  const max = Math.max(0, ...values)
  return values.map((v) => LEVELS[max === 0 ? 0 : Math.min(7, Math.floor((v / max) * 7))]).join("")
}

type ToolMessage = { type: string; content?: ReadonlyArray<{ type: string; name?: string }> }

export function topTools(messages: readonly ToolMessage[], limit: number): { name: string; count: number }[] {
  const counts = new Map<string, number>()
  for (const m of messages) {
    if (m.type !== "assistant") continue
    for (const part of m.content ?? []) if (part.type === "tool" && part.name) counts.set(part.name, (counts.get(part.name) ?? 0) + 1)
  }
  return [...counts]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, limit)
}

/** Vertical bar chart, `height` text rows tall, top row first; one column per value. */
export function histogramRows(values: readonly number[], height: number): string[] {
  const max = Math.max(0, ...values)
  const rows: string[] = []
  for (let r = height - 1; r >= 0; r--) {
    let line = ""
    for (const v of values) {
      const level = max === 0 ? 0 : (v / max) * height - r
      line += level >= 1 ? "█" : level > 0 ? LEVELS[Math.max(0, Math.min(7, Math.ceil(level * 8) - 1))] : " "
    }
    rows.push(line)
  }
  return rows
}

export function compact(n: number): string {
  if (n >= 1e6) return (n / 1e6).toFixed(1) + "M"
  if (n >= 1e3) return (n / 1e3).toFixed(1) + "k"
  return String(Math.round(n))
}
