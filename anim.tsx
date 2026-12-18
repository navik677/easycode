import type { Plugin } from "@opencode/plugin/tui"
import { spawn } from "node:child_process"
import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs"
import os from "node:os"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { createSignal, Index, Match, onCleanup, Switch } from "solid-js"
import { PALETTE } from "./lib/color.ts"
import { toHalfBlocks, type Cell, type FrameFile } from "./lib/frames.ts"
import { createPipes, stepPipes, type Pipes } from "./lib/pipes.ts"
import { cacheName, expandHome } from "./lib/gifcache.ts"

export type AnimMode = "pipes" | "gif" | "off"
export const ANIM_MODES: readonly AnimMode[] = ["pipes", "gif", "off"]

const ROWS = 10
const PIPE_MS = 70
const PIPE_COUNT = 3

type Run = { text: string; fg: string }

function PipesView(props: { width: number }) {
  const [rows, setRows] = createSignal<Run[][]>([])
  let pipes: Pipes | undefined

  const draw = () => {
    const w = Math.max(8, props.width)
    if (!pipes || pipes.width !== w) pipes = createPipes(w, ROWS, PIPE_COUNT, Date.now() & 0xffff)
    stepPipes(pipes)
    const out: Run[][] = []
    for (let y = 0; y < ROWS; y++) {
      const row: Run[] = []
      for (let x = 0; x < w; x++) {
        const cell = pipes.cells[y * w + x]
        const fg = cell ? PALETTE[cell.color % PALETTE.length] : ""
        const ch = cell?.ch ?? " "
        const last = row[row.length - 1]
        if (last && last.fg === fg) last.text += ch
        else row.push({ text: ch, fg })
      }
      out.push(row)
    }
    setRows(out)
  }
  const timer = setInterval(draw, PIPE_MS)
  onCleanup(() => clearInterval(timer))

  return (
    <Index each={rows()}>
      {(row) => (
        <text wrapMode="none">
          <Index each={row()}>{(run) => <span style={{ fg: run().fg || undefined }}>{run().text}</span>}</Index>
        </text>
      )}
    </Index>
  )
}

type Gif = { delay: number; frames: Cell[][][] }
type GifState = { status: "loading" } | { status: "ready"; gif: Gif } | { status: "error"; message: string }

export interface GifOptions {
  /** Path to a GIF/video; `~` allowed. Unset = bundled demo (media/frames.json). */
  gif?: string
  gifCols?: number
  gifRows?: number
  gifFps?: number
}

const CACHE_DIR = path.join(os.homedir(), ".cache", "opencode-rice")
const SCRIPT = fileURLToPath(new URL("./script/gif2frames.sh", import.meta.url))
const DEMO = fileURLToPath(new URL("./media/frames.json", import.meta.url))
const loaded = new Map<string, Promise<Gif>>()

function decode(file: string): Gif {
  const data = JSON.parse(readFileSync(file, "utf8")) as FrameFile
  return {
    delay: data.delay,
    frames: data.frames.map((b64) => toHalfBlocks(new Uint8Array(Buffer.from(b64, "base64")), data.width, data.height)),
  }
}

function convert(input: string, cols: number, rows: number, fps: number, out: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn("bash", [SCRIPT, input, String(cols), String(rows), String(fps), "80", out], { stdio: ["ignore", "ignore", "pipe"] })
    let err = ""
    child.stderr.on("data", (chunk) => (err += chunk))
    child.on("error", reject)
    child.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(err.trim().split("\n").pop() || `ffmpeg exit ${code}`))))
  })
}

/** Frames for the configured GIF (converted once, cached by file+settings) or the bundled demo. */
function loadGif(options: GifOptions): Promise<Gif> {
  if (options.gif !== undefined && typeof options.gif !== "string") return Promise.reject(new Error("option gif must be a path string"))
  if (!options.gif) {
    const demo = loaded.get("demo") ?? Promise.resolve().then(() => decode(DEMO))
    loaded.set("demo", demo)
    return demo
  }
  const file = path.resolve(expandHome(options.gif, os.homedir()))
  const cols = options.gifCols ?? 36
  const rows = options.gifRows ?? 10
  const fps = options.gifFps ?? 10
  const key = JSON.stringify([file, cols, rows, fps])
  const pending = loaded.get(key)
  if (pending) return pending
  const task = (async () => {
    const info = statSync(file)
    const out = path.join(CACHE_DIR, cacheName({ file, mtimeMs: info.mtimeMs, size: info.size, cols, rows, fps }))
    if (!existsSync(out)) {
      mkdirSync(CACHE_DIR, { recursive: true })
      await convert(file, cols, rows, fps, out)
    }
    const gif = decode(out)
    if (gif.frames.length === 0) throw new Error("no frames in " + path.basename(file))
    return gif
  })()
  loaded.set(key, task)
  task.catch(() => loaded.delete(key))
  return task
}

function GifView(props: { context: Plugin.Context; options: GifOptions }) {
  const [state, setState] = createSignal<GifState>({ status: "loading" })
  const [index, setIndex] = createSignal(0)
  let timer: ReturnType<typeof setInterval> | undefined
  let disposed = false
  loadGif(props.options).then(
    (gif) => {
      if (disposed) return
      setState({ status: "ready", gif })
      timer = setInterval(() => setIndex((i) => (i + 1) % gif.frames.length), gif.delay)
    },
    (error: unknown) => {
      if (!disposed) setState({ status: "error", message: error instanceof Error ? error.message : String(error) })
    },
  )
  onCleanup(() => {
    disposed = true
    if (timer) clearInterval(timer)
  })
  const muted = props.context.theme.text.muted
  return (
    <Switch>
      <Match when={state().status === "loading"}>
        <text fg={muted}>converting gif…</text>
      </Match>
      <Match when={state().status === "error"}>
        <text fg={props.context.theme.text.feedback.error.base}>
          gif: {(state() as { message: string }).message}
        </text>
      </Match>
      <Match when={state().status === "ready"}>
        <Index each={(state() as { gif: Gif }).gif.frames[index()]}>
          {(row) => (
            <text wrapMode="none">
              <Index each={row()}>{(cell) => <span style={{ fg: cell().fg, bg: cell().bg }}>▀</span>}</Index>
            </text>
          )}
        </Index>
      </Match>
    </Switch>
  )
}

export function SidebarAnim(props: { context: Plugin.Context; mode: AnimMode; options: GifOptions }) {
  const [width, setWidth] = createSignal(0)
  return (
    <box
      width="100%"
      overflow="hidden"
      paddingBottom={props.mode === "off" ? 0 : 1}
      onSizeChange={function (this: { width: number }) {
        setWidth(this.width)
      }}
    >
      <Switch>
        <Match when={props.mode === "pipes" && width() > 0}>
          <PipesView width={width()} />
        </Match>
        <Match when={props.mode === "gif"}>
          <GifView context={props.context} options={props.options} />
        </Match>
      </Switch>
    </box>
  )
}
