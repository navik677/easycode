import type { Plugin } from "@opencode/plugin/tui"
import { createMemo, createSignal, For, Index, Show } from "solid-js"
import { lerpHex, PALETTE } from "./lib/color.ts"
import { heatmap, streak, timeAgo } from "./lib/github.ts"
import { bar } from "./lib/metrics.ts"
import { compact, sparkBar } from "./lib/stats.ts"
import { useHardware, type DashData } from "./dashdata.ts"

const HEAT_COLORS = ["#3a3a3a", lerpHex("#1a1a1a", PALETTE[3], 0.35), lerpHex("#1a1a1a", PALETTE[3], 0.6), lerpHex("#1a1a1a", PALETTE[3], 0.8), PALETTE[3]]
const LABEL = 5

/** Compact dashboard for the sidebar: GitHub, opencode activity, hardware. */
export function SideWidgets(props: { context: Plugin.Context; dash: DashData }) {
  const theme = props.context.theme
  const github = props.dash.github
  const oc = props.dash.opencode
  const hw = useHardware()
  props.dash.refresh()

  const [width, setWidth] = createSignal(36)
  const inner = () => Math.max(12, width())
  const muted = (text: string) => <span style={{ fg: theme.text.muted }}>{text}</span>
  const value = (text: string | number, fg?: string) => <span style={{ fg: fg ?? theme.text.base }}>{String(text)}</span>
  const title = (text: string, fg: string) => (
    <text fg={fg}>
      <b>{text}</b>
    </text>
  )
  const barWidth = () => Math.max(4, inner() - LABEL - 12)
  const gib = (b: number) => (b / 2 ** 30).toFixed(1)

  const heat = createMemo(() => (github.calendar ? heatmap(github.calendar.days, inner() - 1) : []))
  const ghStreak = createMemo(() => (github.calendar ? streak(github.calendar.days, new Date().toISOString().slice(0, 10)) : 0))

  return (
    <box
      width="100%"
      paddingBottom={1}
      onSizeChange={function (this: { width: number }) {
        setWidth(this.width)
      }}
    >
      {title("github", PALETTE[3])}
      <Show when={github.calendar} fallback={<text fg={theme.text.muted}>{github.error ? `gh: ${github.error}` : "loading…"}</text>}>
        <Index each={heat()}>
          {(row) => (
            <text wrapMode="none">
              <Index each={row()}>{(level) => <span style={{ fg: HEAT_COLORS[level()] }}>{level() ? "■" : "·"}</span>}</Index>
            </text>
          )}
        </Index>
        <text wrapMode="none">
          {muted("year ")}
          {value(github.calendar!.total, PALETTE[3])}
          {muted("  streak ")}
          {value(`${ghStreak()}d`, PALETTE[4])}
        </text>
        <For each={(github.commits ?? []).slice(0, 2)}>
          {(c) => (
            <text wrapMode="none">
              {muted(timeAgo(c.date, Date.now()).padStart(3) + " ")}
              {value((c.repo.split("/")[1] ?? c.repo).slice(0, 8) + " ", PALETTE[2])}
              {value(c.message.slice(0, Math.max(6, inner() - 4 - Math.min(9, (c.repo.split("/")[1] ?? c.repo).length + 1))))}
            </text>
          )}
        </For>
      </Show>
      <box height={1} />
      {title("opencode", PALETTE[0])}
      <text wrapMode="none">
        {value(sparkBar(oc.perDay ?? []), PALETTE[0])}
        {muted("  today ")}
        {value(oc.perDay?.at(-1) ?? "…", PALETTE[2])}
      </text>
      <text wrapMode="none">
        {muted("streak ")}
        {value(oc.streak !== undefined ? `${oc.streak}d` : "…", PALETTE[4])}
        {muted("  sessions ")}
        {value(oc.sessions ?? "…")}
      </text>
      <text wrapMode="none">
        {muted("prompts ")}
        {value(oc.prompts ?? "…")}
        {muted("  tokens ")}
        {value(oc.tokens !== undefined ? compact(oc.tokens) : "…", PALETTE[2])}
      </text>
      <box height={1} />
      {title("hardware", PALETTE[2])}
      <text wrapMode="none">
        {muted("cpu".padEnd(LABEL))}
        {value(sparkBar([100, ...hw().cpu.slice(-barWidth())]).slice(1).padEnd(barWidth(), " "), PALETTE[2])}
        {value(` ${String(hw().cpu.at(-1) ?? 0).padStart(3)}%`)}
        {hw().cpuTemp !== undefined ? muted(` ${Math.round(hw().cpuTemp!)}°`) : ""}
      </text>
      <Show when={hw().mem}>
        {(m) => (
          <text wrapMode="none">
            {muted("ram".padEnd(LABEL))}
            {value(bar(m().used / m().total, barWidth()), PALETTE[1])}
            {value(` ${gib(m().used)}/${gib(m().total)}G`)}
          </text>
        )}
      </Show>
      <Show when={hw().gpu}>
        {(g) => (
          <text wrapMode="none">
            {muted("gpu".padEnd(LABEL))}
            {value(bar(g().cur / g().max, barWidth()), PALETTE[0])}
            {value(` ${g().cur}MHz`)}
          </text>
        )}
      </Show>
      <Show when={hw().battery}>
        {(b) => (
          <text wrapMode="none">
            {muted("bat".padEnd(LABEL))}
            {value(bar(b().percent / 100, barWidth()), b().percent < 20 ? "#ff3b5c" : PALETTE[3])}
            {value(` ${b().percent}% `)}
            {muted(b().status === "Charging" ? "↑" : b().status === "Discharging" ? "↓" : "")}
          </text>
        )}
      </Show>
    </box>
  )
}
