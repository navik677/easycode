import type { Plugin } from "@opencode/plugin/tui"
import { createMemo, createSignal, For, Index, onCleanup, Show } from "solid-js"
import { lerpHex, PALETTE } from "./lib/color.ts"
import { heatmap, streak, timeAgo } from "./lib/github.ts"
import { bar } from "./lib/metrics.ts"
import { compact, sparkBar } from "./lib/stats.ts"
import { budgetFill, formatReset, topBudgets, usd, type UsageMeter } from "./lib/usage.ts"
import type { DashData } from "./dashdata.ts"

const HEAT_COLORS = ["#3a3a3a", lerpHex("#1a1a1a", PALETTE[3], 0.35), lerpHex("#1a1a1a", PALETTE[3], 0.6), lerpHex("#1a1a1a", PALETTE[3], 0.8), PALETTE[3]]
const LABEL = 5

/** Compact dashboard for the sidebar: GitHub, opencode activity, usage limits and API spend. */
export function SideWidgets(props: { context: Plugin.Context; dash: DashData }) {
  const theme = props.context.theme
  const github = props.dash.github
  const oc = props.dash.opencode
  const limits = props.dash.limits
  props.dash.refresh()
  const [now, setNow] = createSignal(Date.now())
  const timer = setInterval(() => {
    setNow(Date.now())
    props.dash.refresh()
  }, 30_000)
  onCleanup(() => clearInterval(timer))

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
  const meter = (label: string, m: UsageMeter) => (
    <text wrapMode="none">
      {muted(label.padEnd(LABEL))}
      {value(bar(m.percent / 100, barWidth()), m.limited ? "#ff3b5c" : PALETTE[2])}
      {value(` ${String(Math.round(m.percent)).padStart(3)}%`, m.limited ? "#ff3b5c" : undefined)}
      {muted(` ${formatReset(m.resetsAt, now())}`)}
    </text>
  )
  const apiLine = (label: "today" | "month", used: { cost: number; tokens: number; calls: number } | undefined) => (
    <text wrapMode="none">
      {muted(label)}
      <Show when={used} fallback={muted(" …")}>
        {(u) => (
          <>
            {value(` ${usd(u().cost)}`, PALETTE[4])}
            {muted(" · ")}
            {value(compact(u().tokens))}
            {muted(" tok · ")}
            {value(u().calls)}
            {muted(" calls")}
          </>
        )}
      </Show>
    </text>
  )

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
      {title("limits", PALETTE[2])}
      <Show when={limits.info} fallback={<text fg={theme.text.muted}>{limits.error ? `limits: ${limits.error}` : limits.fetched ? "not signed in to Console" : "loading…"}</text>}>
        {(info) => (
          <>
            <Show when={info().go}>
              {(go) => (
                <>
                  {meter("5h", go().rolling)}
                  {meter("week", go().weekly)}
                  {meter("month", go().monthly)}
                </>
              )}
            </Show>
            <For each={topBudgets(info().budgets, 2)}>
              {(b) => (
                <text wrapMode="none">
                  {muted("budget".padEnd(LABEL))}
                  {value(bar(budgetFill(b), barWidth()), budgetFill(b) >= 1 ? "#ff3b5c" : PALETTE[4])}
                  {value(` ${usd(b.spent)}/${usd(b.limit)}`)}
                </text>
              )}
            </For>
            <Show when={!info().go && info().budgets.length === 0}>
              <text fg={theme.text.muted}>no Go or Console budgets</text>
            </Show>
          </>
        )}
      </Show>
      <text wrapMode="none">
        <b>{value("api", PALETTE[2])}</b>
      </text>
      {apiLine("today", oc.today)}
      {apiLine("month", oc.month)}
    </box>
  )
}
