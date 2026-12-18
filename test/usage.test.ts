import { test } from "node:test"
import assert from "node:assert/strict"
import { activeLimitAlert, budgetFill, formatReset, isFreeOpencodeModel, limitAlert, limitAlertLabel, parseUsageLimits, periodShare, periodUsage, sliderKnob, sliderSlots, topBudgets, usd, type UsageBudget } from "../lib/usage.ts"

const meter = (percent: number, resetsAt = 1000) => ({ percent, limited: false, resetsAt })

test("parseUsageLimits unwraps a response and keeps Go meters and budgets", () => {
  const info = {
    workspace: { id: "ws_1", name: "Home", usageURL: "https://opencode.ai/console" },
    go: { rolling: meter(30), weekly: meter(70), monthly: meter(20) },
    budgets: [
      { id: "b1", limit: 10, spent: 3.54, scope: "each", per: "set", coverage: "all", models: [], vendors: [], picked: true, shared: false, resetsAt: 1000 },
      { id: "bad", limit: "nope" },
    ],
  }
  const parsed = parseUsageLimits({ location: { directory: "/x" }, data: info })
  assert.ok(parsed)
  assert.equal(parsed.workspace.id, "ws_1")
  assert.equal(parsed.go?.rolling.percent, 30)
  assert.equal(parsed.budgets.length, 1)
  assert.deepEqual(parseUsageLimits({ location: {}, data: null }), null)
  assert.deepEqual(parseUsageLimits(null), null)
  assert.deepEqual(parseUsageLimits({}), null)
})

test("parseUsageLimits clamps meter percentages", () => {
  const parsed = parseUsageLimits({
    workspace: { id: "w", usageURL: "" },
    go: { rolling: meter(140), weekly: meter(-2), monthly: meter(100) },
    budgets: [],
  })
  assert.equal(parsed?.go?.rolling.percent, 100)
  assert.equal(parsed?.go?.weekly.percent, 0)
})

test("topBudgets sorts by used share and budgetFill is clamped", () => {
  const b = (id: string, spent: number, limit: number, picked = false): UsageBudget => ({
    id, spent, limit, picked, resetsAt: 0, scope: "each", per: "set", coverage: "all", shared: false, vendors: [], models: [],
  })
  const list = [b("low", 1, 10), b("full", 15, 10), b("half", 5, 10, true)]
  assert.deepEqual(topBudgets(list, 2).map((x) => x.id), ["full", "half"])
  assert.equal(budgetFill(b("full", 15, 10)), 1)
  assert.equal(budgetFill(b("zero", 5, 0)), 1)
  assert.equal(budgetFill(b("half", 5, 10)), 0.5)
})

test("formatReset shows now, minutes, hours and days", () => {
  assert.equal(formatReset(1000, 2000), "now")
  assert.equal(formatReset(1000 + 60_000, 1000), "1m")
  assert.equal(formatReset(1000 + 3 * 3600_000, 1000), "3h")
  assert.equal(formatReset(1000 + 3 * 86_400_000, 1000), "3d")
})

test("usd formats zero, small and normal amounts", () => {
  assert.equal(usd(0), "$0")
  assert.equal(usd(0.0042), "$0.0042")
  assert.equal(usd(3.543), "$3.54")
  assert.equal(usd(Number.NaN), "$—")
})

test("sliderSlots fits 2-column cubes with gaps and keeps at least 3", () => {
  assert.equal(sliderSlots(8), 3)
  assert.equal(sliderSlots(9), 3)
  assert.equal(sliderSlots(11), 4)
  assert.equal(sliderSlots(20), 7)
})

test("sliderKnob maps a clamped fill to a cube index", () => {
  assert.equal(sliderKnob(0, 10), 0)
  assert.equal(sliderKnob(0.3, 10), 3)
  assert.equal(sliderKnob(0.5, 10), 5)
  assert.equal(sliderKnob(1, 10), 9)
  assert.equal(sliderKnob(-1, 10), 0)
  assert.equal(sliderKnob(2, 10), 9)
  assert.equal(sliderKnob(Number.NaN, 10), 0)
  assert.equal(sliderKnob(0.5, 1), 0)
})

test("periodShare uses tokens, then calls, and clamps", () => {
  const p = (tokens: number, calls: number) => ({ cost: 0, tokens, calls })
  assert.equal(periodShare(p(25, 10), p(100, 50)), 0.25)
  assert.equal(periodShare(p(0, 10), p(0, 50)), 0.2)
  assert.equal(periodShare(p(200, 0), p(100, 0)), 1)
  assert.equal(periodShare(undefined, p(1, 1)), 0)
  assert.equal(periodShare(p(1, 1), undefined), 0)
  assert.equal(periodShare(p(1, 0), p(0, 0)), 0)
})

test("periodUsage totals tokens, cost and calls, accepting a wrapped response", () => {
  const stats = {
    cost: 1.5,
    steps: 12,
    tokens: { input: 100, output: 20, reasoning: 30, cache: { read: 1000, write: 50 } },
  }
  assert.deepEqual(periodUsage(stats), { cost: 1.5, tokens: 1200, calls: 12 })
  assert.deepEqual(periodUsage({ data: stats }), { cost: 1.5, tokens: 1200, calls: 12 })
  assert.deepEqual(periodUsage({ prompts: 4 }), { cost: 0, tokens: 0, calls: 4 })
  assert.equal(periodUsage(null), undefined)
})

