import type { Plugin } from "@opencode/plugin/tui"
import { createMemo, Show } from "solid-js"
import { gradient, PALETTE } from "./lib/color.ts"
import { bar, contextFill, pingLabel, tokensPerSecond } from "./lib/metrics.ts"
import { ANIM_MODES, SidebarAnim, type AnimMode } from "./anim.tsx"
import { SideWidgets } from "./sidewidgets.tsx"
import type { DashData } from "./dashdata.ts"

const DEFAULT_BASE_URL = "https://win.tail140dc5.ts.net:8443/v1"
const PING_MS = 10_000
const PING_TIMEOUT_MS = 3_000
const BAR_WIDTH = 14

type Ping = { ms?: number; checked: number }

function Dash(props: { context: Plugin.Context; sessionID: string; ping: Ping }) {
  const theme = props.context.theme
  const data = props.context.data

  const last = createMemo(() => {
    const list = data.session.message.list(props.sessionID)
    for (let i = list.length - 1; i >= 0; i--) {
      const m = list[i]
      if (m.type === "assistant" && m.tokens) return m
    }
    return undefined
  })

  const usage = createMemo(() => {
    const m = last()
    if (!m?.tokens) return undefined
    const t = m.tokens
    const tokens = t.input + t.output + t.reasoning + t.cache.read + t.cache.write
    const location = data.session.get(props.sessionID)?.location
    const model = data.location.model
      .list(location)
      ?.find((x) => x.providerID === m.model.providerID && x.id === m.model.id)
    return { tokens, fill: contextFill(tokens, model?.limit.context) }
  })

  const speed = createMemo(() => {
    const m = last()
    return m ? tokensPerSecond(m) : undefined
  })

  const colors = gradient(PALETTE, BAR_WIDTH, 0)
  const label = (s: string) => <span style={{ fg: theme.text.muted }}>{s.padEnd(6)}</span>

  return (
    <box paddingBottom={1}>
      <Show
        when={usage()}
        fallback={
          <text>
            {label("ctx")}
            <span style={{ fg: theme.text.muted }}>—</span>
          </text>
        }
      >
        {(u) => (
          <text>
            {label("ctx")}
            <Show when={u().fill !== undefined} fallback={<span style={{ fg: theme.text.base }}>{u().tokens.toLocaleString()} tok</span>}>
              {[...bar(u().fill ?? 0, BAR_WIDTH)].map((ch, i) => (
                <span style={{ fg: ch === "━" ? colors[i] : theme.text.muted }}>{ch}</span>
              ))}
              <span style={{ fg: theme.text.base }}> {Math.round((u().fill ?? 0) * 100)}%</span>
            </Show>
          </text>
        )}
      </Show>
      <text>
        {label("speed")}
        <span style={{ fg: speed() === undefined ? theme.text.muted : PALETTE[2] }}>
          {speed() === undefined ? "—" : `${speed()!.toFixed(1)} tok/s`}
        </span>
      </text>
      <text>
        {label("pc")}
        <span style={{ fg: props.ping.ms === undefined ? theme.text.feedback.error.base : PALETTE[3] }}>
          {props.ping.ms === undefined ? "○ " : "● "}
          {props.ping.checked === 0 ? "…" : pingLabel(props.ping.ms)}
        </span>
      </text>
    </box>
  )
}

export function mountSidebar(context: Plugin.Context, dash: DashData): () => void {
  const baseURL = String(context.options.strataURL ?? DEFAULT_BASE_URL).replace(/\/$/, "")
  const [ping, setPing] = context.storage.memory<Ping>("ping", { initial: { checked: 0 } })

  const check = async () => {
    const started = performance.now()
    let ms: number | undefined
    try {
      // Any HTTP answer (even 401) means the PC is up.
      await fetch(baseURL + "/models", { signal: AbortSignal.timeout(PING_TIMEOUT_MS) })
      ms = performance.now() - started
    } catch {
      ms = undefined
    }
    setPing((draft) => {
      draft.ms = ms
      draft.checked = Date.now()
    })
  }
  void check()
  const timer = setInterval(() => void check(), PING_MS)

  const [anim, setAnim] = context.storage.store<{ mode: AnimMode }>("anim", { initial: { mode: context.options.gif ? "gif" : "pipes" } })
  // Commands must be registered from a mounted component; the app slot is always mounted.
  context.ui.slot({
    append: "app",
    render() {
      context.keymap.layer(() => ({
        mode: "global",
        commands: [
          {
            id: "rice.anim",
            title: "Rice: cycle sidebar animation (pipes / gif / off)",
            group: "Rice",
            palette: true,
            slash: { name: "anim" },
            run: () => {
              const next = ANIM_MODES[(ANIM_MODES.indexOf(anim.mode) + 1) % ANIM_MODES.length]
              void setAnim((draft) => void (draft.mode = next))
              context.ui.toast.show({ message: `sidebar animation: ${next}`, variant: "info", duration: 1500 })
            },
          },
        ],
      }))
      return null
    },
  })

  context.ui.slot({
    prepend: "sidebar.content",
    render: (input) => (
      <box>
        <SidebarAnim context={context} mode={anim.mode} options={context.options} />
        <Dash context={context} sessionID={input.sessionID} ping={ping} />
        <Show when={context.options.sidebarWidgets !== false}>
          <SideWidgets context={context} dash={dash} />
        </Show>
      </box>
    ),
  })
  return () => clearInterval(timer)
}
