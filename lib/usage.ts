export type UsageMeter = { percent: number; limited: boolean; resetsAt: number }
export type UsageBudget = {
  id: string
  limit: number
  spent: number
  scope: string
  per: string
  coverage: string
  picked: boolean
  shared: boolean
  resetsAt: number
  vendors: string[]
  models: Array<{ providerID: string; modelID: string; name?: string; spent?: number }>
}
export type UsageLimits = {
  workspace: { id: string; name?: string; usageURL: string }
  go?: { rolling: UsageMeter; weekly: UsageMeter; monthly: UsageMeter }
  budgets: UsageBudget[]
}

const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v)

function meter(v: unknown): UsageMeter | undefined {
  if (!v || typeof v !== "object") return undefined
  const m = v as Record<string, unknown>
  if (!num(m.percent) || !num(m.resetsAt) || typeof m.limited !== "boolean") return undefined
  return { percent: Math.max(0, Math.min(100, m.percent)), limited: m.limited, resetsAt: m.resetsAt }
}

function budget(v: unknown): UsageBudget | undefined {
  if (!v || typeof v !== "object") return undefined
  const b = v as Record<string, unknown>
  if (typeof b.id !== "string" || !num(b.limit) || !num(b.spent) || !num(b.resetsAt)) return undefined
  return {
    id: b.id,
    limit: b.limit,
    spent: b.spent,
    scope: typeof b.scope === "string" ? b.scope : "each",
    per: typeof b.per === "string" ? b.per : "set",
    coverage: typeof b.coverage === "string" ? b.coverage : "all",
    picked: b.picked === true,
    shared: b.shared === true,
    resetsAt: b.resetsAt,
    vendors: Array.isArray(b.vendors) ? b.vendors.filter((x): x is string => typeof x === "string") : [],
    models: Array.isArray(b.models)
      ? b.models
          .filter((x): x is Record<string, unknown> => Boolean(x) && typeof x === "object")
          .map((x) => ({
            providerID: String(x.providerID ?? ""),
            modelID: String(x.modelID ?? ""),
            name: typeof x.name === "string" ? x.name : undefined,
            spent: num(x.spent) ? x.spent : undefined,
          }))
      : [],
  }
}

/** Unwraps the API response, accepting either the full `{location, data}` body or its `data`. */
export function parseUsageLimits(value: unknown): UsageLimits | null {
  if (!value || typeof value !== "object") return null
  const obj = value as Record<string, unknown>
  if ("data" in obj) return parseUsageLimits(obj.data)
  const workspace = obj.workspace
  if (!workspace || typeof workspace !== "object") return null
  const w = workspace as Record<string, unknown>
  if (typeof w.id !== "string") return null
  const goRaw = obj.go && typeof obj.go === "object" ? (obj.go as Record<string, unknown>) : undefined
  const rolling = meter(goRaw?.rolling)
  const weekly = meter(goRaw?.weekly)
  const monthly = meter(goRaw?.monthly)
  const go = rolling && weekly && monthly ? { rolling, weekly, monthly } : undefined
  const budgets = (Array.isArray(obj.budgets) ? obj.budgets : [])
    .map(budget)
    .filter((b): b is UsageBudget => b !== undefined)
  return {
    workspace: { id: w.id, name: typeof w.name === "string" ? w.name : undefined, usageURL: typeof w.usageURL === "string" ? w.usageURL : "" },
    ...(go ? { go } : {}),
    budgets,
  }
}

/** The fullest budgets first, at most n of them (a picked budget comes first on a tie). */
export function topBudgets(budgets: readonly UsageBudget[], n = 2): UsageBudget[] {
  const fill = (b: UsageBudget) => (b.limit > 0 ? b.spent / b.limit : b.spent > 0 ? Number.POSITIVE_INFINITY : 0)
  return [...budgets].sort((a, b) => fill(b) - fill(a) || Number(b.picked) - Number(a.picked) || b.spent - a.spent).slice(0, n)
}

export function budgetFill(b: UsageBudget): number {
  if (b.limit <= 0) return b.spent > 0 ? 1 : 0
  return Math.max(0, Math.min(1, b.spent / b.limit))
}

/** Whether the selected model is a zero-cost OpenCode model (free model, no paid Go quota). */
export function isFreeOpencodeModel(
  model: { providerID?: string; modelID?: string; id?: string } | undefined,
  catalog?: ReadonlyArray<{ providerID?: string; id?: string; cost?: unknown }>,
): boolean {
  if (!model) return false
  const provider = model.providerID ?? ""
  if (provider !== "opencode" && provider !== "opencode-go") return false
  const id = model.modelID ?? model.id ?? ""
  if (!id) return false
  const entry = catalog?.find((m) => m.providerID === provider && m.id === id)
  const raw: unknown = entry?.cost
  const cost = (Array.isArray(raw) ? raw[0] : raw) as { input?: number; output?: number } | undefined
  const input = cost?.input
  const output = cost?.output
  if (num(input) && num(output)) return input === 0 && output === 0
  return id.endsWith("-free") || id === "grok-code" || id === "big-pickle"
}

