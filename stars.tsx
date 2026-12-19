import type { Settings } from "./settings.tsx"
import type { Plugin } from "@opencode/plugin/tui"
import { RGBA, type OptimizedBuffer } from "@opentui/core"
import { createEffect, createMemo, createSignal, Index, onCleanup, Show } from "solid-js"
import { createStars, moonRows, resizeStars, starChar, starStrength } from "./lib/stars.ts"
import { nearOccupied, pageBackground, sidebarRect, type Rect } from "./lib/snow.ts"

const FPS = 8
/** The crescent moon, rasterized once. */
const MOON = moonRows()
/** Columns the moon keeps away from the sidebar (or screen edge) and rows from the top. */
const MOON_GAP = 2
const MOON_TOP = 1
/** The stars take a warm yellow tint; the moon a paler cream of the same family. */
const STAR_TINT = [1, 0.84, 0.3] as const
const STAR_TINT_MIX = 0.75
const MOON_WARM = [1, 0.87, 0.5] as const
const MOON_WARM_MIX = 0.45

type Cell = { x: number; y: number; ch: string; fg: RGBA }

/**
 * Twinkling stars and a crescent moon on the home screen and in the chat — the night-sky companion of the snow.
 * Same technique as `snow.tsx`: stars are ordinary text nodes, and a post-process hook only *reads* each composed
 * frame to learn which cells hold text or panels; stars near those are hidden. The moon is drawn top-right of the
 * page area (left of the sidebar when it is open) and only when every one of its cells is free.
 */
export function mountStars(context: Plugin.Context, settings: Settings): () => void {
  const renderer = context.renderer
  let size = { width: 0, height: 0 }
  // Cells with content in the last frame (our own stars and moon excluded).
  let occupied = new Uint8Array(0)
  // Subset of `occupied` holding cells that actually carry a text glyph. The moon may sit on a
  // plain panel background (a message bubble), so it only yields to real text, not to any surface.
  let texted = new Uint8Array(0)
  let rect: Rect | undefined
  let drawn = new Set<number>()
  let active = false
  // Scan at most one frame per star step; other renders (GIF, typing) skip it.
  let wantRead = true

  const read = (buffer: OptimizedBuffer) => {
    if (!active || !wantRead) return
    wantRead = false
    const { width, height } = buffer
    const next = new Uint8Array(width * height)
    const nextText = new Uint8Array(width * height)
    const raised = (context.theme.background.raised.base as { buffer: ArrayLike<number> }).buffer
    const panel = [raised[0], raised[1], raised[2], raised[3]] as const
    buffer.withBuffers((cells) => {
      // Where the moon may sit: the page area ends where the sidebar panel begins.
      rect = sidebarRect(cells.bg, width, height, panel)
      const n = width * height
      // Text, or any surface that is not the page itself (panels, prompt, sidebar, menus).
      const [r, g, b, a] = pageBackground(cells.bg, n)
      const bg = cells.bg
      for (let i = 0; i < n; i++) {
        const j = i * 4
        if (bg[j] !== r || bg[j + 1] !== g || bg[j + 2] !== b || bg[j + 3] !== a) next[i] = 1
        if (cells.char[i] !== 32 && !drawn.has(i)) {
          next[i] = 1
          nextText[i] = 1
        }
      }
    })
    occupied = next
    texted = nextText
    size = { width, height }
  }
  renderer.addPostProcessFn(read)

  context.ui.slot({
    append: "app",
    render() {
      // Home and chat each have their own switch.
      const on = createMemo(() => {
        const type = context.ui.router.current().type
        return (type === "home" && settings.get<boolean>("stars")) || (type === "session" && settings.get<boolean>("starsChat"))
      })
      const [cells, setCells] = createSignal<Cell[]>([])
      let stars = createStars(0, 1, 1, Math.random)
      let starsFor = { width: 0, height: 0 }
      let tick = 0
      // Screen position of the layer's parent; cells are placed relative to it.
      let origin: { x: number; y: number } | undefined

      /** Theme colors mixed over the page background, optionally tinted (stars yellow, moon cream). */
      const mix = (strength: number, tint?: readonly [number, number, number], tintMix = 0): RGBA => {
        const base = context.theme.text.base
        const bg = context.theme.background.base
        let r = base.r
        let g = base.g
        let b = base.b
        if (tint) {
          r += (tint[0] - r) * tintMix
          g += (tint[1] - g) * tintMix
          b += (tint[2] - b) * tintMix
        }
        return RGBA.fromValues(bg.r + (r - bg.r) * strength, bg.g + (g - bg.g) * strength, bg.b + (b - bg.b) * strength, 1)
      }

      createEffect(() => {
        if (!on()) return
        active = true
        /** Top-right of the page area, or undefined when the screen is too small for the moon. */
        const moonBox = (width: number, height: number) => {
          const mw = MOON[0].length
          const mh = MOON.length
          if (width < mw + 2 * MOON_GAP + 4 || height < mh + MOON_TOP + 3) return undefined
          const x = (rect ? rect.x0 : width) - MOON_GAP - mw
          return x >= MOON_GAP ? { x, y: MOON_TOP } : undefined
        }
        const step = () => {
          const { width, height } = size
          if (!width || !height) {
            wantRead = true
            return renderer.requestRender()
          }
          if (width !== starsFor.width || height !== starsFor.height) {
            starsFor = { width, height }
            stars = createStars(settings.get<number>("starsCount"), width, height, Math.random)
          } else {
            stars = resizeStars(stars, settings.get<number>("starsCount"), width, height, Math.random)
          }
          tick++
          const busy = (i: number) => occupied[i] === 1
          // The moon yields to real text only: a plain panel or bubble background is sky too.
          const blocking = (i: number) => texted[i] === 1
          const moon = moonBox(width, height)
          const visible: Cell[] = []
          // The moon is all or nothing: a half-covered moon looks broken.
          if (moon) {
            const clear = MOON.every((row, dy) =>
              [...row].every((ch, dx) => ch === " " || !blocking((moon.y + dy) * width + moon.x + dx)),
            )
            if (clear) {
              const fg = mix(1, MOON_WARM, MOON_WARM_MIX)
              MOON.forEach((row, dy) => {
                for (const [dx, ch] of [...row].entries()) if (ch !== " ") visible.push({ x: moon.x + dx, y: moon.y + dy, ch, fg })
              })
            }
          }
          const inMoon = (x: number, y: number) =>
            moon !== undefined && x >= moon.x && x < moon.x + MOON[0].length && y >= moon.y && y < moon.y + MOON.length
          for (const star of stars) {
            if (star.x >= width || star.y >= height || inMoon(star.x, star.y)) continue
            if (nearOccupied(star.x, star.y, width, height, busy, 1, 0)) continue
            visible.push({ x: star.x, y: star.y, ch: starChar(star, tick), fg: mix(starStrength(star, tick), STAR_TINT, STAR_TINT_MIX) })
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

      return (
        <Show when={on()}>
          <box position="absolute" left={0} top={0} width={0} height={0} ref={(el: { x: number; y: number }) => (origin = el)}>
            <Index each={cells()}>
              {(cell) => (
                <text position="absolute" left={cell().x} top={cell().y} fg={cell().fg} wrapMode="none">
                  {cell().ch}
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