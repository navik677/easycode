import { createEffect, createRoot } from "solid-js"
import type { Settings } from "./settings.tsx"
import type { Plugin } from "@opencode/plugin/tui"
import { existsSync, readFileSync, watch, writeFileSync, renameSync, type FSWatcher } from "node:fs"
import os from "node:os"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { parseKittyColors, parseWalJson, walToTheme, type WalColors } from "./lib/wal.ts"

const THEME = fileURLToPath(new URL("./theme/rice.json", import.meta.url))
const NEON = fileURLToPath(new URL("./theme/rice-neon.json", import.meta.url))
const SOURCES = [
  { file: path.join(os.homedir(), ".cache", "wal", "colors.json"), parse: parseWalJson },
  { file: path.join(os.homedir(), ".config", "kitty", "wal-colors.conf"), parse: parseKittyColors },
]

function readWal(): WalColors | undefined {
  for (const source of SOURCES) {
    if (!existsSync(source.file)) continue
    try {
      return source.parse(readFileSync(source.file, "utf8"))
    } catch {
      // Half-written or foreign file: try the next source.
    }
  }
  return undefined
}

function writeIfChanged(content: string) {
  const current = existsSync(THEME) ? readFileSync(THEME, "utf8") : ""
  if (current === content) return
  const tmp = THEME + ".tmp"
  writeFileSync(tmp, content)
  renameSync(tmp, THEME)
}

/** Keeps theme/rice.json in sync with the wal scheme (pywal cache, else kitty wal-colors.conf). */
export function mountWalSync(context: Plugin.Context, settings: Settings): () => void {
  let transparent = settings.get<boolean>("walTransparent")
  const sync = () => {
    const wal = readWal()
    writeIfChanged(wal ? JSON.stringify(walToTheme(wal, { transparent }), null, 2) + "\n" : readFileSync(NEON, "utf8"))
  }
  // Regenerate when the setting changes (also from another TUI).
  const disposeEffect = createRoot((dispose) => {
    createEffect(() => {
      transparent = settings.get<boolean>("walTransparent")
      sync()
    })
    return dispose
  })

  let timer: ReturnType<typeof setTimeout> | undefined
  const watchers: FSWatcher[] = []
  for (const dir of new Set(SOURCES.map((s) => path.dirname(s.file)))) {
    if (!existsSync(dir)) continue
    try {
      watchers.push(
        watch(dir, () => {
          clearTimeout(timer)
          timer = setTimeout(sync, 300)
        }),
      )
    } catch {
      // Watching is a nicety; the theme still syncs on every plugin load.
    }
  }
  return () => {
    disposeEffect()
    clearTimeout(timer)
    for (const w of watchers) w.close()
  }
}
