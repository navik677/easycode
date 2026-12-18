import type { Plugin } from "@opencode/plugin/tui"
import { spawn, spawnSync } from "node:child_process"
import { fileURLToPath } from "node:url"
import { isLongRun, soundFor, type SoundName } from "./lib/sounds.ts"

const VOLUME = "0.6"

function hasPlayer(): boolean {
  try {
    return spawnSync("sh", ["-c", "command -v pw-play"], { stdio: "ignore" }).status === 0
  } catch {
    return false
  }
}

function play(name: SoundName) {
  const file = fileURLToPath(new URL(`./sounds/${name}.wav`, import.meta.url))
  const child = spawn("pw-play", ["--volume", VOLUME, file], { stdio: "ignore", detached: true })
  child.on("error", () => {})
  child.unref()
}

function isMine(context: Plugin.Context, root: string): boolean {
  const route = context.ui.router.current()
  if (route.type === "session" && context.data.session.root(route.sessionID) === root) return true
  return context.ui.tabs.enabled() && context.ui.tabs.list().some((tab) => tab.sessionID === root)
}

export function mountAudio(context: Plugin.Context): () => void {
  const enabled = context.options.sounds !== false && hasPlayer()
  const started = new Map<string, number>()

  return context.data.listen(({ details }) => {
    const sessionID = (details as { data?: { sessionID?: string } }).data?.sessionID
    if (!sessionID) return
    const root = context.data.session.root(sessionID)
    const isRoot = root === sessionID
    // Every TUI on the shared service sees every event: only the TUI showing this session reacts.
    if (!isMine(context, root)) return

    if (details.type === "session.execution.started" && isRoot && !started.has(sessionID)) {
      started.set(sessionID, Date.now())
    }

    const sound = soundFor(details.type)
    // Subagents finish often; only the root session's "done" is worth a sound.
    if (sound && enabled && (sound !== "done" || isRoot)) play(sound)

    if (details.type === "session.execution.succeeded" && isRoot) {
      const begin = started.get(sessionID)
      started.delete(sessionID)
      if (isLongRun(begin, Date.now())) {
        const title = context.data.session.get(sessionID)?.title ?? "session"
        const seconds = Math.round((Date.now() - begin!) / 1000)
        void context.attention.notify({
          title: "rice ✦ done",
          message: `${title} — ${seconds}s`,
          notification: { when: "blurred" },
          sound: false,
        })
      }
    }
  })
}
