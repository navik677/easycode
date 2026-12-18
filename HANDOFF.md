# HANDOFF: rice plugin, pets and sidebar usage widgets

Work in: `~/.config/opencode/plugins/rice` (own git repo, branch `main`, never push).
Rules: talk to the user in Ukrainian; code, commits and docs in English; commit after each finished step;
never delete files without asking. Read `README.md` first: it describes every feature, setting and command.

## State

- `npm test` (Node 24, `node --test 'test/*.test.ts'`): 104/104 pass.
- Working tree clean after the final commits.
- opencode here is **v2.6.4** (the API docs and OpenAPI schema were taken from this binary).
- No code edits pending. Pet and sidebar usage tasks are done and verified in tmux.
- The user's persisted settings were preserved/restored:
  `anim=off`, `gif=~/Pictures/rin.gif`, `snowman=off`, `pet=off`, `petRows=2`, `sounds` override,
  `walTransparent` override, etc. The temporary `petColor` command override was cleared again.
  Do not run `/rice-set reset`.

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
  - **limits**: Go rolling 5h / weekly / monthly meters with bar, percent, limit color and reset
    countdown, plus the fullest 2 Console budgets (`spent/limit`); shows "not signed in to Console" when
    the API returns `data: null`, per-endpoint error text if the request fails, or "loading…" first.
  - **api**: today and this month cost, token total and step/call count from session stats.
  - timer refreshes countdowns and data every 30 seconds (data cached 60 seconds).
- `lib/settings.ts`: `sidebarWidgets` description now "GitHub, sessions, limits, API spend".
- Verified in tmux: sidebar shows `limits` → "not signed in to Console" and `api` → today/month real
  stats (e.g. today `$0 · 10.9M tok · 215 calls`, month `$0 · 62.1M tok · 960 calls`), no hardware.
  On this machine the limits endpoint returns `{"data":null}` because no Console workspace is linked;
  populated Go/budget rendering is covered by unit tests. Hardware is still on `/dash`.
- `README.md` and HANDOFF updated; pet credits/per-set licences included in README.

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
- `storage.store` setters are async: await them before reading back (see `settings.tsx`).
- `context.storage.memory` keeps cached GitHub/opencode/limits data across slots; `refresh()` is called
  from sidebar widgets and `/dash`, with TTL guards.
- `experimental.usage.limits` is `context.client.experimental.usage.limits({ location })` (OpenAPI
  `GET /api/experimental/usage/limits`, query `location[directory]`). Response is `{location, data}`;
  `data` is `UsageLimits.Info | null`; null means no linked Console workspace for that location.
- `experimental.session.stats` takes `from` (Unix ms), `timezone`, `tools: "none"` and returns
  `{ data: SessionStats.Info }` with `cost`, `steps`, `prompts`, `tokens` (input/output/reasoning/cache).
- Keep logic in `lib/` pure and tested; UI files only wire it to opencode.
- Test session left in `/tmp/rice-dev.wuENbm` ("Ok acknowledgment"); do not commit temp files.
