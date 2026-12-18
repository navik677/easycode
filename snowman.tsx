import type { Settings } from "./settings.tsx"
import type { Plugin } from "@opencode/plugin/tui"
import { createSignal, Index, onCleanup, Show } from "solid-js"
import { createSnow, stepSnow, type Flake } from "./lib/snow.ts"
import { SNOWMAN_HEIGHT, SNOWMAN_ROWS, snowmanLines } from "./lib/snowman.ts"
import { PALETTE } from "./lib/color.ts"

const FPS = 4
const FLAKES = 5
const NOSE = "#ff8c1a"

type Run = { text: string; fg: unknown }

/** Waving, blinking snowman with a little snowfall, pinned at the bottom of the sidebar. */
function Snowman(props: { context: Plugin.Context }) {
  const theme = props.context.theme
  const [width, setWidth] = createSignal(0)
  const [tick, setTick] = createSignal(0)
  let flakes: Flake[] = []
  let flakesWidth = 0
  const timer = setInterval(() => {
    const w = width()
    if (!w) return
    if (w !== flakesWidth) {
      flakesWidth = w
      flakes = createSnow(FLAKES, w, SNOWMAN_HEIGHT, Math.random)
    } else flakes = stepSnow(flakes, w, SNOWMAN_HEIGHT - 1, Math.random)
    setTick((t) => t + 1)
  }, 1000 / FPS)
  onCleanup(() => clearInterval(timer))

  const colorOf = (row: number, ch: string): unknown => {
    if (ch === "·" || ch === "*" || ch === ".") return theme.text.muted
    if (row === SNOWMAN_ROWS.ground) return theme.text.muted
    if ((SNOWMAN_ROWS.hat as readonly number[]).includes(row)) return PALETTE[1]
    if (ch === ">") return NOSE
    return theme.text.base
  }
  const runs = (row: number, line: string): Run[] => {
    const out: Run[] = []
    for (const ch of line) {
      const fg = colorOf(row, ch)
      const last = out.at(-1)
      if (last && last.fg === fg) last.text += ch
      else out.push({ text: ch, fg })
    }
    return out
  }
  const lines = () => {
    tick()
    return width() ? snowmanLines(tick(), width(), flakes).map((line, row) => runs(row, line)) : []
  }

  return (
    <box
      width="100%"
      onSizeChange={function (this: { width: number }) {
        setWidth(this.width)
      }}
    >
      <Index each={lines()}>
        {(row) => (
          <text wrapMode="none">
            <Index each={row()}>{(run) => <span style={{ fg: run().fg as any }}>{run().text}</span>}</Index>
          </text>
        )}
      </Index>
    </box>
  )
}

export function mountSnowman(context: Plugin.Context, settings: Settings): void {
  context.ui.slot({
    prepend: "sidebar.footer",
    render: () => (
      <Show when={settings.get("snowman")}>
        <Snowman context={context} />
      </Show>
    ),
  })
}
