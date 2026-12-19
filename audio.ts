import type { Settings } from "./settings.tsx"
import type { Plugin } from "@opencode/plugin/tui"
import { spawn, spawnSync } from "node:child_process"
import { fileURLToPath } from "node:url"
import { hasRunningChild, soundFor, type SoundName } from "./lib/sounds.ts"

// Same level as the built-in attention sound default (cli.json `attention.volume`).
const VOLUME = "0.4"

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

/** Chiptune sounds for done / error / permission. Desktop notifications are the host's job (attention.notifications). */
export function mountAudio(context: Plugin.Context, settings: Settings): () => void {
  if (!hasPlayer()) return () => {}
  const data = context.data
  return data.listen(({ details }) => {
    const sessionID = (details as { data?: { sessionID?: string } }).data?.sessionID
    const sound = soundFor(details.type)
    if (!sessionID || !sound || !settings.get<boolean>("sounds")) return
    const root = data.session.root(sessionID)
    // Every TUI on the shared service sees every event: only the TUI showing this session reacts.
    if (!isMine(context, root)) return
    if (sound === "done") {
      if (root !== sessionID) return
      const running = hasRunningChild(sessionID, data.session.family(sessionID), (id) => data.session.get(id)?.parentID, (id) => data.session.status(id))
      if (running) return
    }
    play(sound)
  })
}
