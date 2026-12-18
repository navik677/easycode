import type { Plugin } from "@opencode/plugin/tui"
import { execFile } from "node:child_process"
import { existsSync, readFileSync } from "node:fs"
import { createSignal, onCleanup } from "solid-js"
import { CALENDAR_QUERY, parseCalendar, parseCommits, type Calendar, type Commit } from "./lib/github.ts"
import { cpuPercent, parseMeminfo, parseProcStat, pickTemp, pushHistory, type CpuSample } from "./lib/hw.ts"
import { sessionsPerDay } from "./lib/stats.ts"

export const DAYS = 14
export const HISTORY = 30
const GH_TTL_MS = 15 * 60_000
const OC_TTL_MS = 60_000

export type Github = { calendar?: Calendar; commits?: Commit[]; error?: string; fetched: number }
export type OpencodeStats = {
  perDay?: number[]
  sessions?: number
  streak?: number
  activeDays?: number
  prompts?: number
  tokens?: number
  fetched: number
}

function gh(args: string[]): Promise<string> {
  return new Promise((resolve, reject) =>
    execFile("gh", args, { timeout: 15_000, maxBuffer: 4 << 20 }, (error, stdout, stderr) =>
      error ? reject(new Error((stderr || error.message).trim().split("\n")[0])) : resolve(stdout),
    ),
  )
}

/** Shared, cached data for the dashboard page and the sidebar. Fetches lazily on `refresh()`. */
export function createDashData(context: Plugin.Context) {
  const [github, setGithub] = context.storage.memory<Github>("github", { initial: { fetched: 0 } })
  const [opencode, setOpencode] = context.storage.memory<OpencodeStats>("opencode-stats", { initial: { fetched: 0 } })

  const refreshGithub = () => {
    if (Date.now() - github.fetched < GH_TTL_MS && !github.error) return
    setGithub((d) => void (d.fetched = Date.now()))
    void (async () => {
      try {
        const calendar = parseCalendar(await gh(["api", "graphql", "-f", `query=${CALENDAR_QUERY}`]))
        const commits = parseCommits(
          await gh(["api", `search/commits?q=author:${calendar.login}&sort=author-date&order=desc&per_page=6`]),
        )
        setGithub((d) => {
          d.calendar = calendar
          d.commits = commits
          d.error = undefined
        })
      } catch (error) {
        setGithub((d) => void (d.error = error instanceof Error ? error.message : String(error)))
      }
    })()
  }

  const refreshOpencode = () => {
    if (Date.now() - opencode.fetched < OC_TTL_MS) return
    setOpencode((d) => void (d.fetched = Date.now()))
    const now = new Date()
    void context.client.session
      .list({ limit: 1000, parentID: null, order: "desc" })
      .then((r) => {
        const roots = r.data.filter((s) => !s.parentID)
        setOpencode((d) => {
          d.perDay = sessionsPerDay(roots, DAYS, Date.now())
          d.sessions = roots.length
        })
      })
      .catch(() => {})
    void context.client.experimental.session
      .stats({
        from: new Date(now.getFullYear(), 0, 1).getTime(),
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
        tools: "none",
      })
      .then((r) => {
        const s = ((r as any)?.data ?? r) as { streak: number; activeDays: number; prompts: number; tokens: { input: number; output: number } }
        setOpencode((d) => {
          d.streak = s.streak
          d.activeDays = s.activeDays
          d.prompts = s.prompts
          d.tokens = s.tokens.input + s.tokens.output
        })
      })
      .catch(() => {})
  }

  return {
    github,
    opencode,
    refresh() {
      refreshGithub()
      refreshOpencode()
    },
  }
}

export type DashData = ReturnType<typeof createDashData>

function read(file: string): string | undefined {
  try {
    return existsSync(file) ? readFileSync(file, "utf8").trim() : undefined
  } catch {
    return undefined
  }
}

export type Hw = {
  cpu: number[]
  mem?: { used: number; total: number }
  cpuTemp?: number
  nvmeTemp?: number
  gpu?: { cur: number; max: number }
  battery?: { percent: number; status: string }
  load?: string
}

/** Live hardware samples; call inside a component — sampling stops when it unmounts. */
export function useHardware() {
  const [hw, setHw] = createSignal<Hw>({ cpu: [] })
  let prev: CpuSample | undefined
  const sample = () => {
    let next: CpuSample | undefined
    try {
      next = parseProcStat(readFileSync("/proc/stat", "utf8"))
    } catch {
      next = undefined
    }
    const meminfo = read("/proc/meminfo")
    const mem = meminfo ? parseMeminfo(meminfo) : undefined
    const cur = Number(read("/sys/class/drm/card1/gt_cur_freq_mhz"))
    const max = Number(read("/sys/class/drm/card1/gt_max_freq_mhz"))
    const capacity = Number(read("/sys/class/power_supply/BAT1/capacity"))
    const before = prev
    setHw((h) => ({
      ...h,
      cpu: before && next ? pushHistory(h.cpu, cpuPercent(before, next), HISTORY) : h.cpu,
      mem: mem && mem.total ? { used: mem.total - mem.available, total: mem.total } : undefined,
      gpu: cur && max ? { cur, max } : undefined,
      battery:
        Number.isFinite(capacity) && capacity > 0
          ? { percent: capacity, status: read("/sys/class/power_supply/BAT1/status") ?? "" }
          : undefined,
      load: read("/proc/loadavg")?.split(" ").slice(0, 3).join(" "),
    }))
    prev = next
  }
  let alive = true
  const temps = () =>
    execFile("sensors", ["-j"], { timeout: 3000 }, (error, stdout) => {
      if (error || !alive) return
      try {
        const json = JSON.parse(stdout)
        setHw((h) => ({ ...h, cpuTemp: pickTemp(json, "coretemp") ?? pickTemp(json, "k10temp"), nvmeTemp: pickTemp(json, "nvme") }))
      } catch {}
    })
  sample()
  temps()
  const fast = setInterval(sample, 1000)
  const slow = setInterval(temps, 3000)
  onCleanup(() => {
    alive = false
    clearInterval(fast)
    clearInterval(slow)
  })
  return hw
}
