import type { Plugin } from "@opencode/plugin/tui"
import { homedir } from "node:os"
import { createEffect, createMemo, createSignal, For, Index, onCleanup, Show } from "solid-js"
import { lerpHex, PALETTE } from "./lib/color.ts"
import { heatmap, streak, timeAgo } from "./lib/github.ts"
import { gitDirty, expandHome } from "./lib/git.ts"
import { compact, sparkBar } from "./lib/stats.ts"
import {
  budgetFill,
  formatReset,
  isFreeOpencodeModel,
  limitAlertLabel,
  activeLimitAlert,
  periodShare,
  sliderKnob,
  sliderSlots,
  topBudgets,
  usd,
  type UsageBudget,
  type UsageMeter,
} from "./lib/usage.ts"
import type { DashData } from "./dashdata.ts"
import type { Settings } from "./settings.tsx"

const HEAT_COLORS = ["#3a3a3a", lerpHex("#1a1a1a", PALETTE[3], 0.35), lerpHex("#1a1a1a", PALETTE[3], 0.6), lerpHex("#1a1a1a", PALETTE[3], 0.8), PALETTE[3]]
const LABEL = 7
const ALERT = "#ff3b5c"
const TRACK = "#50506c"

/** Compact dashboard for the sidebar: GitHub, opencode activity, usage limits and API spend. */
export function SideWidgets(props: { context: Plugin.Context; dash: DashData; settings: Settings; sessionID: string }) {
  const theme = props.context.theme
  const github = props.dash.github
  const oc = props.dash.opencode
  const limits = props.dash.limits
  props.dash.refresh()
  // A pinned `gitDir` wins over the session directory; empty follows the session.
  const pinnedGitDir = createMemo(() => {
    const pinned = props.settings.get<string>("gitDir").trim()
    return pinned ? expandHome(pinned, homedir()) : undefined
  })
  const gitStatus = createMemo(() => props.dash.git.status)
  const gitDir = createMemo(() => {
    const ctx = props.context as any
    const loc = (props.sessionID ? ctx.data.session.get(props.sessionID)?.location : undefined) ?? ctx.data.location.default()
    return pinnedGitDir() ?? (loc?.directory as string | undefined)
  })
  createEffect(() => props.dash.refreshGit(gitDir()))
  const [now, setNow] = createSignal(Date.now())
  const timer = setInterval(() => {
    setNow(Date.now())
    props.dash.refresh()
    props.dash.refreshGit(gitDir())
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
  const cube = (fg: string, bg: string) => <span style={{ fg, bg }}>{"▀"}</span>
  const slider = (fill: number, slots: number, color: string, alert = false) => {
    const base = alert ? ALERT : color
    const knob = sliderKnob(fill, slots)
    const light = lerpHex(base, "#ffffff", 0.55)
    const dark = lerpHex(base, "#000000", 0.45)
    return (
      <For each={Array.from({ length: slots }, (_, i) => i)}>
        {(i) => (
          <>
            {i > 0 ? " " : ""}
            <Show when={i <= knob} fallback={<span style={{ fg: TRACK }}>{"▄▄"}</span>}>
              <Show
                when={i === knob}
                fallback={
                  <>
                    {cube(light, base)}
                    {cube(light, dark)}
                  </>
                }
              >
                {cube("#ffffff", lerpHex(base, "#ffffff", 0.55))}
                {cube("#ffffff", lerpHex(base, "#ffffff", 0.25))}
              </Show>
            </Show>
          </>
        )}
      </For>
    )
  }
  const meter = (label: string, m: UsageMeter) => {
    const pct = ` ${String(Math.round(m.percent)).padStart(3)}%`
    const reset = ` ${formatReset(m.resetsAt, now())}`
    const slots = sliderSlots(inner() - LABEL - pct.length - reset.length)
    return (
      <text wrapMode="none">
        {muted(label.padEnd(LABEL))}
        {slider(m.percent / 100, slots, PALETTE[2], m.limited)}
        {value(pct, m.limited ? ALERT : undefined)}
        {muted(reset)}
      </text>
    )
  }
  const budgetLine = (b: UsageBudget) => {
    const suffix = ` ${usd(b.spent)}/${usd(b.limit)}`
    const fill = budgetFill(b)
    const slots = sliderSlots(inner() - LABEL - suffix.length)
    return (
      <text wrapMode="none">
        {muted("budget".padEnd(LABEL))}
        {slider(fill, slots, PALETTE[4], fill >= 1)}
        {value(suffix)}
      </text>
    )
  }
  const apiLine = (label: "today" | "month") => {
    const used = () => (label === "today" ? oc.today : oc.month)
    return (
      <>
        <text wrapMode="none">
          {muted(label.padEnd(LABEL))}
          <Show when={used()} fallback={muted(" …")}>
            {(u) => {
              const fill = label === "today" ? periodShare(oc.today, oc.month) : 1
              const slots = sliderSlots(inner() - LABEL)
              return slider(fill, slots, label === "today" ? PALETTE[0] : PALETTE[1])
            }}
          </Show>
        </text>
        <Show when={used()}>
          {(u) => (
            <text wrapMode="none">
              {muted(" ".repeat(LABEL))}
              {value(usd(u().cost), PALETTE[4])}
              {muted(" · ")}
              {value(compact(u().tokens), PALETTE[2])}
              {muted(" tok · ")}
              {value(u().calls)}
              {muted(" req")}
            </text>
          )}
        </Show>
      </>
    )
  }

  const currentModel = createMemo(() => {
    const ctx = props.context as any
    return props.sessionID ? ctx.data.session.get(props.sessionID)?.model : undefined
  })
  const freeOpencode = createMemo(() => {
    const ctx = props.context as any
    const current = currentModel()
    if (!current) return false
    return isFreeOpencodeModel(current, ctx.data.location.model.list(ctx.data.location.default()))
  })
  const providerLabel = createMemo(() => {
    const ctx = props.context as any
    const id = currentModel()?.providerID
    if (!id) return undefined
    const providers = ctx.data.location.provider.list(ctx.data.location.default())
    return providers?.find((p: { id: string }) => p.id === id)?.name ?? id
  })
  const limitHit = createMemo(() => {
    const ctx = props.context as any
    const messages = props.sessionID ? ctx.data.session.message.list(props.sessionID) : []
    const errors = messages.filter((m: { type?: string }) => m?.type === "assistant").map((m: { error?: unknown }) => m.error)
    return activeLimitAlert(errors, now())
  })
  const limitsFallback = () => {
    if (limits.pending || !limits.fetched) return <text fg={theme.text.muted}>loading…</text>
    if (limits.error) return <text fg={theme.text.muted}>{"limits: " + limits.error}</text>
    if (limitHit()) return null
    if (freeOpencode())
      return (
        <text wrapMode="none">
          <span style={{ fg: PALETTE[2] }}>free Go model</span>
          <span style={{ fg: theme.text.muted }}>{" · free-tier limit"}</span>
        </text>
      )
    const name = providerLabel()
    return <text fg={theme.text.muted}>{"no Console limits" + (name ? " · " + name : "")}</text>
  }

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
      <Show when={props.settings.get<boolean>("sidebarGit") && (gitStatus() || pinnedGitDir())}>
        <>
          {title("git", PALETTE[3])}
          <Show when={gitStatus()} fallback={<text wrapMode="none">{muted(props.dash.git.pending ? "…" : `no repo: ${pinnedGitDir()}`)}</text>}>
            {(s) => (
              <>
                <text wrapMode="none">
                  <span style={{ fg: s().branch ? PALETTE[3] : theme.text.muted }}>{(s().branch ?? "detached").slice(0, Math.max(8, inner() - 10))}</span>
                  <Show when={s().ahead > 0}>
                    <span style={{ fg: PALETTE[4] }}>{` ↑${s().ahead}`}</span>
                  </Show>
                  <Show when={s().behind > 0}>
                    <span style={{ fg: theme.text.muted }}>{` ↓${s().behind}`}</span>
                  </Show>
                </text>
                <text wrapMode="none">
                  <Show when={gitDirty(s())} fallback={muted("clean")}>
                    <Show when={s().staged > 0}>
                      <span style={{ fg: PALETTE[3] }}>{`+${s().staged} `}</span>
                    </Show>
                    <Show when={s().unstaged > 0}>
                      <span style={{ fg: PALETTE[4] }}>{`~${s().unstaged} `}</span>
                    </Show>
                    <Show when={s().untracked > 0}>
                      <span style={{ fg: theme.text.muted }}>{`?${s().untracked} new`}</span>
                    </Show>
                  </Show>
                </text>
              </>
            )}
          </Show>
          <box height={1} />
        </>
      </Show>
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
      <Show when={limitHit()}>
        {(alert) => (
          <text wrapMode="none">
            <span style={{ fg: ALERT }}>{limitAlertLabel(alert().kind)}</span>
            <Show when={alert().resetsAt}>
              {(at) => <span style={{ fg: theme.text.muted }}>{" · resets in " + formatReset(at(), now())}</span>}
            </Show>
          </text>
        )}
      </Show>
      <Show when={limits.info} fallback={limitsFallback()}>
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
            <For each={topBudgets(info().budgets, 2)}>{(b) => budgetLine(b)}</For>
            <Show when={!info().go && info().budgets.length === 0}>
              <text fg={theme.text.muted}>no Go or Console budgets</text>
            </Show>
          </>
        )}
      </Show>
      <text wrapMode="none">
        <b>{value("api", PALETTE[2])}</b>
      </text>
      {apiLine("today")}
      {apiLine("month")}
    </box>
  )
}