export type LimitAlert = { kind: "free" | "go" | "budget" | "other"; message: string; resetsAt?: number }
const ALERT_KINDS: Record<string, LimitAlert["kind"]> = {
  "provider.free-limit": "free",
  "provider.go-limit": "go",
  "provider.go-access": "go",
  "provider.budget-limit": "budget",
  "provider.model-budget-limit": "budget",
}

/** A reached-limit alert from an assistant message error, with the reset time from retryAfterMs. */
export function limitAlert(error: unknown, now: number): LimitAlert | undefined {
  if (!error || typeof error !== "object") return undefined
  const e = error as Record<string, unknown>
  const type = typeof e.type === "string" ? e.type : ""
  const kind = ALERT_KINDS[type] ?? (type.includes("limit") ? "other" : undefined)
  if (!kind) return undefined
  const retry = num(e.retryAfterMs) ? e.retryAfterMs : undefined
  return {
    kind,
    message: typeof e.message === "string" ? e.message : "",
    ...(retry !== undefined ? { resetsAt: now + retry } : {}),
  }
}

export function limitAlertLabel(kind: LimitAlert["kind"]): string {
  switch (kind) {
    case "free":
      return "free limit reached"
    case "go":
      return "Go limit reached"
    case "budget":
      return "budget limit reached"
    default:
      return "limit reached"
  }
}

/**
 * The newest still-active limit alert from assistant errors, oldest first.
 * An alert with a reset time stays visible after switching models until it resets;
 * an alert without one only counts while it is the newest reply.
 */
export function activeLimitAlert(errors: readonly unknown[], now: number): LimitAlert | undefined {
  for (let i = errors.length - 1; i >= 0; i--) {
    const alert = limitAlert(errors[i], now)
    if (!alert) continue
    if (alert.resetsAt !== undefined) return alert.resetsAt > now ? alert : undefined
    return i === errors.length - 1 ? alert : undefined
  }
  return undefined
}

/** Compact time left until a limit resets: now, 12m, 4h or 2d. */
export function formatReset(resetsAt: number, now: number): string {
  const ms = resetsAt - now
  if (ms <= 0) return "now"
  if (ms < 3600_000) return `${Math.max(1, Math.ceil(ms / 60_000))}m`
  if (ms < 48 * 3600_000) return `${Math.max(1, Math.ceil(ms / 3600_000))}h`
  return `${Math.max(1, Math.ceil(ms / 86_400_000))}d`
}

export function usd(n: number): string {
  if (!Number.isFinite(n)) return "$—"
  if (n === 0) return "$0"
  if (Math.abs(n) < 0.01) return `$${n.toFixed(4)}`
  return `$${n.toFixed(2)}`
}

export type PeriodUsage = { cost: number; tokens: number; calls: number }

/** Number of 2-column cubes that fit in `width` columns, with one-column gaps. */
export function sliderSlots(width: number): number {
  const w = Math.max(9, Math.floor(width))
  return Math.max(3, Math.floor((w + 1) / 3))
}

/** Index of the slider knob for a 0..1 fill across `slots` cubes. */
export function sliderKnob(fill: number, slots: number): number {
  if (slots <= 1) return 0
  const clamped = Number.isFinite(fill) ? Math.max(0, Math.min(1, fill)) : 0
  return Math.round(clamped * (slots - 1))
}

/** A period's share of a larger period as a 0..1 slider fill (tokens first, then calls). */
export function periodShare(part: PeriodUsage | undefined, whole: PeriodUsage | undefined): number {
  if (!part || !whole) return 0
  const value = part.tokens > 0 && whole.tokens > 0 ? part.tokens / whole.tokens : whole.calls > 0 ? part.calls / whole.calls : 0
  return Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0
}

/** Today / month totals from `experimental.session.stats`. */
export function periodUsage(raw: unknown): PeriodUsage | undefined {
  if (!raw || typeof raw !== "object") return undefined
  const s = (raw as { data?: unknown }).data ?? raw
  if (!s || typeof s !== "object") return undefined
  const o = s as Record<string, unknown>
  const t = (o.tokens && typeof o.tokens === "object" ? o.tokens : {}) as Record<string, unknown>
  const cache = (t.cache && typeof t.cache === "object" ? t.cache : {}) as Record<string, unknown>
  const calls = num(o.steps) ? o.steps : num(o.prompts) ? o.prompts : 0
  const cost = num(o.cost) ? o.cost : 0
  const tokens =
    (num(t.input) ? t.input : 0) +
    (num(t.output) ? t.output : 0) +
    (num(t.reasoning) ? t.reasoning : 0) +
    (num(cache.read) ? cache.read : 0) +
    (num(cache.write) ? cache.write : 0)
  return { cost, tokens, calls }
}
