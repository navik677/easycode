import type { Plugin } from "@opencode/plugin/tui"
import { useTerminalDimensions } from "@opentui/solid"
import { createMemo, createSignal, For, Index, onCleanup, Show, type JSX } from "solid-js"
import { gradient, lerpHex, PALETTE } from "./lib/color.ts"
import { heatmap, streak, timeAgo } from "./lib/github.ts"
import { DAYS, HISTORY, useHardware, type DashData } from "./dashdata.ts"
import { bar } from "./lib/metrics.ts"
import { compact, histogramRows, sparkBar, topTools } from "./lib/stats.ts"

const CHART_HEIGHT = 5
const HEAT_WEEKS = 26
const TITLE = "━━━  opencode · dashboard  ━━━"
const HEAT = ["·", "■", "■", "■", "■"]
const HEAT_COLORS = ["#3a3a3a", lerpHex("#1a1a1a", PALETTE[3], 0.35), lerpHex("#1a1a1a", PALETTE[3], 0.6), lerpHex("#1a1a1a", PALETTE[3], 0.8), PALETTE[3]]

type Route = ReturnType<Plugin.Context["ui"]["router"]["current"]>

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

function Dashboard(props: { context: Plugin.Context; sessionID?: string; dash: DashData; onClose: () => void }) {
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

  const github = props.dash.github
  const oc = props.dash.opencode
  const perDay = () => oc.perDay ?? new Array(DAYS).fill(0)

  const messages = createMemo(() => (props.sessionID ? data.session.message.list(props.sessionID) : []))
  const tools = createMemo(() => topTools(messages(), 4))
  const toolMax = createMemo(() => Math.max(1, ...tools().map((t) => t.count)))

  const titleColors = createMemo(() => gradient(PALETTE, TITLE.length, phase()))
  const chartColors = createMemo(() => gradient(PALETTE, DAYS, phase()))
  const wide = () => dimensions().width >= 112
  const colWidth = () => (wide() ? Math.min(60, Math.floor((dimensions().width - 8) / 2)) : Math.min(72, dimensions().width - 4))

  const today = new Date().toISOString().slice(0, 10)
  const heat = createMemo(() => (github.calendar ? heatmap(github.calendar.days, HEAT_WEEKS) : []))
  const ghStreak = createMemo(() => (github.calendar ? streak(github.calendar.days, today) : 0))
  const gib = (b: number) => (b / 2 ** 30).toFixed(1)

  const githubPanel = () => (
    <Panel title="github" color={PALETTE[3]} width={colWidth()}>
      <Show
        when={github.calendar}
        fallback={<text fg={theme.text.muted}>{github.error ? `gh: ${github.error}` : "loading…"}</text>}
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
          {value(github.calendar!.total, PALETTE[3])}
          {muted("   streak ")}
          {value(`${ghStreak()}d`, PALETTE[4])}
          {muted("   @" + github.calendar!.login)}
        </text>
        <box height={1} />
        <For each={github.commits ?? []}>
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
        {value(oc.sessions ?? "…")}
        {muted("  today ")}
        {value(perDay()[DAYS - 1], PALETTE[2])}
        {muted("  trend ")}
        {value(sparkBar(perDay()), PALETTE[0])}
      </text>
      <Show when={oc.streak !== undefined}>
        <text>
          {muted("streak ")}
          {value(`${oc.streak}d`, PALETTE[4])}
          {muted("  active ")}
          {value(`${oc.activeDays}d`)}
          {muted("  prompts ")}
          {value(oc.prompts ?? 0)}
          {muted("  tokens ")}
          {value(compact(oc.tokens ?? 0), PALETTE[2])}
        </text>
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

export function mountStats(context: Plugin.Context, dash: DashData): void {
  let previous: Route = { type: "home" }
  const sessionOf = (route: Route) => (route.type === "session" ? route.sessionID : undefined)

  context.ui.router.register({
    name: "stats",
    render: () => {
      dash.refresh()
      return (
        <Dashboard context={context} sessionID={sessionOf(previous)} dash={dash} onClose={() => context.ui.router.navigate(previous)} />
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
