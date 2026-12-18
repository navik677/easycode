import type { Plugin } from "@opencode/plugin/tui"
import { useTerminalDimensions } from "@opentui/solid"
import { createSignal, For, onCleanup, Show } from "solid-js"
import { gradient, PALETTE } from "./lib/color.ts"
import { BANNER, pickQuote } from "./lib/quotes.ts"

const FRAME_MS = 80
const QUOTE_MS = 9000

function Banner(props: { context: Plugin.Context }) {
  const dimensions = useTerminalDimensions()
  const [phase, setPhase] = createSignal(0)
  const [seed, setSeed] = createSignal(Math.floor(Math.random() * 1000))
  const [typed, setTyped] = createSignal(0)

  const frame = setInterval(() => {
    setPhase((p) => (p + 0.012) % 1)
    setTyped((n) => n + 1)
  }, FRAME_MS)
  const rotate = setInterval(() => {
    setSeed((s) => s + 1)
    setTyped(0)
  }, QUOTE_MS)
  onCleanup(() => {
    clearInterval(frame)
    clearInterval(rotate)
  })

  const width = Math.max(...BANNER.map((line) => [...line].length))
  const quote = () => pickQuote(seed())

  return (
    <Show when={props.context.ui.router.current().type === "home" && dimensions().width >= 80 && dimensions().height >= 30}>
      <box position="absolute" top={2} left={0} width="100%" alignItems="center" zIndex={10}>
        <For each={BANNER}>
          {(line, row) => {
            const chars = [...line]
            return (
              <text>
                <For each={chars}>
                  {(ch, col) => (
                    <span style={{ fg: gradient(PALETTE, width, phase() + row() * 0.04)[col()] }}>{ch}</span>
                  )}
                </For>
              </text>
            )
          }}
        </For>
        <box height={1} />
        <text fg={props.context.theme.text.muted}>
          {"› " + quote().slice(0, typed()) + (typed() < quote().length && typed() % 2 === 0 ? "▌" : " ")}
        </text>
      </box>
    </Show>
  )
}

export function mountBanner(context: Plugin.Context): void {
  context.ui.slot({ append: "app", render: () => <Banner context={context} /> })
}
