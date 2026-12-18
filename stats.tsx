import type { Plugin } from "@opencode/plugin/tui"
import { useTerminalDimensions } from "@opentui/solid"
import { execFile } from "node:child_process"
import { existsSync, readFileSync } from "node:fs"
import { createMemo, createResource, createSignal, For, Index, onCleanup, Show, type JSX } from "solid-js"
import { gradient, lerpHex, PALETTE } from "./lib/color.ts"
import { CALENDAR_QUERY, heatmap, parseCalendar, parseCommits, streak, timeAgo, type Calendar, type Commit } from "./lib/github.ts"
import { cpuPercent, parseMeminfo, parseProcStat, pickTemp, pushHistory, type CpuSample } from "./lib/hw.ts"
import { bar } from "./lib/metrics.ts"
import { histogramRows, sessionsPerDay, sparkBar, topTools } from "./lib/stats.ts"

const DAYS = 14
const CHART_HEIGHT = 5
const HEAT_WEEKS = 26
const HISTORY = 30
const GH_TTL_MS = 15 * 60_000
const TITLE = "━━━  opencode · dashboard  ━━━"
const HEAT = ["·", "■", "■", "■", "■"]
const HEAT_COLORS = ["#3a3a3a", lerpHex("#1a1a1a", PALETTE[3], 0.35), lerpHex("#1a1a1a", PALETTE[3], 0.6), lerpHex("#1a1a1a", PALETTE[3], 0.8), PALETTE[3]]

type Route = ReturnType<Plugin.Context["ui"]["router"]["current"]>
type Github = { calendar?: Calendar; commits?: Commit[]; error?: string; fetched: number }

function gh(args: string[]): Promise<string> {
  return new Promise((resolve, reject) =>
    execFile("gh", args, { timeout: 15_000, maxBuffer: 4 << 20 }, (error, stdout, stderr) =>
      error ? reject(new Error((stderr || error.message).trim().split("\n")[0])) : resolve(stdout),
    ),
  )
}

async function fetchGithub(): Promise<Omit<Github, "fetched">> {
  try {
    const calendar = parseCalendar(await gh(["api", "graphql", "-f", `query=${CALENDAR_QUERY}`]))
    const commits = parseCommits(
      await gh(["api", `search/commits?q=author:${calendar.login}&sort=author-date&order=desc&per_page=6`]),
    )
    return { calendar, commits }
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) }
  }
}

function read(file: string): string | undefined {
  try {
    return existsSync(file) ? readFileSync(file, "utf8").trim() : undefined
  } catch {
    return undefined
  }
}

type Hw = {
  cpu: number[]
  mem?: { used: number; total: number }
  cpuTemp?: number
  nvmeTemp?: number
  gpu?: { cur: number; max: number }
  battery?: { percent: number; status: string }
  load?: string
}

