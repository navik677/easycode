import { createHash } from "node:crypto"
import path from "node:path"

export interface GifSource {
  file: string
  mtimeMs: number
  size: number
  cols: number
  rows: number
  fps: number
}

export function expandHome(p: string, home: string): string {
  if (p === "~") return home
  if (p.startsWith("~/")) return path.join(home, p.slice(2))
  return p
}

/** Cache file name for converted frames; changes whenever the GIF or the conversion settings change. */
export function cacheName(src: GifSource, ext = "json"): string {
  const key = JSON.stringify([src.file, src.mtimeMs, src.size, src.cols, src.rows, src.fps])
  return createHash("sha256").update(key).digest("hex").slice(0, 16) + "." + ext
}