test("isFreeOpencodeModel detects zero-cost OpenCode models", () => {
  const catalog = [
    { providerID: "opencode", id: "deepseek-v4.1-flash-free", cost: { input: 0, output: 0 } },
    { providerID: "opencode", id: "grok-code", cost: { input: 0, output: 0 } },
    { providerID: "opencode", id: "gpt-5", cost: { input: 1.07, output: 8.5 } },
    { providerID: "opencode-go", id: "subq-savant-1.4-free", cost: { input: 0, output: 0 } },
    { providerID: "opencode-go", id: "glm-5.4", cost: { input: 1.4, output: 4.4 } },
    { providerID: "strata", id: "local-model", cost: { input: 0, output: 0 } },
  ]
  assert.equal(isFreeOpencodeModel({ providerID: "opencode", modelID: "deepseek-v4.1-flash-free" }, catalog), true)
  assert.equal(isFreeOpencodeModel({ providerID: "opencode", modelID: "grok-code" }, catalog), true)
  assert.equal(isFreeOpencodeModel({ providerID: "opencode", modelID: "gpt-5" }, catalog), false)
  assert.equal(isFreeOpencodeModel({ providerID: "opencode-go", modelID: "subq-savant-1.4-free" }, catalog), true)
  assert.equal(isFreeOpencodeModel({ providerID: "opencode-go", modelID: "glm-5.4" }, catalog), false)
  assert.equal(isFreeOpencodeModel({ providerID: "strata", modelID: "local-model" }, catalog), false)
  assert.equal(isFreeOpencodeModel({ providerID: "opencode", modelID: "kimi-k2.5-free" }), true)
  assert.equal(isFreeOpencodeModel({ providerID: "opencode", modelID: "gpt-5" }), false)
  assert.equal(isFreeOpencodeModel({ providerID: "opencode" }), false)
  assert.equal(isFreeOpencodeModel(undefined, catalog), false)
})

test("isFreeOpencodeModel reads runtime catalog cost arrays", () => {
  const catalog = [
    { providerID: "opencode", id: "deepseek-v4.1-flash-free", cost: [{ input: 0, output: 0 }] },
    { providerID: "opencode", id: "gpt-5", cost: [{ input: 1.07, output: 8.5 }] },
    { providerID: "opencode-go", id: "glm-5.4", cost: [{ input: 1.4, output: 4.4 }] },
    { providerID: "opencode-go", id: "subq-savant-1.4-free", cost: [{ input: 0, output: 0 }] },
  ]
  assert.equal(isFreeOpencodeModel({ providerID: "opencode", id: "deepseek-v4.1-flash-free" }, catalog), true)
  assert.equal(isFreeOpencodeModel({ providerID: "opencode", id: "gpt-5" }, catalog), false)
  assert.equal(isFreeOpencodeModel({ providerID: "opencode-go", id: "glm-5.4" }, catalog), false)
  assert.equal(isFreeOpencodeModel({ providerID: "opencode-go", id: "subq-savant-1.4-free" }, catalog), true)
})

test("limitAlert maps assistant errors and reads retryAfterMs", () => {
  const now = 1_000_000
  const free = limitAlert({ type: "provider.free-limit", message: "used today", status: 429, retryAfterMs: 4_258_000 }, now)
  assert.equal(free?.kind, "free")
  assert.equal(free?.message, "used today")
  assert.equal(free?.resetsAt, now + 4_258_000)
  assert.equal(limitAlert({ type: "provider.go-limit", message: "go" }, now)?.kind, "go")
  assert.equal(limitAlert({ type: "provider.go-access" }, now)?.kind, "go")
  assert.equal(limitAlert({ type: "provider.budget-limit" }, now)?.kind, "budget")
  assert.equal(limitAlert({ type: "provider.model-budget-limit" }, now)?.kind, "budget")
  assert.equal(limitAlert({ type: "provider.chatgpt-limit" }, now)?.kind, "other")
  assert.equal(limitAlert({ type: "provider.free-limit" }, now)?.resetsAt, undefined)
  assert.equal(limitAlert({ type: "network" }, now), undefined)
  assert.equal(limitAlert(undefined, now), undefined)
  assert.equal(limitAlert("nope", now), undefined)
})

test("limitAlertLabel names each kind", () => {
  assert.equal(limitAlertLabel("free"), "free limit reached")
  assert.equal(limitAlertLabel("go"), "Go limit reached")
  assert.equal(limitAlertLabel("budget"), "budget limit reached")
  assert.equal(limitAlertLabel("other"), "limit reached")
})

test("activeLimitAlert keeps a live limit after switching models", () => {
  const now = 1_000_000
  const free = { type: "provider.free-limit", message: "used", retryAfterMs: 3_600_000 }
  const clean = undefined
  const expired = { type: "provider.free-limit", message: "used", retryAfterMs: -1 }
  // live alert, then a clean reply from another model: still shown until it resets
  assert.equal(activeLimitAlert([free, clean], now)?.kind, "free")
  assert.equal(activeLimitAlert([free], now)?.kind, "free")
  // expired alert is dropped
  assert.equal(activeLimitAlert([expired, clean], now), undefined)
  // an alert without a reset time counts only while it is the newest reply
  assert.equal(activeLimitAlert([{ type: "provider.free-limit", message: "x" }, clean], now), undefined)
  assert.equal(activeLimitAlert([clean, { type: "provider.free-limit", message: "x" }], now)?.kind, "free")
  assert.equal(activeLimitAlert([], now), undefined)
  assert.equal(activeLimitAlert([clean, { type: "network" }], now), undefined)
})
