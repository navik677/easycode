# HANDOFF: rice plugin, pets and sidebar usage widgets

Work in: `~/.config/opencode/plugins/rice` (own git repo, branch `main`, never push).
Rules: talk to the user in Ukrainian; code, commits and docs in English; commit after each finished step;
never delete files without asking. Read `README.md` first: it describes every feature, setting and command.

## State

- `npm test` (Node 24, `node --test 'test/*.test.ts'`): 141/141 pass.
- Working tree clean after the final commits.
- opencode here is **v2.6.4** (the API docs and OpenAPI schema were taken from this binary).
- No code edits pending. Pet and sidebar usage tasks are done and verified in tmux.
- The user's persisted settings were preserved/restored:
  `anim=off`, `gif=~/Pictures/rin.gif`, `snowman=off`, `pet=off`, `petRows=2`,
  `walTransparent` override, etc. The temporary `petColor` command override was cleared again.
  Do not run `/rice-set reset`.
- The `sounds` override and the cli.json `"sounds": true` plugin option were removed on 2026-12-19 **at the
  user's request** (the chiptune was too loud): `sounds` now defaults to `false`, and the built-in opencode
  attention sound is the default notification (cli.json pins `attention.sound: true`, `volume: 0.25`).
- `stars=on` and `starsChat=on` overrides were set on 2026-12-19 **at the user's request** (they asked for
  the night-sky animation and want to see it). They are intentional, not test leftovers; `/stars` toggles
  them back off.

## Completed: sidebar git widget

- `lib/git.ts` (pure, tested in `test/git.test.ts`): `parseGitStatus` reads `git status --porcelain -b`
  (branch, upstream, ahead/behind, unborn and detached heads) and classifies change lines into
  staged / unstaged / untracked; `gitDirty`.
- `dashdata.ts`: `git` memory state plus `refreshGit(dir)` — `execFile git status --porcelain -b` in the
  session directory, 10 s TTL per directory; a failed spawn (no repo) leaves `status` undefined.
- `sidewidgets.tsx`: first sidebar section — branch (lime, truncated to the width), `↑n` amber / `↓n`
  muted, then `+n ~n ?n new` or `clean`; hidden when the directory is not a repo or `sidebarGit` is
  off. The directory comes from `session.get(sessionID).location.directory`, falling back to
  `location.default()`. Note: the sidebar shares screen lines with the page area, so capture parsing
  must not assume a section title starts or ends a line.
- Setting `sidebarGit` (Sidebar, default `true`) in the `/rice-settings` menu.
- Pinning: `gitDir` (Sidebar, text, default empty = session dir) expands `~` and overrides the session
  directory; a pinned path that is not a repo shows `no repo: <path>` (`…` while fetching), while an
  unpinned miss stays silent. `createEffect` refetches whenever the resolved directory changes, so a
  `/rice-set gitDir …` applies at once instead of at the next 30 s tick.
- Verified in tmux: a dirty temp repo shows the `git` section with `+1 ~1 ?1`; `/rice-set sidebarGit
  off` hides it and `default` brings it back; a non-repo directory never shows it. 140/140 tests.

## Completed: sky particles (rain, petals, leaves, fireflies)

- `lib/particles.ts` (pure, tested in `test/particles.test.ts`): five kinds — snow, rain, petals,
  leaves, fireflies — each a table of glyphs, per-layer speeds (rows per tick at 10 fps), sway
  amplitude, tint over the page background and per-layer visibility; `stepParticles` falls and wraps
  like `stepSnow`, `particleDrift` adds the sine sway, `particleStrength` pulses for glow kinds
  (fireflies), `asParticleKind` falls back to snow.
- `snow.tsx` renders any kind through the same frame read-back layer (still gated by the `snow` /
  `snowChat` switches); per-cell color mixes the kind tint (or the theme muted color for snow) over
  the page background at the particle strength, so fireflies twinkle per cell. The sidebar snow
  (`sidebarsnow.tsx`) stays on the old snow layer.
- Setting `particles` (Home, choice, default `snow`) in the `/rice-settings` menu; `/rice-set
  particles rain` and the `default` reset work through the usual choice parsing.
- Verified in tmux: rain shows blue `|` `/` streaks, petals pink, the reset returns to snow with no
  leftover override; no plugin errors.

