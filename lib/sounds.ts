export type SoundName = "done" | "error" | "permission"

const SOUNDS: Record<string, SoundName> = {
  "session.execution.succeeded": "done",
  "session.execution.failed": "error",
  "permission.asked": "permission",
}

export function soundFor(eventType: string): SoundName | undefined {
  return SOUNDS[eventType]
}

/** A root's `execution.succeeded` fires while subagents still run (their reports wake it again). */
export function hasRunningChild(
  sessionID: string,
  family: readonly string[],
  parentOf: (id: string) => string | undefined,
  statusOf: (id: string) => string,
): boolean {
  return family.some((id) => id !== sessionID && parentOf(id) === sessionID && statusOf(id) === "running")
}
