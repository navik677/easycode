import { execFile } from "node:child_process"
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs"
import os from "node:os"
import path from "node:path"
import { parseCatalog, type Action, type Catalog } from "./lib/pet.ts"

/**
 * Sprites come from https://github.com/tonybaloney/vscode-pets (MIT; some sets carry their own licence,
 * e.g. the dog is CC BY-ND 4.0). They are downloaded on demand into the user's cache and never shipped
 * with this plugin.
 */
const REPO = "tonybaloney/vscode-pets"
const RAW = `https://raw.githubusercontent.com/${REPO}/main/`
const TREE = `https://api.github.com/repos/${REPO}/git/trees/main?recursive=1`
export const PETS_DIR = path.join(os.homedir(), ".cache", "opencode-rice", "pets")
const CATALOG = path.join(PETS_DIR, "catalog.json")
const CATALOG_TTL_MS = 7 * 24 * 3600_000

export type Sprite = { sheet: string; flip: string; frames: number; fw: number; fh: number }
export type Sprites = Partial<Record<Action, Sprite>>

function run(cmd: string, args: string[]): Promise<string> {
  return new Promise((resolve, reject) =>
    execFile(cmd, args, { timeout: 30_000, maxBuffer: 1 << 20 }, (error, stdout, stderr) =>
      error ? reject(new Error(`${cmd}: ${(stderr || error.message).trim().split("\n").pop()}`)) : resolve(stdout),
    ),
  )
}

function writeAtomic(file: string, data: string | Uint8Array) {
  mkdirSync(path.dirname(file), { recursive: true })
  const tmp = `${file}.${process.pid}.tmp`
  writeFileSync(tmp, data)
  renameSync(tmp, file)
}

async function download(url: string, file: string) {
  const res = await fetch(url, { headers: { "User-Agent": "opencode-rice" }, signal: AbortSignal.timeout(20_000) })
  if (!res.ok) throw new Error(`download ${path.basename(url)}: HTTP ${res.status}`)
  writeAtomic(file, new Uint8Array(await res.arrayBuffer()))
}

let catalogTask: Promise<Catalog> | undefined

/** Pets, colors and actions available upstream; cached for a week, stale cache used when offline. */
export function loadCatalog(): Promise<Catalog> {
  catalogTask ??= (async () => {
    const fresh = existsSync(CATALOG) && Date.now() - statSync(CATALOG).mtimeMs < CATALOG_TTL_MS
    if (fresh) return JSON.parse(readFileSync(CATALOG, "utf8")) as Catalog
    try {
      const res = await fetch(TREE, { headers: { "User-Agent": "opencode-rice", Accept: "application/vnd.github+json" }, signal: AbortSignal.timeout(20_000) })
      if (!res.ok) throw new Error(`pet list: HTTP ${res.status}`)
      const tree = (await res.json()) as { tree: Array<{ path: string }> }
      const catalog = parseCatalog(tree.tree.map((t) => t.path))
      writeAtomic(CATALOG, JSON.stringify(catalog))
      return catalog
    } catch (error) {
      if (existsSync(CATALOG)) return JSON.parse(readFileSync(CATALOG, "utf8")) as Catalog
      throw error
    }
  })()
  catalogTask.catch(() => (catalogTask = undefined))
  return catalogTask
}

async function prepare(pet: string, color: string, action: Action): Promise<Sprite> {
  const dir = path.join(PETS_DIR, pet, color)
  const gif = path.join(dir, `${action}.gif`)
  const meta = path.join(dir, `${action}.json`)
  const sheet = path.join(dir, `${action}.png`)
  const flip = path.join(dir, `${action}-flip.png`)
  if (existsSync(meta) && existsSync(sheet) && existsSync(flip)) return { sheet, flip, ...JSON.parse(readFileSync(meta, "utf8")) }
  if (!existsSync(gif)) await download(`${RAW}media/${pet}/${color}_${action}_8fps.gif`, gif)
  const probe = (await run("ffprobe", ["-v", "error", "-count_frames", "-select_streams", "v:0", "-show_entries", "stream=width,height,nb_read_frames", "-of", "csv=p=0", gif])).trim()
  const [fw, fh, frames] = probe.split(",").map(Number)
  if (!fw || !fh || !frames) throw new Error(`cannot read ${pet}/${color} ${action}`)
  // One row of frames with alpha; the flipped sheet mirrors each frame in place (pet facing left).
  for (const [out, vf] of [
    [sheet, `format=rgba,tile=${frames}x1`],
    [flip, `format=rgba,hflip,tile=${frames}x1`],
  ] as const) {
    const tmp = `${out}.${process.pid}.tmp.png`
    await run("ffmpeg", ["-loglevel", "error", "-y", "-i", gif, "-vf", vf, "-frames:v", "1", tmp])
    renameSync(tmp, out)
  }
  writeAtomic(meta, JSON.stringify({ frames, fw, fh }))
  return { sheet, flip, frames, fw, fh }
}

const spriteTasks = new Map<string, Promise<Sprites>>()

/** Downloads and converts the sprites of one pet color (once; then served from the cache). */
export function loadSprites(pet: string, color: string, actions: readonly Action[]): Promise<Sprites> {
  const key = `${pet}/${color}`
  let task = spriteTasks.get(key)
  if (!task) {
    task = (async () => {
      const sprites: Sprites = {}
      for (const action of actions) sprites[action] = await prepare(pet, color, action)
      return sprites
    })()
    spriteTasks.set(key, task)
    task.catch(() => spriteTasks.delete(key))
  }
  return task
}