/** Live hardware samples; runs only while the dashboard is mounted. */
function useHardware() {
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

function Panel(props: { title: string; color: string; width: number; children: JSX.Element }) {
  return (
    <box width={props.width} flexShrink={0} paddingBottom={1}>
      <text fg={props.color}>
        <b>{props.title}</b>
      </text>
      {props.children}
    </box>
  )
}

function Dashboard(props: { context: Plugin.Context; sessionID?: string; github: Github; onClose: () => void }) {
  const theme = props.context.theme
  const data = props.context.data
  const dimensions = useTerminalDimensions()
  const [phase, setPhase] = createSignal(0)
  const timer = setInterval(() => setPhase((p) => (p + 0.01) % 1), 100)
  onCleanup(() => clearInterval(timer))
  props.context.keymap.layer(() => ({ commands: [{ bind: "escape", title: "back", run: props.onClose }] }))

  const hw = useHardware()
  const muted = (text: string) => <span style={{ fg: theme.text.muted }}>{text}</span>
  const value = (text: string | number, fg?: string) => <span style={{ fg: fg ?? theme.text.base }}>{String(text)}</span>

  // opencode: all root sessions from the service plus the year summary (streak, active days).
  const [sessions] = createResource(() =>
    props.context.client.session.list({ limit: 1000, parentID: null, order: "desc" }).then((r) => r.data),
  )
  const [year] = createResource(() => {
    const now = new Date()
    return props.context.client.experimental.session.stats({
      from: new Date(now.getFullYear(), 0, 1).getTime(),
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
      tools: "none",
    })
  })
  const roots = createMemo(() => (sessions.state === "ready" ? sessions() : data.session.list()).filter((s) => !s.parentID))
  const perDay = createMemo(() => sessionsPerDay(roots(), DAYS, Date.now()))
  const summary = createMemo(() => {
    if (year.state !== "ready") return undefined
    const r = year() as any
    return (r?.data ?? r) as { streak: number; activeDays: number; prompts: number; tokens: { input: number; output: number } }
  })

  const messages = createMemo(() => (props.sessionID ? data.session.message.list(props.sessionID) : []))
  const tools = createMemo(() => topTools(messages(), 4))
  const toolMax = createMemo(() => Math.max(1, ...tools().map((t) => t.count)))

  const titleColors = createMemo(() => gradient(PALETTE, TITLE.length, phase()))
  const chartColors = createMemo(() => gradient(PALETTE, DAYS, phase()))
  const wide = () => dimensions().width >= 112
  const colWidth = () => (wide() ? Math.min(60, Math.floor((dimensions().width - 8) / 2)) : Math.min(72, dimensions().width - 4))

  const today = new Date().toISOString().slice(0, 10)
  const heat = createMemo(() => (props.github.calendar ? heatmap(props.github.calendar.days, HEAT_WEEKS) : []))
  const ghStreak = createMemo(() => (props.github.calendar ? streak(props.github.calendar.days, today) : 0))
  const gib = (b: number) => (b / 2 ** 30).toFixed(1)

  const githubPanel = () => (
    <Panel title="github" color={PALETTE[3]} width={colWidth()}>
      <Show
        when={props.github.calendar}
        fallback={<text fg={theme.text.muted}>{props.github.error ? `gh: ${props.github.error}` : "loading…"}</text>}
      >
        <Index each={heat()}>
          {(row) => (
            <text wrapMode="none">
              <Index each={row()}>{(level) => <span style={{ fg: HEAT_COLORS[level()] }}>{HEAT[level()] + " "}</span>}</Index>
            </text>
          )}
        </Index>
        <text>
          {muted("year ")}
          {value(props.github.calendar!.total, PALETTE[3])}
          {muted("   streak ")}
          {value(`${ghStreak()}d`, PALETTE[4])}
          {muted("   @" + props.github.calendar!.login)}
        </text>
        <box height={1} />
        <For each={props.github.commits ?? []}>
          {(c) => (
            <text wrapMode="none">
              {muted(timeAgo(c.date, Date.now()).padStart(4) + " ")}
              {value((c.repo.split("/")[1] ?? c.repo).slice(0, 12).padEnd(13), PALETTE[2])}
              {value(c.message.slice(0, Math.max(10, colWidth() - 20)))}
            </text>
          )}
        </For>
      </Show>
    </Panel>
  )

  const opencodePanel = () => (
    <Panel title="opencode" color={PALETTE[0]} width={colWidth()}>
      <Index each={histogramRows(perDay(), CHART_HEIGHT)}>
        {(line) => (
          <text wrapMode="none">
            <Index each={[...line()]}>{(ch, i) => <span style={{ fg: chartColors()[i] }}>{ch() + ch() + " "}</span>}</Index>
          </text>
        )}
      </Index>
      <text>{muted(perDay().map((n) => String(n).padEnd(3)).join(""))}</text>
      <text>
        {muted("sessions ")}
        {value(roots().length)}
        {muted("  today ")}
        {value(perDay()[DAYS - 1], PALETTE[2])}
        {muted("  trend ")}
        {value(sparkBar(perDay()), PALETTE[0])}
      </text>
      <Show when={summary()}>
        {(s) => (
          <text>
            {muted("streak ")}
            {value(`${s().streak}d`, PALETTE[4])}
            {muted("  active ")}
            {value(`${s().activeDays}d`)}
            {muted("  prompts ")}
            {value(s().prompts)}
            {muted("  tokens ")}
            {value(((s().tokens.input + s().tokens.output) / 1e6).toFixed(1) + "M", PALETTE[2])}
          </text>
        )}
      </Show>
      <For each={tools()}>
        {(tool, i) => (
          <text>
            {muted(tool.name.padEnd(10).slice(0, 10))}
            <span style={{ fg: PALETTE[i() % PALETTE.length] }}>{"━".repeat(Math.max(1, Math.round((tool.count / toolMax()) * 20)))}</span>
            {muted(` ${tool.count}`)}
          </text>
        )}
      </For>
    </Panel>
  )

  const hwPanel = () => (
    <Panel title="hardware" color={PALETTE[2]} width={colWidth()}>
      <text wrapMode="none">
        {muted("cpu  ")}
        {value(sparkBar([100, ...hw().cpu]).slice(1).padEnd(HISTORY, " "), PALETTE[2])}
        {value(` ${String(hw().cpu.at(-1) ?? 0).padStart(3)}%`)}
        {hw().cpuTemp !== undefined ? muted(`  ${Math.round(hw().cpuTemp!)}°C`) : ""}
      </text>
      <Show when={hw().mem}>
        {(m) => (
          <text wrapMode="none">
            {muted("ram  ")}
            {value(bar(m().used / m().total, HISTORY), PALETTE[1])}
            {value(` ${gib(m().used)}/${gib(m().total)}G`)}
          </text>
        )}
      </Show>
      <Show when={hw().gpu}>
        {(g) => (
          <text wrapMode="none">
            {muted("gpu  ")}
            {value(bar(g().cur / g().max, HISTORY), PALETTE[0])}
            {value(` ${g().cur} MHz`)}
          </text>
        )}
      </Show>
      <Show when={hw().battery}>
        {(b) => (
          <text wrapMode="none">
            {muted("bat  ")}
            {value(bar(b().percent / 100, HISTORY), b().percent < 20 ? "#ff3b5c" : PALETTE[3])}
            {value(` ${b().percent}% `)}
            {muted(b().status.toLowerCase())}
          </text>
        )}
      </Show>
      <text wrapMode="none">
        {muted("load ")}
        {value(hw().load ?? "—")}
        {hw().nvmeTemp !== undefined ? muted(`   nvme ${Math.round(hw().nvmeTemp!)}°C`) : ""}
      </text>
    </Panel>
  )

  return (
    <box width={dimensions().width} height={dimensions().height} backgroundColor={theme.background.base}>
      <scrollbox flexGrow={1} contentOptions={{ alignItems: "center", paddingTop: 1 }}>
        <text>
          <b>
            <Index each={[...TITLE]}>{(ch, i) => <span style={{ fg: titleColors()[i] }}>{ch()}</span>}</Index>
          </b>
        </text>
        <box height={1} />
        <Show
          when={wide()}
          fallback={
            <box>
              {githubPanel()}
              {opencodePanel()}
              {hwPanel()}
            </box>
          }
        >
          <box flexDirection="row" gap={4}>
            <box>{githubPanel()}</box>
            <box>
              {opencodePanel()}
              {hwPanel()}
            </box>
          </box>
        </Show>
        <text fg={theme.text.muted}>esc · back</text>
      </scrollbox>
    </box>
  )
}

export function mountStats(context: Plugin.Context): void {
  let previous: Route = { type: "home" }
  const sessionOf = (route: Route) => (route.type === "session" ? route.sessionID : undefined)
  const [github, setGithub] = context.storage.memory<Github>("github", { initial: { fetched: 0 } })
  const refresh = () => {
    if (Date.now() - github.fetched < GH_TTL_MS && !github.error) return
    setGithub((d) => void (d.fetched = Date.now()))
    void fetchGithub().then((result) =>
      setGithub((d) => {
        d.calendar = result.calendar ?? d.calendar
        d.commits = result.commits ?? d.commits
        d.error = result.error
      }),
    )
  }

  context.ui.router.register({
    name: "stats",
    render: () => {
      refresh()
      return (
        <Dashboard
          context={context}
          sessionID={sessionOf(previous)}
          github={github}
          onClose={() => context.ui.router.navigate(previous)}
        />
      )
    },
  })
  context.ui.slot({
    append: "app",
    render() {
      context.keymap.layer(() => ({
        mode: "global",
        commands: [
          {
            id: "rice.stats",
            title: "Rice: dashboard (github, sessions, streak, hardware)",
            group: "Rice",
            palette: true,
            slash: { name: "rice", aliases: ["dash"] },
            run() {
              const current = context.ui.router.current()
              if (current.type === "plugin" && current.name === "stats") return
              previous = { ...current }
              context.ui.dialog.clear()
              context.ui.router.navigate({ type: "plugin", name: "stats" })
            },
          },
        ],
      }))
      return null
    },
  })
}
