# rice Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A local opencode v2.5.1 TUI plugin + theme that adds an animated home banner, a sidebar dashboard, a mood/clock prompt status, custom sounds/notifications and a stats page.

**Architecture:** One auto-discovered plugin dir `~/.config/opencode/plugins/rice/`. `tui.tsx` is the entry (`Plugin.define`) and wires feature modules (`*.tsx`). All non-UI logic lives in pure `lib/*.ts` modules that are unit-tested with Node's test runner. UI is checked visually via `tmux capture-pane`.

**Tech Stack:** `@opencode/plugin/tui` (host-provided), solid-js + `@opentui/solid` JSX (`<box>`, `<text>`, `<span>`), Node 24 `node --test` (native TS strip) for lib tests, `pw-play` + ffmpeg-generated `.wav` for sounds.

**Spec:** `~/.config/opencode/plugins/rice/DESIGN.md`

## Global Constraints
- Only the public plugin API; no patching the binary.
- Imports between modules use explicit `.ts`/`.tsx` extensions (works in both Bun host and Node tests).
- `lib/*.ts` must not import solid/opentui/plugin (pure, Node-testable; type-only imports allowed).
- Every timer/listener registered in `setup` is cleaned up in the returned cleanup.
- No secrets in code; Strata URL is read from plugin options with fallback to `https://win.tail140dc5.ts.net:8443/v1`.
- Work dir is a git repo (`plugins/rice`); commit after each task; never push.

## Review Focus
- Strata PC off / Tailscale down → ping shows `offline`, never throws, never blocks UI (fetch timeout 3 s). Test: `pingLabel` for `undefined` latency.
- Assistant message without `time.firstToken`/`completed` or zero output tokens → tok/s shows `—`, not NaN/Infinity. Test in `tokensPerSecond`.
- Narrow terminal (< 80 cols) → banner hidden, sidebar bar width clamps ≥ 4. Test `bar(… width 2)`.
- `pw-play` missing → sounds silently skipped. Guarded with `Bun.which`.
- Context limit unknown → bar shows tokens only. Test `contextFill(tokens, undefined)`.

---

### Task 1: Repo, theme, lib/color

**Files:** Create `lib/color.ts`, `test/color.test.ts`, `~/.config/opencode/themes/rice.json`; Modify `~/.config/opencode/cli.json` (`theme.name` → `"rice"`).

**Produces:** `lerpHex(a: string, b: string, t: number): string`, `gradient(stops: string[], n: number, phase: number): string[]` (cyclic, `phase` in [0,1) shifts the wave), `PALETTE: string[]` (neon stops).

- [ ] `git init` in plugin dir, `.gitignore` (`*.wav` not ignored; nothing secret here).
- [ ] Test: `lerpHex("#000000","#ffffff",0.5) === "#808080"`; `gradient(["#ff0000","#0000ff"],4,0).length === 4`; `gradient(x,n,0)[0] === gradient(x,n,1)[0]` (cyclic).
- [ ] Run `node --test test/` → FAIL; implement; → PASS.
- [ ] Theme `rice.json` in V2 format (base + dark hue palette; neon magenta/cyan accents on near-black). Verify: opencode launches with theme, no error toast.
- [ ] Commit.

### Task 2: Home banner + quotes

**Files:** Create `lib/quotes.ts`, `banner.tsx`, `test/quotes.test.ts`; Modify `tui.tsx`.

**Consumes:** `gradient`, `PALETTE`. **Produces:** `pickQuote(seed: number): string`, `BANNER: string[]` (ASCII art lines, ≤ 60 cols), `mountBanner(context: Plugin.Context): void`.

- [ ] Test: `pickQuote(0) !== pickQuote(1)`; every `BANNER` line length ≤ 60.
- [ ] Implement; banner = `app` slot claim rendering `<box position="absolute" top={1} …>` only when `ui.router.current().type === "home"` and width ≥ 80, colors per char from `gradient(PALETTE, width, phase)`; phase advanced by a 80 ms interval (cleared on cleanup).
- [ ] Visual check via tmux: banner above the logo, prompt still usable.
- [ ] Commit.

### Task 3: Sidebar dashboard

**Files:** Create `lib/metrics.ts`, `sidebar.tsx`, `test/metrics.test.ts`; Modify `tui.tsx`.

