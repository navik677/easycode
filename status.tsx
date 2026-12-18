import type { Settings } from "./settings.tsx"
import type { Plugin } from "@opencode/plugin/tui"
import { createSignal, onCleanup, Show } from "solid-js"
import { PALETTE } from "./lib/color.ts"
import { moodFrame, reduceMood, type Mood } from "./lib/mood.ts"

const TICK_MS = 150

const MOOD_COLOR: Record<Mood, string> = {
  idle: PALETTE[1],
  thinking: PALETTE[2],
  writing: PALETTE[0],
  tool: PALETTE[4],
  error: "#ff3b5c",
}

function clock() {
  const d = new Date()
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`
}

function Status(props: { context: Plugin.Context; sessionID?: string; moods: Record<string, Mood> }) {
  const [tick, setTick] = createSignal(0)
  const timer = setInterval(() => setTick((t) => t + 1), TICK_MS)
  onCleanup(() => clearInterval(timer))

  const mood = (): Mood => {
    if (!props.sessionID) return "idle"
    return props.moods[props.context.data.session.root(props.sessionID)] ?? "idle"
  }

  return (
    <box flexDirection="row" gap={2} flexShrink={0}>
      <Show when={props.sessionID}>
        <text fg={MOOD_COLOR[mood()]}>{moodFrame(mood(), Math.floor(tick() / (mood() === "idle" ? 8 : 1)))}</text>
      </Show>
      <text fg={props.context.theme.text.muted}>{(tick(), clock())}</text>
    </box>
  )
}

export function mountStatus(context: Plugin.Context, settings: Settings): () => void {
  const [moods, setMoods] = context.storage.memory<Record<string, Mood>>("moods", { initial: {} })
  const stop = context.data.listen(({ details }) => {
    const sessionID = (details as { data?: { sessionID?: string } }).data?.sessionID
    if (!sessionID || !details.type.startsWith("session.")) return
    const root = context.data.session.root(sessionID)
    const next = reduceMood(moods[root] ?? "idle", details.type)
    if (next !== moods[root]) setMoods((draft) => void (draft[root] = next))
  })
  context.ui.slot({
    append: "prompt.footer.status",
    render: (input) => (
      <Show when={settings.get("status")}>
        <Status context={context} sessionID={input.sessionID} moods={moods} />
      </Show>
    ),
  })
  return stop
}
