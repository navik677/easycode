import type { Settings } from "./settings.tsx"
import type { Plugin } from "@opencode/plugin/tui"
import { RGBA, type OptimizedBuffer } from "@opentui/core"
import { createEffect, createMemo, createSignal, Index, onCleanup, Show } from "solid-js"
import { nearOccupied, pageBackground } from "./lib/snow.ts"
import { asParticleKind, createParticles, PARTICLES, particleChar, particleDrift, particleStrength, resizeParticles, stepParticles, type Particle } from "./lib/particles.ts"

const FPS = 10

type Cell = { x: number; y: number; char: string; strength: number }

/**
 * Sparse ASCII snow on the home screen and in the chat. Flakes are ordinary text nodes; a post-process hook only *reads*
 * each composed frame to learn which cells hold text or panels, and flakes near those are hidden.
 */
export function mountSnow(context: Plugin.Context, settings: Settings): () => void {
  const renderer = context.renderer
  let size = { width: 0, height: 0 }
  // Cells with content in the last frame (our own flakes excluded).
  let occupied = new Uint8Array(0)
  let drawn = new Set<number>()
  let active = false
  // Scan at most one frame per snow step; other renders (GIF, typing) skip it.
  let wantRead = true

  const read = (buffer: OptimizedBuffer) => {
    if (!active || !wantRead) return
    wantRead = false
    const { width, height } = buffer
    const next = new Uint8Array(width * height)
    buffer.withBuffers((cells) => {
      const n = width * height
      // Text, or any surface that is not the page itself (panels, prompt, sidebar, menus).
      const [r, g, b, a] = pageBackground(cells.bg, n)
      const bg = cells.bg
      for (let i = 0; i < n; i++) {
        const j = i * 4
        if (bg[j] !== r || bg[j + 1] !== g || bg[j + 2] !== b || bg[j + 3] !== a) next[i] = 1
        else if (cells.char[i] !== 32 && !drawn.has(i)) next[i] = 1
      }
    })
    occupied = next
    size = { width, height }
  }
  renderer.addPostProcessFn(read)

  context.ui.slot({
    append: "app",
    render() {
      // Home and chat each have their own switch.
      const home = createMemo(() => {
        const type = context.ui.router.current().type
        return (type === "home" && settings.get<boolean>("snow")) || (type === "session" && settings.get<boolean>("snowChat"))
      })
      const [cells, setCells] = createSignal<Cell[]>([])
      let parts: Particle[] = []
      let partsFor = { width: 0, height: 0 }
      let tick = 0
      // Screen position of the snow layer's parent; flakes are placed relative to it.
      let origin: { x: number; y: number } | undefined

      createEffect(() => {
        if (!home()) return
        active = true
        tick = 0
        const step = () => {
          const { width, height } = size
          if (!width || !height) {
            wantRead = true
            return renderer.requestRender()
          }
          const kind = asParticleKind(settings.get<string>("particles"))
          if (width !== partsFor.width || height !== partsFor.height) {
            partsFor = { width, height }
            parts = createParticles(settings.get<number>("snowCount"), width, height, Math.random)
          } else {
            parts = resizeParticles(parts, settings.get<number>("snowCount"), width, height, Math.random)
            parts = stepParticles(parts, width, height, Math.random, kind)
          }
          tick++
          const busy = (i: number) => occupied[i] === 1
          const visible: Cell[] = []
          for (const p of parts) {
            const x = (((p.x + Math.round(particleDrift(p, kind, p.y))) % width) + width) % width
            const y = Math.floor(p.y)
            if (x >= width || y >= height || nearOccupied(x, y, width, height, busy, 2, 1)) continue
            visible.push({ x, y, char: particleChar(p, kind), strength: particleStrength(p, kind, tick) })
          }
          drawn = new Set(visible.map((c) => c.y * width + c.x))
          const ox = origin?.x ?? 0
          const oy = origin?.y ?? 0
          setCells(visible.map((c) => ({ ...c, x: c.x - ox, y: c.y - oy })))
          wantRead = true
        }
        step()
        const timer = setInterval(step, 1000 / FPS)
        onCleanup(() => {
          active = false
          clearInterval(timer)
          drawn = new Set()
          setCells([])
        })
      })

      // Per-cell color: the kind's tint (or the theme's muted color for snow) mixed over the page
      // background at the particle's visibility.
      const color = createMemo(() => {
        const muted = context.theme.text.muted
        const bg = context.theme.background.base
        const tint = PARTICLES[asParticleKind(settings.get<string>("particles"))].tint ?? [muted.r, muted.g, muted.b]
        return (s: number) => RGBA.fromValues(bg.r + (tint[0] - bg.r) * s, bg.g + (tint[1] - bg.g) * s, bg.b + (tint[2] - bg.b) * s, 1)
      })

      return (
        <Show when={home()}>
          <box position="absolute" left={0} top={0} width={0} height={0} ref={(el: { x: number; y: number }) => (origin = el)}>
            <Index each={cells()}>
              {(cell) => (
                <text position="absolute" left={cell().x} top={cell().y} fg={color()(cell().strength)} wrapMode="none">
                  {cell().char}
                </text>
              )}
            </Index>
          </box>
        </Show>
      )
    },
  })

  return () => {
    active = false
    renderer.removePostProcessFn(read)
  }
}