## Completed: chiptune sounds opt-in (default sounds restored)

- The user found the chiptune blips too loud and asked for the default sounds back. Changes:
  `lib/settings.ts` `sounds` default `true` → `false` (description "Chiptune blips on done / error /
  permission"); the command override in the shared `settings` storage was cleared with `ctrl+r` in the
  menu; the `"sounds": true` plugin option was removed from the cli.json plugin entry (it outranked the
  default via `resolveSetting`); `audio.ts` `VOLUME` lowered 0.6 → 0.4, then to 0.25 at the user's
  request ("turn it down a bit more"), matching cli.json `attention.volume`.
- The built-in opencode attention sound (`cli.json` → `attention`) is now what plays for done / error /
  permission; cli.json pins `sound: true, volume: 0.25` (0.4 is the documented default; the user asked
  for quieter).
- `/mute` (palette "Rice: toggle sounds") still toggles the chiptune back on; it then comes from the
  command override, not from a default. New test case in `test/settings.test.ts` (default false; option
  or override can enable).
- Verified in tmux: the long-running dev window (hot-reloaded, no restart) shows `Sounds … off` with no
  `•` marker, and a fresh session shows the same; `cli.json` parses; no `plugin operation failed` in the
  log. Running windows pick this up on save/reload without a restart.

## Completed: stars and moon (night sky) animation

- Second home/chat sky animation next to the snow: `lib/stars.ts` (pure, tested in `test/stars.test.ts`):
  `createStars` (count, integer positions, layer 0–2 by share, random phase, rate 0.2–0.6 rad/tick),
  `starBrightness` (sine twinkle), `starStrength` (blends over the page background in
  [MIN_STRENGTH=0.15, 1]), `starChar` (glyph steps up one layer at the sparkle peak, SPARKLE_AT=0.85) and
  `moonRows` (crescent rasterized with half blocks: disk minus a left bite, equal-ish radii so the horns
  point left; a cell is ~2× taller than wide, so vertical distances are measured in half-cell steps).
- `stars.tsx` (`mountStars`, mounted from `tui.tsx`): same frame read-back as `snow.tsx` (stars near glyphs
  or non-page backgrounds are hidden), 45 stars at 8 fps, warm yellow tint (`#ffd94d`-family) over the
  theme base color, moon in cream. The moon sits top-right of the page area: `sidebarRect()` (from
  `lib/snow.ts`) locates the sidebar panel and the moon goes 2 columns left of it, 1 row from the top; it
  is drawn only when all of its cells are free (all-or-nothing), and stars never enter its box.
- Settings: `stars` (Home) and `starsChat` (Chat), both default `false`; `/stars` quick toggle toggles both
  (palette entry "Rice: toggle stars and moon"). Settings menu lists them under Home/Chat.
- Counts are adjustable live: `snowCount` (default 30) and `starsCount` (default 45), both numbers 0–200.
  `lib/snow.ts` `resizeSnow` / `lib/stars.ts` `resizeStars` grow or shrink the lists keeping existing
  positions; the ticks call them every step, so `/rice-set snowCount 120` applies within one frame.
  Verified in tmux at 140×50: glyph counts rose from 14/10 (`+`/`.`) to 41/33 with 150 stars and 120
  flakes; temporary overrides were reset afterwards.
- In-menu adjustment without typing: `settings.tsx` menu actions `ctrl+up` / `ctrl+down` nudge the
  highlighted **number** setting by `NUDGE_STEP` (5) via the pure `nudge()` in `lib/settings.ts` (clamped to
  min/max, tested in `test/settings.test.ts`), then re-open the menu on the same row like `ctrl+r` does.
  `enter` on a number still opens the exact-value prompt. Verified live in a fresh tmux window: Snow count
  30 → `ctrl+up` → 35• → `ctrl+r` → 30 (override cleared).
- Verified in tmux at 140×50: home shows the yellow twinkling stars and the crescent moon top-right
  (star colors/glyphs differ between captures, so the twinkle animates); in chat the moon hides because the
  first message panel reaches the top-right — the all-or-nothing rule working as designed.
- Note: in the chat view the moon is usually hidden (message panels fill the top); on home it is visible.
  If the user wants it in chat too, a free-slot search would be needed — not implemented.

## Completed: moon stays visible in the chat (text-only blocking)

- The user reported the moon "sometimes disappears". Cause: the all-or-nothing check treated **any**
  non-page surface as blocking, so a plain message-bubble background (raised panel, no text) reaching the
  top-right hid the moon — it appeared only when an assistant message or empty page sat at the top.
- Fix in `stars.tsx`: the read-back now builds a second mask `texted` (cells that actually carry a glyph,
  our own excluded) and the moon's clearance check uses that mask instead of `occupied`. Panel and bubble
  backgrounds no longer block it; real text still does. Stars keep avoiding any surface (`occupied`).
- The moon/stars text nodes are transparent over backgrounds, so the crescent sits cleanly on the bubble
  (verified in tmux: moon glyphs over a user bubble show the bubble's own background, no dark notches).
- Verified in tmux at 140×50: chat with a user bubble at the top now shows the moon; home stays 8/8 frames
  with the moon; 141/141 tests.

## Completed: sidebar limits alert for free/Go limits

- The TUI plugin context has **no `context.model`** and `context.location` is `{directory, project}`.
  The selected model must come from `context.data.session.get(sessionID)?.model` (the session
  snapshot), and the model catalog from `context.data.location.model.list(location)`; catalog `cost`
  is an **array** (`[{input,output,cache}]`), not an object. `SideWidgets` now takes `sessionID`.
- Reaching a free (or Go/budget) limit is visible as an `error` on the last assistant message:
  `{type:"provider.free-limit", message, status:429, response:{body}, retryAfterMs}` (also
  `provider.go-limit`, `provider.go-access`, `provider.budget-limit`, `provider.model-budget-limit`).
  `experimental.usage.limits` stays `{data:null}` in this setup, so the error is the only signal.
- `lib/usage.ts`: `isFreeOpencodeModel` now accepts the runtime catalog cost array; added
  `limitAlert(error, now)` (kind + message + `resetsAt = now + retryAfterMs`), `limitAlertLabel` and
  `activeLimitAlert(errors, now)` (newest still-active alert; an alert with a reset time survives a
  model switch until it resets, one without a reset time only counts while it is the newest reply).
  Tested in `test/usage.test.ts`.
- `sidewidgets.tsx`: `limitHit` maps the session's assistant errors through `activeLimitAlert`; when
  set, the limits section shows a red `free limit reached · resets in 2h` line (fallback suppressed).
  Otherwise free Go models show `free Go model · free-tier limit`, and other models show
  `no Console limits · <Provider>` using `location.provider.list()` for the display name.
- Verified in tmux: forced-alert render (`free limit reached · resets in 35m`), forced provider render
  (`no Console limits · Claude Agent`) and the free-model render, all reverted; real state renders
  without plugin errors.
- Reference: the built-in TUI limits dialog (`usage.show`) uses the same idea — its store
  `data.location.usage.limits(loc)` / `.sync(loc)` / `.invalidate(loc)` distinguishes `undefined`
  (loading) from `null` (not signed in), and it renders "No limits apply to <model>." / "Sign in to
  OpenCode Console with /connect …". Its per-model budget helper ignores models whose cost input is 0.

## Completed: accurate sidebar limits fallback for free Go models

- `experimental.usage.limits` returns `{data: null}` without a Console-linked OAuth workspace, even
  when using OpenCode Go free models (`providerID: "opencode"` / `"opencode-go"`, zero cost).
  The old "not signed in to Console" copy wrongly implied Go was unused.
- `lib/usage.ts`: added `isFreeOpencodeModel(model, catalog?)` — true only for provider `opencode` or
  `opencode-go` models whose catalog cost input/output are both 0 (or, without a catalog match,
  ids ending `-free` plus `grok-code` and `big-pickle`). Tested in `test/usage.test.ts`.
- `dashdata.ts`: `UsageLimitsState` gained `pending`; set while the limits request is in flight and
  cleared on resolve/reject/unsupported, so loading doesn't flash the fallback.
- `sidewidgets.tsx`: limits fallback shows the free Go / no-Console wording (see the section above for
  the current copy). Errors still show `limits: …` and in-flight requests show `loading…`.
- Live populated paid Go allowance still cannot be shown here: the stored `opencode-go` API key
  gets 403 `EntitlementError` (`Go subscription has ended`) and no Console account is linked.

## Completed: vscode-pets pet in the sidebar footer

- `lib/pet.ts` (pure, tested in `test/pet.test.ts`): `ACTIONS`, `SPEED`, `createPet`, `stepPet`,
  `throwBall`, `frameOf`, `chooseColor`, `parseCatalog`; behavior: walk, run, idle, lie and swipe with
  weights, bounce at edges, chase a thrown ball, then carry it (`with_ball`) or swipe at it.
- `pets.ts`: `loadCatalog()` fetches the GitHub tree API, caches `~/.cache/opencode-rice/pets/catalog.json`
  for a week, uses stale cache offline; `loadSprites(pet, color, actions)` downloads
  `media/<pet>/<color>_<action>_8fps.gif` from raw.githubusercontent and uses ffmpeg/ffprobe to build
  one-row sprite sheets with alpha (`<action>.png`, `<action>-flip.png`, `<action>.json`). Sprites are
  never committed.
- `pet.tsx`: `PetView` renders `<image>` with per-frame `crop` in a full-width absolute box, 8 fps;
  `mountPet()` prepends to `sidebar.footer` and remounts when pet/color/rows change. Commands:
  `/pet` (no args = picker dialog then color dialog), `/pet <name> [color]`, `/pet off`, `/pet ball`,
  palette "Rice: throw a ball to the pet". Wrong color is validated before saving: toast lists the
  available colors and the first color is used.
- Settings in `lib/settings.ts` (category "Pet"): `pet` (choice, default `dog`, `off` hides),
  `petColor` (text, empty = first color), `petRows` (2–12, default 4); tests in `test/settings.test.ts`.
- Verified in tmux at 140×50: pet walks across the sidebar, renders as blocks, `/pet fox white`,
  invalid `/pet fox purple` toast/fallback, `/pet ball`, `/pet off`, chooser dialogs, `/rice-settings`
  Pet entries, and full-width movement. Snowman and pet both render in `sidebar.footer`.
- Not visually verified: real-pixel rendering in kitty graphics (tmux only shows cells); the user can
  check that in kitty.

## Completed: replace sidebar hardware widget with usage limits + API usage

- `lib/usage.ts` (pure, tested in `test/usage.test.ts`):
  - parses `UsageLimits.Info` from `GET /api/experimental/usage/limits` (`workspace`, Go `rolling` /
    `weekly` / `monthly` meters, Console `budgets`), clamping percentages and tolerating `{location,
    data: null}` or wrapped responses;
  - `topBudgets`, `budgetFill`, `formatReset` (now / Nm / Nh / Nd), `usd`, `periodUsage` (totals from
    `experimental.session.stats`: cost, tokens including cache read/write, steps or prompts as calls).
- `dashdata.ts`: `createDashData` now also caches usage limits (`usage-limits` memory storage, 60s TTL)
  and fetches today, month and year session stats with the local timezone; all shared with `/dash`.
  Hardware hooks remain for the `/dash` page only.
- `sidewidgets.tsx`: removed the hardware rows from the sidebar and added:
  - **limits**: Go rolling 5h / weekly / monthly meters and the fullest 2 Console budgets on cube
    sliders: each slot is a 2-column pseudo-3D cube (bright top half, split base/dark side faces)
    with a white knob cube at the value and dark half-block sockets for the rest of the track; shows
    percent, limit alarm red and reset countdown, or per-endpoint error text if the request fails.
    When the API returns `data: null` the fallback copy is now the accurate free/No-Console wording
    described in the section above.
  - **api**: today and this month cost, token total and requests from session stats, each under a
    full-width cube slider (today's fill is today's share of the month; month is full).
  - `lib/usage.ts`: `sliderSlots` (2-column cubes with 1-column gaps, min 3), `sliderKnob` (clamped
    fill to cube index) and `periodShare` (tokens, then calls), all unit-tested.
  - timer refreshes countdowns and data every 30 seconds (data cached 60 seconds).
- `lib/settings.ts`: `sidebarWidgets` description now "GitHub, sessions, limits, API spend".
- Verified in tmux: sidebar shows `limits` → the no-Console fallback and `api` cube sliders plus
  today/month real stats (`$… · N tok · N req`), no hardware. Populated Go/budget cube rows were
  checked visually with temporary fake limits data and reverted; on this machine `/api/experimental/
  usage/limits` returns `{"data":null}` because no Console workspace is linked. Hardware stays on `/dash`.
- `README.md` and HANDOFF updated; pet credits/per-set licences included in README.

## Completed: sidebar snow independent of the snowman

- The snowman no longer carries its own flakes (`snowman.tsx` passes `[]` to `snowmanLines`).
- New `sidebarsnow.tsx` (`mountSidebarSnow`, mounted from `tui.tsx`): ASCII snow over the **whole
  sidebar panel**. A post-process hook finds the panel rect per frame: `lib/snow.ts` `sidebarRect()`
  scans the frame background for the rightmost run of columns whose bg equals
  `theme.background.raised.base` (`.buffer` RGBA bytes) and covers ≥60% of the height; flakes near
  glyphs (busy cells) are hidden, same frame-read-back technique as `snow.tsx`.
- Setting `sidebarSnow` (category Sidebar, default `true`) + `/sidebar-snow` command and palette
  entry; settings menu gets "Snow in sidebar".
- Verified in tmux at 140×50: flakes fall in the empty sidebar cells, no plugin errors, tests 114/114.

## How to verify visually

- Run opencode in tmux:
  `tmux new-session -d -s rice -x 140 -y 50 -c <dir with a session> "opencode -c"`.
- Capture: `tmux capture-pane -ept rice > shot.ans`.
- Render ANSI→PNG with `/tmp/rice-dev.wuENbm/ansi2png.py shot.ans shot.png` (recreate if /tmp is gone:
  truecolor SGR, JetBrainsMono, `▀▄▌▐█` and quadrant glyphs drawn as rectangles).
- Plugin errors: grep `plugin operation failed` in `~/.local/share/opencode/log/opencode.log`.
- The plugin hot-reloads on save. Background cells at panel ends are drawn by opencode itself.

## Gotchas (opencode v2.6.4 TUI API)

- Plugin API: `@opencode/plugin/tui`; npm `@opencode-ai/plugin` 1.x is the old API.
- Commands must be registered with `context.keymap.layer(() => ({ mode: "global", commands }))` inside a
  mounted slot render (the `app` slot).
- In the long-lived dev tmux window (`rice`), typing a slash command and pressing Enter submitted it as a
  plain message and started a model run (it left junk messages in the test session). Open plugin commands
  through the `ctrl+p` palette or a fresh tmux window instead; `dialog.select` actions bind fine with
  chords like `ctrl+up`, `ctrl+r`.
- `storage.store` setters are async: await them before reading back (see `settings.tsx`).
- `context.storage.memory` keeps cached GitHub/opencode/limits data across slots; `refresh()` is called
  from sidebar widgets and `/dash`, with TTL guards.
- `experimental.usage.limits` is `context.client.experimental.usage.limits({ location })` (OpenAPI
  `GET /api/experimental/usage/limits`, query `location[directory]`). Response is `{location, data}`;
  `data` is `UsageLimits.Info | null`; null means no linked Console workspace for that location.
- `experimental.session.stats` takes `from` (Unix ms), `timezone`, `tools: "none"` and returns
  `{ data: SessionStats.Info }` with `cost`, `steps`, `prompts`, `tokens` (input/output/reasoning/cache).
- Limits alerts come from message data, not an endpoint: the newest assistant message's `error`
  carries `{type:"provider.free-limit"|"provider.go-limit"|"provider.budget-limit", retryAfterMs}`.
  The TUI context has no `context.model`; read the selection via
  `context.data.session.get(sessionID)?.model` and the catalog via
  `context.data.location.model.list(location)` (its `cost` is an array).
- Keep logic in `lib/` pure and tested; UI files only wire it to opencode.
- A Solid `<Show>` function child receives an **accessor to the narrowed `when` value**, not the
  underlying state: with `when={status || pin}` the child reads properties of a string and silently
  stays in the fallback forever. Read state through a memo (`gitStatus`) or `props` directly, and let
  `Show` children only narrow.
- Test session left in `/tmp/rice-dev.wuENbm` ("Ok acknowledgment"); do not commit temp files.
