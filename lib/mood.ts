export type Mood = "idle" | "thinking" | "writing" | "tool" | "error"

const TRANSITIONS: Record<string, Mood> = {
  "session.execution.started": "thinking",
  "session.reasoning.started": "thinking",
  "session.text.started": "writing",
  "session.tool.called": "tool",
  "session.tool.input.started": "tool",
  "session.execution.failed": "error",
  "session.step.failed": "error",
  "session.tool.failed": "error",
  "session.idle": "idle",
  "session.execution.succeeded": "idle",
  "session.execution.interrupted": "idle",
}

export function reduceMood(prev: Mood, eventType: string): Mood {
  return TRANSITIONS[eventType] ?? prev
}

const FRAMES: Record<Mood, readonly string[]> = {
  idle: ["(=ᴗ=) chillin", "(=ᴗ=) chillin", "(=ᴗ=) chillin", "(-ᴗ-) chillin"],
  thinking: ["(•_•)  thinking ⠋", "(•_• ) thinking ⠙", "( •_•) thinking ⠹", "(•_• ) thinking ⠸"],
  writing: ["(ง'̀-'́)ง typing ▁▃", "(ง'̀-'́)ง typing ▃▅", "(ง'̀-'́)ง typing ▅▇", "(ง'̀-'́)ง typing ▇▅"],
  tool: ["(⌐■_■) tooling ⚙ ", "(⌐■_■) tooling  ⚙", "(⌐■_■) tooling ⚙ ", "(■_■¬) tooling  ⚙"],
  error: ["(╯°□°)╯ ┻━┻", "(╯°□°)╯  ┻━┻", "(╯°□°)╯   ┻━┻", "┬─┬ノ(º_ºノ)"],
}

export function moodFrame(mood: Mood, tick: number): string {
  const frames = FRAMES[mood]
  return frames[Math.abs(Math.trunc(tick)) % frames.length]
}
