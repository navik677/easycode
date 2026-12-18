export interface TimedReply {
  readonly time: { readonly firstToken?: number; readonly streamed?: number; readonly completed?: number }
  readonly tokens?: { readonly output: number; readonly reasoning: number }
}

/** Generation speed of one assistant step: first token to end of streaming (tool run time excluded). */
export function tokensPerSecond(m: TimedReply): number | undefined {
  const { firstToken } = m.time
  const end = m.time.streamed ?? m.time.completed
  if (firstToken === undefined || end === undefined) return undefined
  const seconds = (end - firstToken) / 1000
  const produced = (m.tokens?.output ?? 0) + (m.tokens?.reasoning ?? 0)
  if (seconds <= 0 || produced <= 0) return undefined
  return produced / seconds
}

export function contextFill(tokens: number, limit?: number): number | undefined {
  if (!limit || limit <= 0) return undefined
  return Math.max(0, Math.min(1, tokens / limit))
}

export function bar(fill: number, width: number): string {
  const w = Math.max(4, Math.floor(width))
  const full = Math.round(Math.max(0, Math.min(1, fill)) * w)
  return "━".repeat(full) + "─".repeat(w - full)
}

export function pingLabel(ms?: number): string {
  return ms === undefined ? "offline" : `${Math.round(ms)} ms`
}
