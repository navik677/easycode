export type ContributionDay = { date: string; count: number }
export type Calendar = { login: string; total: number; days: ContributionDay[] }

export const CALENDAR_QUERY =
  "{ viewer { login contributionsCollection { contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } } } } }"

export function parseCalendar(text: string): Calendar {
  const viewer = JSON.parse(text)?.data?.viewer
  const cal = viewer?.contributionsCollection?.contributionCalendar
  if (!cal) throw new Error("unexpected GitHub response")
  const days: ContributionDay[] = []
  for (const week of cal.weeks ?? [])
    for (const d of week.contributionDays ?? []) days.push({ date: d.date, count: d.contributionCount })
  return { login: viewer.login, total: cal.totalContributions, days }
}

/** Consecutive days with contributions ending at `today`, or at yesterday when today is still empty. */
export function streak(days: readonly ContributionDay[], today: string): number {
  const byDate = new Map(days.map((d) => [d.date, d.count]))
  const step = (date: string) => new Date(Date.parse(date + "T00:00:00Z") - 86_400_000).toISOString().slice(0, 10)
  let cursor = (byDate.get(today) ?? 0) > 0 ? today : step(today)
  let n = 0
  while ((byDate.get(cursor) ?? 0) > 0) {
    n++
    cursor = step(cursor)
  }
  return n
}

export function heatLevel(count: number, max: number): number {
  if (count <= 0 || max <= 0) return 0
  return Math.min(4, Math.ceil((count / max) * 4))
}

/** 7 weekday rows (Sun..Sat) × last `weeks` columns, ending with the week of the latest day. */
export function heatmap(days: readonly ContributionDay[], weeks: number): number[][] {
  const rows = Array.from({ length: 7 }, () => new Array<number>(weeks).fill(0))
  if (days.length === 0) return rows
  const time = (d: string) => Date.parse(d + "T00:00:00Z")
  const last = days.reduce((a, d) => Math.max(a, time(d.date)), 0)
  const lastSunday = last - new Date(last).getUTCDay() * 86_400_000
  const max = Math.max(...days.map((d) => d.count))
  for (const d of days) {
    const t = time(d.date)
    const col = weeks - 1 - Math.floor((lastSunday - (t - new Date(t).getUTCDay() * 86_400_000)) / (7 * 86_400_000))
    if (col >= 0 && col < weeks) rows[new Date(t).getUTCDay()][col] = heatLevel(d.count, max)
  }
  return rows
}

export type Commit = { repo: string; message: string; date: number }

/** `gh api search/commits?q=author:<login>&sort=author-date` */
export function parseCommits(text: string): Commit[] {
  const items = JSON.parse(text)?.items ?? []
  return items.map((it: any) => ({
    repo: String(it.repository?.full_name ?? "?"),
    message: String(it.commit?.message ?? "").split("\n")[0],
    date: Date.parse(it.commit?.author?.date ?? ""),
  }))
}

export function timeAgo(ms: number, now: number): string {
  const s = Math.max(0, (now - ms) / 1000)
  if (s < 60) return "now"
  if (s < 3600) return `${Math.floor(s / 60)}m`
  if (s < 86_400) return `${Math.floor(s / 3600)}h`
  return `${Math.floor(s / 86_400)}d`
}
