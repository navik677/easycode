import type { Settings } from "./settings.tsx"
import type { Plugin } from "@opencode/plugin/tui"
import { createSignal, onCleanup, Show } from "solid-js"
import { pickQuote } from "./lib/quotes.ts"

const TYPE_MS = 80
const QUOTE_MS = 9000

/** Typed rotating quote in the home footer status row. */
function Quote(props: { context: Plugin.Context }) {
  const [seed, setSeed] = createSignal(Math.floor(Math.random() * 1000))
  const [typed, setTyped] = createSignal(0)
  const quote = () => pickQuote(seed())

  const type = setInterval(() => {
    if (typed() <= quote().length) setTyped((n) => n + 1)
  }, TYPE_MS)
  const rotate = setInterval(() => {
    setSeed((s) => s + 1)
    setTyped(0)
  }, QUOTE_MS)
  onCleanup(() => {
    clearInterval(type)
    clearInterval(rotate)
  })

  return (
    <text fg={props.context.theme.text.muted} flexShrink={1}>
      {"› " + quote().slice(0, typed()) + (typed() < quote().length ? "▌" : "")}
    </text>
  )
}

export function mountBanner(context: Plugin.Context, settings: Settings): void {
  context.ui.slot({
    append: "home.footer.status",
    render: () => (
      <Show when={settings.get("quotes")}>
        <Quote context={context} />
      </Show>
    ),
  })
}
