# rice

A TUI plugin that rices **opencode v2.5.1**: snow on the home screen and in the chat, a GIF or pipes
animation in the sidebar, a waving snowman, live GitHub / session / hardware widgets, a dashboard page,
an animated agent mood, chiptune sounds and a theme that follows your wal colors. Everything can be
switched on and off from inside opencode.

It is a local plugin: opencode finds it in `~/.config/opencode/plugins/rice/` and reloads it on every save.

## Contents

- [What you get](#what-you-get)
- [Requirements](#requirements)
- [Install](#install)
- [Configure](#configure)
  - [From inside opencode](#from-inside-opencode)
  - [In cli.json](#in-clijson)
  - [All settings](#all-settings)
- [Commands](#commands)
- [How it works](#how-it-works)
- [Troubleshooting](#troubleshooting)
- [Project layout](#project-layout)
- [Development](#development)

## What you get

**Home screen**
- The native opencode logo, untouched.
- A rotating, typed quote in the footer.
- Sparse ASCII snow: 30 flakes (`·` `.` `*`) at three speeds, in a muted color from the theme, 10 fps.
  Flakes never land on or right next to text or panels, so the logo, the prompt and any popup stay clean.
  The animation pauses when you leave the screen.

**Chat**
- The same snow in the empty parts of the chat. It skips messages, the prompt and the sidebar: any cell
  whose background is not the page background counts as taken.
- Under the prompt: an animated agent mood (`chillin`, `thinking`, `typing`, `tooling`, `(╯°□°)╯`) and a clock.
- Sounds when a run finishes, fails or asks for permission. They play only in the window that shows the
  session, and "done" waits until subagents have finished too.

**Sidebar**
- On top: a pipes.sh-style animation or your GIF. In kitty the GIF is drawn in real pixels.
- `ctx` (context fill), `speed` (tok/s of the last reply) and `pc` (ping to your model server).
- Widgets:
  - **github**: contribution heatmap, yearly total, streak, the 2 latest commits;
  - **opencode**: sessions over 14 days, today, streak, sessions, prompts, tokens;
  - **hardware**: CPU graph and temperature, RAM, GPU clock, battery.
- At the bottom: a waving, blinking snowman with a little snowfall.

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
| everything | opencode **v2.5.1** (TUI plugin API `@opencode/plugin/tui`) |
| GIF conversion, sound files | `ffmpeg` (with `libopenh264` or `libx264` for real-pixel GIFs) |
| real-pixel GIFs | kitty (or a terminal with sixel); elsewhere the GIF falls back to blocks |
| sounds | `pw-play` (PipeWire) |
| GitHub widgets | `gh`, logged in (`gh auth login`) |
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

**Quick toggles:** `/snow` (home and chat together), `/snowman`, `/mute` (sounds), `/anim` (cycles
`pipes → gif → off`).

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
| Home | `quotes` | `true` | typed quote in the home footer |
| Chat | `snowChat` | `true` | snow between chat messages |
| Chat | `status` | `true` | agent mood and clock under the prompt |
| Chat | `sounds` | `true` | done / error / permission sounds |
| Sidebar | `anim` | `gif` if `gif` is set, else `pipes` | top animation: `pipes`, `gif` or `off` |
| Sidebar | `gif` | empty (bundled demo) | path of the sidebar GIF; any file ffmpeg reads, `~` allowed |
| Sidebar | `gifHires` | `true` | play the GIF with the native video player (real pixels in kitty) |
| Sidebar | `gifRows` | `10` (3–40) | GIF height in rows |
| Sidebar | `gifCols` | `36` (8–120) | width of the half-block fallback |
| Sidebar | `gifFps` | `15` (1–60) | GIF frame rate |
| Sidebar | `sidebarStats` | `true` | ctx bar, tok/s and ping to the model server |
| Sidebar | `sidebarWidgets` | `true` | github / opencode / hardware widgets |
| Sidebar | `snowman` | `true` | snowman at the bottom of the sidebar |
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
| `/snowman` | palette | toggle the snowman |
| `/mute` | `/sounds`, palette | toggle sounds |

All of them are in the command palette (`ctrl+p`) under "Rice".

## How it works

- **Snow.** Flakes are ordinary text nodes in opencode's `app` layer. A post-process hook reads each composed
  frame, at most once per snow step, to find cells that hold text or a non-page background. A flake within
  2 columns or 1 row of such a cell is hidden for that step. That is how it stays off the logo, the prompt,
  messages, the sidebar and menus without knowing where any of them are.
- **GIF.** With `gifHires` on, the GIF is converted once to H.264 and played by opentui's video element:
  kitty graphics in kitty, sixel where supported, 2×2 blocks elsewhere. Without it, or if that fails, the GIF
  is converted to half-block frames (`script/gif2frames.sh`). Both caches live in `~/.cache/opencode-rice/`
  and are rebuilt when the file or the size settings change.
- **Theme.** `walsync.ts` reads `~/.cache/wal/colors.json`, or else `~/.config/kitty/wal-colors.conf`, and
  writes `theme/rice.json` atomically. It watches both folders and rewrites the theme on change. With
  neither source present, it uses `theme/rice-neon.json`.
- **GitHub.** `gh api graphql` for the contribution calendar and `gh api search/commits` for recent
  commits, cached for 15 minutes. **opencode stats** come from the opencode service and are cached for
  1 minute. **Hardware** is read from `/proc`, `/sys` and `sensors -j`, and only while it is on screen.
- **Sounds.** opencode sends every event to every open window, so a sound plays only in the window that
  shows that session.

## Troubleshooting

| Problem | Fix |
|---|---|
| Nothing from the plugin shows up | Look for `plugin operation failed` in `~/.local/share/opencode/log/opencode.log`. |
| GIF is blocky | Real pixels need kitty (or sixel) and `gifHires` on. Inside tmux it is always blocks. |
| GIF says `converting gif…` for a long time | Big GIFs take a few seconds the first time; after that the cache is used. |
| GIF shows an error | Check the path (`/rice-set gif …`) and that `ffmpeg` is installed. |
| `gh:` error in the widgets | Run `gh auth login`. |
| No temperatures | Install lm_sensors (`sensors -j` must work). |
| GPU or battery missing | The paths are for an Intel GPU (`/sys/class/drm/card1`) and `BAT1`. Other machines may need them changed in `dashdata.ts`. |
| No sound | `pw-play` must exist, and `sounds` must be on (`/mute` toggles it). |
| Theme does not follow wal | Make sure one of the two wal sources exists, and the theme is set to `rice`. |
| Everything is weird after experiments | `/rice-set reset` returns to `cli.json` and the defaults. |

## Project layout

```text
tui.tsx            entry: creates settings, mounts every feature
settings.tsx       live settings store, /rice-settings menu, /rice-set and quick toggles
snow.tsx           snow on home and in chat (text nodes + frame read-back)
snowman.tsx        sidebar footer snowman
sidebar.tsx        sidebar: animation, ctx / speed / ping, widgets
anim.tsx           pipes, half-block GIF, native video GIF
sidewidgets.tsx    compact github / opencode / hardware widgets
stats.tsx          /dash dashboard page
dashdata.ts        shared cached data (gh, opencode stats) and hardware sampling
status.tsx         mood and clock under the prompt
banner.tsx         typed quote in the home footer
audio.ts           sounds
walsync.ts         wal → theme/rice.json
lib/               pure logic, all unit-tested (settings, snow, snowman, pipes, github, hw, wal, …)
test/              node:test suites for lib/
script/            gif2frames.sh, make-sounds.sh
media/             bundled demo GIF and its frames
sounds/            done / error / permission .wav
theme/             rice.json (generated, git-ignored), rice-neon.json (fallback)
DESIGN.md, PLAN.md original design and implementation plan
```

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
