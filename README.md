# rice

A TUI plugin that rices **opencode v2.6.4**: snow on the home screen and in the chat, twinkling yellow
stars with a crescent moon, a GIF or pipes animation in the sidebar, a git branch widget, a waving
snowman, a walking pet, live GitHub / session / usage / API widgets, a dashboard page, an animated agent
mood, chiptune sounds and a theme that follows your wal colors. Everything can be switched on and off
from inside opencode.

It is a local plugin: opencode finds it in `~/.config/opencode/plugins/rice/` and reloads it on every save.

| Home | Chat |
|---|---|
| ![Home screen with stars and the crescent moon](media/screenshot-home.jpg) | ![Chat with the sidebar widgets and the git widget](media/screenshot-chat.jpg) |

## Contents

- [What you get](#what-you-get)
- [Requirements](#requirements)
- [Install](#install)
- [Configure](#configure)
  - [From inside opencode](#from-inside-opencode)
  - [In cli.json](#in-clijson)
  - [All settings](#all-settings)
- [Commands](#commands)
- [Pet](#pet)
- [How it works](#how-it-works)
- [Troubleshooting](#troubleshooting)
- [Project layout](#project-layout)
- [Credits](#credits)
- [Development](#development)

## What you get

**Home screen**
- The native opencode logo, untouched.
- A rotating, typed quote in the footer.
- Sparse ASCII snow: 30 flakes (`·` `.` `*`) at three speeds, in a muted color from the theme, 10 fps;
  `snowCount` (0–200) sets how many. Flakes never land on or right next to text or panels, so the logo, the
  prompt and any popup stay clean. The animation pauses when you leave the screen.
- Or a night sky instead: 45 yellow stars (`·` `*` `+`, count via `starsCount` 0–200) that twinkle and
  sparkle one glyph brighter at the peak of each cycle, plus a cream crescent moon rasterized from half
  blocks in the top-right corner of the page area (left of the sidebar when it is open). The moon is drawn
  whole or not at all, so it never covers the logo, the prompt or a popup; in the chat it only yields to
  real text, so a plain message bubble or panel background no longer makes it vanish. Off by default:
  `/stars` turns it on.

**Chat**
- The same snow in the empty parts of the chat. It skips messages, the prompt and the sidebar: any cell
  whose background is not the page background counts as taken.
- The same stars and moon, between the messages (`starsChat`).
- Under the prompt: an animated agent mood (`chillin`, `thinking`, `typing`, `tooling`, `(╯°□°)╯`) and a clock.
- Sounds when a run finishes, fails or asks for permission. They play only in the window that shows the
  session, and "done" waits until subagents have finished too.

**Sidebar**
- On top: a pipes.sh-style animation or your GIF. In kitty the GIF is drawn in real pixels.
- `ctx` (context fill), `speed` (tok/s of the last reply) and `pc` (ping to your model server).
- **git**: the branch of the current repo with `↑n` / `↓n` ahead-behind and the change counts
  (`+n` staged, `~n` unstaged, `?n new`, or `clean`); hidden outside a repo. `gitDir` pins any repo
  (`sidebarGit` toggles the section).
- Widgets:
  - **github**: contribution heatmap, yearly total, streak, the 2 latest commits;
  - **opencode**: sessions over 14 days, today, streak, sessions, prompts, tokens;
  - **limits**: OpenCode Go rolling 5h / weekly / monthly usage and the fullest Console budgets on
    3D cube sliders with reset countdowns. Without a linked Console workspace the fallback names the
    situation: `free Go model · free-tier limit` for a free OpenCode model, or
    `no Console limits · <Provider>` for any other model. If a reply hit a limit
    (`provider.free-limit`, `provider.go-limit`, `provider.budget-limit`), a red
    `free limit reached · resets in 2h` line is shown instead, using the error's `retryAfterMs` for
    the countdown; it stays (and ticks down) even after switching to another model until it resets;
  - **api**: today's and this month's API cost, tokens and calls, with a cube slider under each period
    showing today's share of the month.
- At the bottom: a waving, blinking snowman, a vscode-pets pet that walks,
  idles and chases a thrown ball (dog by default; `/pet off` hides it), and independent snowflakes
  falling over the whole sidebar panel (`/sidebar-snow`).

**Dashboard: `/dash` (or `/rice`)**

A full page with the same data in more detail:
- **GitHub**: 26-week heatmap and 6 latest commits;
- **opencode**: per-day histogram, active days, top tools of the current session;
- **hardware**: live CPU, temperatures, RAM, GPU, battery, load average and NVMe temperature.

`esc` goes back.

**Theme `rice`**

Generated from your wal colors on every start, and again whenever the scheme changes. The background is
transparent by default. Menus are always opaque, so nothing shows through popups.

## Requirements

| Needed for | Tool |
|---|---|
| everything | opencode **v2.6.4** (TUI plugin API `@opencode/plugin/tui`) |
| GIF conversion, sound files | `ffmpeg` (with `libopenh264` or `libx264` for real-pixel GIFs) |
| real-pixel GIFs | kitty (or a terminal with sixel); elsewhere the GIF falls back to blocks |
| sounds | `pw-play` (PipeWire) |
| GitHub widgets | `gh`, logged in (`gh auth login`) |
| pet | network access to GitHub and `ffmpeg` / `ffprobe`; sprites are cached in `~/.cache/opencode-rice/pets` |
| CPU / NVMe temperature | `sensors` from lm_sensors |
| wal theme | pywal (`~/.cache/wal/colors.json`) or kitty `~/.config/kitty/wal-colors.conf` |
| tests, half-block GIF conversion | Node 24+ |

Missing tools only switch off the parts that need them. For example, without `gh` the github widget
shows the error instead of the heatmap.

## Install

1. Put the folder at `~/.config/opencode/plugins/rice/`. opencode discovers it on its own.
2. Optional: add an entry to `~/.config/opencode/cli.json` to set options (see [In cli.json](#in-clijson)).
3. Optional: use the theme. Link it into the themes folder once:
   ```sh
   ln -s ~/.config/opencode/plugins/rice/theme/rice.json ~/.config/opencode/themes/rice.json
   ```
   Then pick `rice` in the theme settings, or set `"theme": { "name": "rice" }` in `cli.json`.
4. Optional: turn on desktop notifications. opencode has them built in:
   `"attention": { "notifications": true }` in `cli.json`.

## Configure

Each setting is looked up in this order:

1. **a value set by a command** (stored by opencode, survives restarts, shared by every open opencode window);
2. otherwise the plugin's **`options` in `cli.json`**;
3. otherwise the **default**.

So `cli.json` holds your base setup, and commands override it on the fly. `/rice-set reset` drops every
override and goes back to `cli.json`. Every change applies immediately, with no restart.

### From inside opencode

**Menu: `/rice-settings`** (or `ctrl+p` → "Rice: settings")
- Settings are grouped by section, with the current value on the right. Type to search.
- `enter` on a switch toggles it. On "Animation" it opens a list. On numbers and paths it asks for a value.
- On a number (`snowCount`, `starsCount`, GIF size…) `ctrl+up` / `ctrl+down` adjusts it by 5 right in the
  list, no typing; `enter` still asks for an exact value.
- `ctrl+r` resets the highlighted setting to `cli.json` or the default.
- `•` next to a value means it was set by a command.

**One line: `/rice-set`**

```text
/rice-set snow off                turn the home snow off
/rice-set gif ~/Pictures/rin.gif  use your GIF in the sidebar
/rice-set gif none                back to the bundled demo GIF
/rice-set gifRows 14              taller GIF
/rice-set anim pipes              pipes instead of the GIF (pipes / gif / off)
/rice-set snowChat                no value: toggle it (or ask, for numbers and text)
/rice-set gifRows default         forget the command value for one setting
/rice-set list                    show all values and where each comes from
/rice-set reset                   forget all command values
```

Setting names ignore case, `-` and `_`, so `snow-chat`, `snow_chat` and `snowChat` all work.
- Switches take `on` / `off` / `toggle` (also `yes`, `no`, `true`, `false`, `1`, `0`).
- Numbers are checked against their range: `/rice-set gifFps 999` answers with `gifFps: must be 1–60`.
- Text takes `none` to clear it.

**Quick toggles:** `/snow` (home and chat together), `/stars` (stars and moon on home and in chat),
`/snowman`, `/sidebar-snow`, `/mute` (sounds), `/anim` (cycles `pipes → gif → off`).

### In cli.json

The same names go into the plugin entry of `~/.config/opencode/cli.json`:

```json
{
  "plugins": [
    {
      "package": "./plugins/rice",
      "options": {
        "gif": "~/Pictures/rin.gif",
        "gifRows": 10,
        "gifFps": 20,
        "snowChat": true,
        "sounds": true
      }
    }
  ]
}
```

opencode reloads the plugin when the file is saved. A value of the wrong type (for example
`"gifFps": "fast"`) is ignored, and the default is used instead.

### All settings

| Section | Name | Default | What it controls |
|---|---|---|---|
| Home | `snow` | `true` | snow on the home screen |
| Home | `snowCount` | `30` (0–200) | flakes on home and in chat |
| Home | `particles` | `snow` | sky on home and in chat: snow, rain, petals, leaves or fireflies |
| Home | `stars` | `false` | twinkling yellow stars and a crescent moon on the home screen |
| Home | `starsCount` | `45` (0–200) | stars in the night sky |
| Home | `quotes` | `true` | typed quote in the home footer |
| Chat | `snowChat` | `true` | snow between chat messages |
| Chat | `starsChat` | `false` | stars and moon between chat messages |
| Chat | `status` | `true` | agent mood and clock under the prompt |
| Chat | `sounds` | `false` | chiptune blips on done / error / permission (opt-in) |
| Sidebar | `anim` | `gif` if `gif` is set, else `pipes` | top animation: `pipes`, `gif` or `off` |
| Sidebar | `gif` | empty (bundled demo) | path of the sidebar GIF; any file ffmpeg reads, `~` allowed |
| Sidebar | `gifHires` | `true` | play the GIF with the native video player (real pixels in kitty) |
| Sidebar | `gifRows` | `10` (3–40) | GIF height in rows |
| Sidebar | `gifCols` | `36` (8–120) | width of the half-block fallback |
| Sidebar | `gifFps` | `15` (1–60) | GIF frame rate |
| Sidebar | `sidebarStats` | `true` | ctx bar, tok/s and ping to the model server |
| Sidebar | `sidebarWidgets` | `true` | github / opencode / limits / api usage widgets |
| Sidebar | `sidebarGit` | `true` | git branch, ahead/behind and changes of the current repo |
| Sidebar | `gitDir` | empty (session dir) | pinned repo path (`~` allowed) the git widget follows |
| Sidebar | `snowman` | `true` | snowman at the bottom of the sidebar |
| Sidebar | `sidebarSnow` | `true` | snowflakes falling over the whole sidebar panel |
| Pet | `pet` | `dog` | vscode-pets sprite; `off` hides it |
| Pet | `petColor` | empty (first color of the set) | e.g. `akita`, `brown`, `white` |
| Pet | `petRows` | `4` (2–12) | pet height in rows |
| Theme | `walTransparent` | `true` | transparent background in the `rice` theme |
| Connection | `strataURL` | built-in | OpenAI-compatible base URL that `pc` pings (`<url>/models`) |

## Commands

| Command | Also | Does |
|---|---|---|
| `/rice-settings` | `/rice-config`, palette | settings menu |
| `/rice-set …` | | change one setting (see above) |
| `/dash` | `/rice`, palette | dashboard page |
| `/anim` | palette | cycle the sidebar animation |
| `/snow` | palette | toggle snow on home and in chat |
| `/stars` | palette | toggle the stars and moon on home and in chat |
| `/snowman` | palette | toggle the snowman |
| `/sidebar-snow` | palette | toggle snow over the sidebar panel |
| `/mute` | `/sounds`, palette | toggle sounds |
| `/pet` | palette "Rice: pick a pet" | pick a pet and color; `/pet <name> [color]` changes it, `/pet off` hides it |
| `/pet ball` | palette "Rice: throw a ball to the pet" | throw a ball (`/pet ball` works too) |

All of them are in the command palette (`ctrl+p`) under "Rice".

## Pet

The pet is a sprite set from [vscode-pets](https://github.com/tonybaloney/vscode-pets) in the sidebar
footer. It walks, runs, idles, lies down and chases a ball across the full sidebar width.

- `/pet` opens a pet picker, then a color picker for that pet.
- `/pet fox white` picks a pet and color directly. An unknown color shows the available colors in a
  toast and falls back to the first one.
- `/pet ball` (or the palette command) throws a ball; `/pet off` hides the pet.
- `petColor` empty uses the first color in the set; `petRows` changes its size.

Sprites are downloaded from the vscode-pets repository on first use and converted with `ffmpeg` into
cached sprite sheets under `~/.cache/opencode-rice/pets/`. The catalog is cached for a week and used
stale when GitHub is unreachable. Nothing from the pet sets is distributed with this plugin.

## How it works

- **Snow.** Flakes are ordinary text nodes in opencode's `app` layer. A post-process hook reads each composed
  frame, at most once per snow step, to find cells that hold text or a non-page background. A flake within
  2 columns or 1 row of such a cell is hidden for that step. That is how it stays off the logo, the prompt,
  messages, the sidebar and menus without knowing where any of them are.
- **Stars and moon.** The same frame read-back hides stars near text and panels; each star twinkles on its own
  sine (its glyph steps up one layer at the peak) in a warm yellow mixed over the page background. The moon's
  home is the top-right of the page area: `sidebarRect()` from the snow logic locates the sidebar panel, and
  the moon sits just left of it (or at the screen edge when the sidebar is hidden). It is drawn whole or not
  at all, so a half-covered moon never appears; it only yields to real text, so a plain message bubble or
  panel background does not make it vanish in the chat.
- **GIF.** With `gifHires` on, the GIF is converted once to H.264 and played by opentui's video element:
  kitty graphics in kitty, sixel where supported, 2×2 blocks elsewhere. Without it, or if that fails, the GIF
  is converted to half-block frames (`script/gif2frames.sh`). Both caches live in `~/.cache/opencode-rice/`
  and are rebuilt when the file or the size settings change.
- **Theme.** `walsync.ts` reads `~/.cache/wal/colors.json`, or else `~/.config/kitty/wal-colors.conf`, and
  writes `theme/rice.json` atomically. It watches both folders and rewrites the theme on change. With
  neither source present, it uses `theme/rice-neon.json`.
- **GitHub and opencode data.** `gh api graphql` fetches the contribution calendar and commits, cached
  for 15 minutes. **opencode stats** (`experimental.session.stats`) are cached for 1 minute and feed
  both the sidebar and `/dash`; the **usage limits** endpoint
  (`experimental.usage.limits`) is cached for 1 minute and gives OpenCode Go meters and Console budgets,
  or `null` when the current location has no linked Console workspace. The sidebar checks these every
  30 seconds. **Hardware** stays on `/dash` and is read from `/proc`, `/sys` and `sensors -j` only
  while it is on screen.
- **Pet.** Sprites are fetched as GIFs from the vscode-pets repository, converted to one-row PNG sprite
  sheets with ffmpeg and written to `~/.cache/opencode-rice/pets/`. The animation runs at 8 fps and
  updates the pet's position each frame; the ball is a thrown target the pet chases and then carries.
- **Particles.** `particles` switches the home and chat sky between snow, rain, petals, leaves and
  fireflies (`lib/particles.ts`): one engine, different glyphs, speed, sway and tint over the page
  background; fireflies pulse like stars. The sidebar snow stays snow.
- **Git widget.** The sidebar shows the session directory's branch, `↑n` / `↓n` ahead-behind and the
  change counts (`+n` staged, `~n` unstaged, `?n new`, or `clean`); outside a git repo the section
  hides itself. `sidebarGit` toggles it. A pinned `gitDir` overrides the session directory (`~` is
  expanded); if the pinned path is not a repo the section says `no repo: <path>` instead of hiding.
- **Sounds.** The plugin chiptune is opt-in (`sounds` is off by default) because opencode's own
  attention sound (`cli.json` → `attention`, on by default) already covers done / error / permission.
  When you turn the chiptune on it plays at the same level as `attention.volume` (`audio.ts` `VOLUME`,
  keep the two in sync). opencode sends every event to every open window, so a sound plays only in the
  window that shows that session.

## Troubleshooting

| Problem | Fix |
|---|---|
| Nothing from the plugin shows up | Look for `plugin operation failed` in `~/.local/share/opencode/log/opencode.log`. |
| GIF is blocky | Real pixels need kitty (or sixel) and `gifHires` on. Inside tmux it is always blocks. |
| GIF says `converting gif…` for a long time | Big GIFs take a few seconds the first time; after that the cache is used. |
| GIF shows an error | Check the path (`/rice-set gif …`) and that `ffmpeg` is installed. |
| `gh:` error in the widgets | Run `gh auth login`. |
| Limits shows "no Console limits · …" or "free Go model · free-tier limit" | This location has no linked opencode Console workspace (an API-key / free-model setup), and no usage-limit API is exposed for that provider. Free OpenCode Go models still have a free-tier rate limit that only appears as a `provider.free-limit` error once hit; the sidebar then shows `free limit reached · resets in …` and keeps it until it resets. `api` still shows local session totals. |
| Pet stays on "fetching …" or shows an error | Check network access to GitHub and that `ffmpeg` and `ffprobe` are installed. Cached sprites live in `~/.cache/opencode-rice/pets`. |
| No temperatures | Install lm_sensors (`sensors -j` must work). |
| GPU or battery missing | The paths are for an Intel GPU (`/sys/class/drm/card1`) and `BAT1`. Other machines may need them changed in `dashdata.ts`. |
| No sound | The chiptune needs `pw-play` and `sounds` on (`/mute` toggles it); the built-in attention sound is configured in `cli.json` under `attention` (`sound`, `volume`). |
| Theme does not follow wal | Make sure one of the two wal sources exists, and the theme is set to `rice`. |
| Everything is weird after experiments | `/rice-set reset` returns to `cli.json` and the defaults. |

## Project layout

```text
tui.tsx            entry: creates settings, mounts every feature
settings.tsx       live settings store, /rice-settings menu, /rice-set and quick toggles
snow.tsx           sky particles on home and in chat (text nodes + frame read-back)
stars.tsx          twinkling yellow stars and a crescent moon, same read-back technique
snowman.tsx        sidebar footer snowman
sidebarsnow.tsx    snowflakes over the whole sidebar panel (frame read-back finds the panel rect)
sidebar.tsx        sidebar: animation, ctx / speed / ping, widgets
anim.tsx           pipes, half-block GIF, native video GIF
sidewidgets.tsx    compact github / opencode / limits / api usage widgets
stats.tsx          /dash dashboard page (including hardware)
dashdata.ts        shared cached gh / opencode stats / usage limits, dashboard hardware sampling
pet.tsx            sidebar footer pet view, /pet commands and ball action
pets.ts            vscode-pets catalog and sprite download / ffmpeg sprite-sheet cache
status.tsx         mood and clock under the prompt
banner.tsx         typed quote in the home footer
audio.ts           sounds
walsync.ts         wal → theme/rice.json
lib/               pure logic, all unit-tested (settings, snow, particles, snowman, pipes, github, hw, pet, usage, …)
test/              node:test suites for lib/
script/            gif2frames.sh, make-sounds.sh
media/             bundled demo GIF and its frames
sounds/            done / error / permission .wav
theme/             rice.json (generated, git-ignored), rice-neon.json (fallback)
DESIGN.md, PLAN.md original design and implementation plan
```

## Credits

- Pet sprites and animations come from [vscode-pets](https://github.com/tonybaloney/vscode-pets). The
  extension is MIT-licensed, and individual sprite sets carry their own licences (for example, the dog
  set is CC BY-ND 4.0). Sprites are downloaded on demand and are not redistributed with this plugin.

## Development

```sh
npm test                                   # node --test 'test/*.test.ts' (Node 24, native TS)
script/make-sounds.sh                      # regenerate sounds/*.wav with ffmpeg
script/gif2frames.sh in.gif 36 10 15 80    # half-block frames by hand: cols rows fps max-frames [out]
```

- The opencode plugin API used here is the v2.5.1 TUI one: `Plugin.define({ id, setup })`, slots
  (`app`, `home.footer.status`, `prompt.footer.status`, `sidebar.content`, `sidebar.footer`), and commands
  through `keymap.layer` inside a mounted slot.
- The npm package `@opencode-ai/plugin` 1.x is the old API and does not apply.
- Keep logic in `lib/` pure and tested. UI files only wire it to opencode.