**Produces:** `tokensPerSecond(m: { time: { firstToken?: number; completed?: number }; tokens?: { output: number; reasoning: number } }): number | undefined`, `contextFill(tokens: number, limit?: number): number | undefined` (0..1), `bar(fill: number, width: number): string` (`█`/`░`, width clamped ≥ 4), `pingLabel(ms?: number): string` (`"offline"` | `"12 ms"`).

- [ ] Tests: tok/s `{firstToken:0,completed:2000, output:100, reasoning:0}` → 50; missing times → undefined; output 0 → undefined. `contextFill(65536,131072)===0.5`; `contextFill(1,undefined)===undefined`. `bar(0.5,10)==="█████░░░░░"`; `bar(1,2).length===4`. `pingLabel(undefined)==="offline"`.
- [ ] FAIL → implement → PASS.
- [ ] `sidebar.tsx`: `sidebar.content` prepend claim; last assistant message from `data.session.message.list`; limit from `data.location.model.list`; ping every 10 s via `fetch(baseURL + "/models", { signal: AbortSignal.timeout(3000) })` into `storage.memory`; git via `data.location.vcs.info()`.
- [ ] Visual check in a session (send a prompt to Strata). Commit.

### Task 4: Mood + clock status

**Files:** Create `lib/mood.ts`, `status.tsx`, `test/mood.test.ts`; Modify `tui.tsx`.

**Produces:** `type Mood = "idle"|"thinking"|"writing"|"tool"|"error"`, `moodFrame(mood: Mood, tick: number): string` (animated face/spinner), `reduceMood(prev: Mood, eventType: string): Mood`.

- [ ] Tests: `reduceMood("idle","session.reasoning.started")==="thinking"`, `…"session.text.started"→"writing"`, `"session.tool.called"→"tool"`, `"session.execution.failed"→"error"`, `"session.idle"→"idle"`, unknown keeps prev; `moodFrame` cycles (frame at tick 0 ≠ tick 1 for `thinking`).
- [ ] FAIL → implement → PASS.
- [ ] `status.tsx`: `prompt.footer.status` append; `data.listen` feeds reducer; 120 ms tick; clock `HH:MM`.
- [ ] Visual check. Commit.

### Task 5: Sounds + notifications

**Files:** Create `sounds/{done,error,permission}.wav` (ffmpeg synth), `sounds.ts`, `script/make-sounds.sh`; Modify `tui.tsx`.

**Produces:** `mountSounds(context): () => void`.

- [ ] `make-sounds.sh` generates three short chiptune blips with ffmpeg `aevalsrc`; run it, files exist.
- [ ] `sounds.ts`: on `session.idle` → done, `session.execution.failed` → error, `session.permissions` → permission; spawn `pw-play` (skip if `Bun.which("pw-play")` null); track execution start time and call `context.attention.notify({ message, notification: { when: "blurred" }, sound: false })` when > 30 s.
- [ ] Manual check: `pw-play sounds/done.wav` audible; run a prompt, hear done. Commit.

### Task 6: Stats page

**Files:** Create `lib/stats.ts`, `stats.tsx`, `test/stats.test.ts`; Modify `tui.tsx`.

**Produces:** `sessionsPerDay(sessions: { time: { created: number } }[], days: number, now: number): number[]`, `sparkBar(values: number[]): string` (▁▂▃▄▅▆▇█).

- [ ] Tests: 3 sessions today + 1 yesterday, days 7 → last two entries `[1,3]`, length 7; `sparkBar([0,4,8])==="▁▄█"` (all zero → all `▁`).
- [ ] FAIL → implement → PASS.
- [ ] `stats.tsx`: `ui.router.register({ name: "stats", render })`; keymap layer command `{ id: "rice.stats", title: "Rice stats", palette: true, slash: { name: "rice" }, bind: "<leader>r" or free key verified against existing bindings, run: navigate }`; page shows gradient header, sessions/day sparkbar (14 d), total sessions, tokens of current loaded sessions, Esc → home.
- [ ] Visual check via `/rice`. Commit.

### Task 7: Final pass
- [ ] `node --test test/` all green; launch opencode, check home + session + `/rice`; no failed-plugin indicator in home footer.
- [ ] Remove smoke-test text; update DESIGN.md "Left to builder" with what was chosen. Commit.
