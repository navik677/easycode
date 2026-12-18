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

/** Today / month / year totals from `experimental.session.stats`. */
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
