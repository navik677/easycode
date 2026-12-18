import type { Plugin } from "@opencode/plugin/tui"
import { useTerminalDimensions } from "@opentui/solid"
import { createMemo, createResource, createSignal, For, onCleanup, Show } from "solid-js"
import { gradient, PALETTE } from "./lib/color.ts"
import { BANNER } from "./lib/quotes.ts"
import { histogramRows, sessionsPerDay, sparkBar, topTools } from "./lib/stats.ts"

const DAYS = 14
const CHART_HEIGHT = 6
const COL_WIDTH = 3

type Route = ReturnType<Plugin.Context["ui"]["router"]["current"]>

function StatsPage(props: { context: Plugin.Context; sessionID?: string; onClose: () => void }) {
  const theme = props.context.theme
  const data = props.context.data
  const dimensions = useTerminalDimensions()
  const [phase, setPhase] = createSignal(0)
  const timer = setInterval(() => setPhase((p) => (p + 0.01) % 1), 80)
  onCleanup(() => clearInterval(timer))

  props.context.keymap.layer(() => ({
    commands: [{ bind: "escape", title: "back", run: props.onClose }],
  }))

  // All root sessions from the service (every project); the TUI's local list only holds what it has synced.
  const [remote] = createResource(() =>
    props.context.client.session.list({ limit: 1000, parentID: null, order: "desc" }).then((r) => r.data),
  )
  const roots = createMemo(() => (remote.state === "ready" ? remote() : data.session.list()).filter((s) => !s.parentID))
  const perDay = createMemo(() => sessionsPerDay(roots(), DAYS, Date.now()))
  const busiest = createMemo(() => Math.max(0, ...perDay()))
  const messages = createMemo(() => (props.sessionID ? data.session.message.list(props.sessionID) : []))
  const tokens = createMemo(() => {
    let input = 0
    let output = 0
    for (const m of messages()) {
      if (m.type !== "assistant" || !m.tokens) continue
      input += m.tokens.input + m.tokens.cache.read
      output += m.tokens.output + m.tokens.reasoning
    }
    return { input, output }
  })
  const tools = createMemo(() => topTools(messages(), 6))
  const toolMax = createMemo(() => Math.max(1, ...tools().map((t) => t.count)))

  const bannerWidth = Math.max(...BANNER.map((l) => [...l].length))
  const chartColors = createMemo(() => gradient(PALETTE, DAYS, phase()))
  const heading = (text: string) => <text fg={PALETTE[1]}><b>{text}</b></text>
  const muted = (text: string) => <span style={{ fg: theme.text.muted }}>{text}</span>

  return (
    <box width={dimensions().width} height={dimensions().height} backgroundColor={theme.background.base} alignItems="center" paddingTop={1}>
      <For each={BANNER}>
        {(line, row) => (
          <text>
            <For each={[...line]}>
              {(ch, col) => <span style={{ fg: gradient(PALETTE, bannerWidth, phase() + row() * 0.04)[col()] }}>{ch}</span>}
            </For>
          </text>
        )}
      </For>
      <box height={1} />
      <box width={Math.min(72, dimensions().width - 4)} gap={1}>
        <box>
          {heading(`sessions · last ${DAYS} days`)}
          <For each={histogramRows(perDay(), CHART_HEIGHT)}>
            {(line) => (
              <text>
                <For each={[...line]}>
                  {(ch, i) => <span style={{ fg: chartColors()[i()] }}>{ch.repeat(COL_WIDTH - 1) + " "}</span>}
                </For>
              </text>
            )}
          </For>
          <text>
            {muted(perDay().map((n) => String(n).padEnd(COL_WIDTH)).join(""))}
          </text>
          <text>
            {muted("total ")}
            <span style={{ fg: theme.text.base }}>{roots().length}</span>
            {muted("   today ")}
            <span style={{ fg: PALETTE[2] }}>{perDay()[DAYS - 1]}</span>
            {muted("   best day ")}
            <span style={{ fg: PALETTE[3] }}>{busiest()}</span>
            {muted("   trend ")}
            <span style={{ fg: PALETTE[0] }}>{sparkBar(perDay())}</span>
          </text>
        </box>
        <Show when={props.sessionID}>
          <box>
            {heading("this session")}
            <text>
              {muted("messages ")}
              <span style={{ fg: theme.text.base }}>{messages().length}</span>
              {muted("   tokens in ")}
              <span style={{ fg: PALETTE[2] }}>{tokens().input.toLocaleString()}</span>
              {muted("   out ")}
              <span style={{ fg: PALETTE[0] }}>{tokens().output.toLocaleString()}</span>
            </text>
            <Show when={tools().length} fallback={<text fg={theme.text.muted}>no tool calls yet</text>}>
              <For each={tools()}>
                {(tool, i) => (
                  <text>
                    {muted(tool.name.padEnd(14).slice(0, 14))}
                    <span style={{ fg: PALETTE[i() % PALETTE.length] }}>
                      {"━".repeat(Math.max(1, Math.round((tool.count / toolMax()) * 30)))}
                    </span>
                    {muted(` ${tool.count}`)}
                  </text>
                )}
              </For>
            </Show>
          </box>
        </Show>
        <text fg={theme.text.muted}>esc · back</text>
      </box>
    </box>
  )
}

export function mountStats(context: Plugin.Context): void {
  let previous: Route = { type: "home" }
  const sessionOf = (route: Route) => (route.type === "session" ? route.sessionID : undefined)

  context.ui.router.register({
    name: "stats",
    render: () => (
      <StatsPage context={context} sessionID={sessionOf(previous)} onClose={() => context.ui.router.navigate(previous)} />
    ),
  })
  context.ui.slot({
    append: "app",
    render() {
      context.keymap.layer(() => ({
        mode: "global",
        commands: [
          {
            id: "rice.stats",
            title: "Rice: stats",
            group: "Rice",
            palette: true,
            slash: { name: "rice" },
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
