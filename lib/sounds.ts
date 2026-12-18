export type SoundName = "done" | "error" | "permission"

export const LONG_RUN_MS = 30_000

const SOUNDS: Record<string, SoundName> = {
  "session.execution.succeeded": "done",
  "session.execution.failed": "error",
  "permission.asked": "permission",
}

export function soundFor(eventType: string): SoundName | undefined {
  return SOUNDS[eventType]
}

export function isLongRun(startedAt: number | undefined, now: number): boolean {
  return startedAt !== undefined && now - startedAt > LONG_RUN_MS
}
