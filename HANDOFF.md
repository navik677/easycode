# HANDOFF: rice plugin, pets feature in progress

Work in: `~/.config/opencode/plugins/rice` (own git repo, branch `rice-plan`, never push).
Rules: talk to the user in Ukrainian; code, commits and docs in English; commit after each finished step;
never delete files without asking. Read `README.md` first: it describes every feature, setting and command.

## State

- `npm test` (Node 24, `node --test 'test/*.test.ts'`): 97/97 pass.
- Everything up to the README rewrite is committed.
- The pets feature is committed as WIP, see below.

## Task in progress: vscode-pets integration

The user asked to "install or integrate https://github.com/tonybaloney/vscode-pets into opencode".
A VS Code extension cannot run in opencode, so this is an integration: a pet sprite from that repo walks
in the sidebar footer, like in VS Code.

### Done

- `lib/pet.ts` (pure, tested in `test/pet.test.ts`):
  - `ACTIONS`, `SPEED`;
  - `createPet`, `stepPet`, `throwBall`, `frameOf`, `parseCatalog`;
  - behavior: walk, run, idle, lie and swipe with weights, bounce at the edges, chase a thrown ball, then carry it (`with_ball`) or swipe at it.
- `pets.ts` (IO):
  - `loadCatalog()` fetches the GitHub tree API; cache `~/.cache/opencode-rice/pets/catalog.json`, 1 week, stale cache used when offline;
  - `loadSprites(pet, color, actions)` downloads `media/<pet>/<color>_<action>_8fps.gif` from raw.githubusercontent;
  - ffmpeg builds two one-row sprite sheets with alpha (`<action>.png` and `<action>-flip.png`, each frame mirrored in place, pet facing left);
  - ffprobe writes `<action>.json` with `{frames, fw, fh}`.
  - Sprites face right by default.
  - Sprites are never committed to the plugin: the cat author asked not to redistribute, and the dog is CC BY-ND.
- `pet.tsx`:
  - `PetView`: an `<image>` with `crop` moved per frame at 8 fps, inside an absolute box at `left = x`, plus a `●` ball;
  - `mountPet()`: `prepend: "sidebar.footer"`, remounted via a keyed `Show` when pet, color or rows change;
  - commands: `/pet` (no args = pick from a dialog, then a color), `/pet <name> [color]`, `/pet off`, `/pet ball`, and palette "Rice: throw a ball to the pet".
- Settings in `lib/settings.ts`, category "Pet":
  - `pet` (choice, default `dog`, `off` hides it);
  - `petColor` (text, empty = first color);
  - `petRows` (2–12, default 4);
  - test added in `test/settings.test.ts`.
- Wired in `tui.tsx` (`mountPet(context, settings)`).

### Verified

- In tmux at 140×50: the akita dog renders in the sidebar footer as blocks, and frames change.
- CPU is about 5%.

### Open problems: start here

1. **The pet does not move.**
   - Its x stayed at about 4–15 for about 10 s.
   - On the screenshot, the pet's box looked only about 16 columns wide instead of the full sidebar.
   - Suspicion: `width()` from `onSizeChange` in `PetView` is the box's own width, and the box has only absolute children, so it may shrink in the footer column. Then `room.width ≈ petWidth`, and `maxX` is about 0.
   - Check by logging `width()`, or try `flexGrow={1}`/`alignSelf="stretch"`, or measure a parent with full width.
   - The snowman, also in `sidebar.footer`, gets the full width because its text rows have content.
2. Not yet tested:
   - `/pet fox white`, `/pet ball`, `/pet off`;
   - the pet chooser dialog;
   - `/rice-settings` entries for the pet;
   - what happens with a wrong color: a toast should list the colors, and the first color should be used.
3. Not yet seen in kitty (real pixels): the user has to look.
   - Pixel art may come out blurry: `<image>` has no resize-kernel option.
4. The order of the pet against the snowman in `sidebar.footer` is unchecked (both use `prepend`).
5. After it works:
   - add a "Pet" section to README (feature list, settings table, commands, troubleshooting, project layout);
   - credit vscode-pets and note the per-set licences;
   - commit.

## How to verify visually

- Run opencode in tmux:
  `tmux new-session -d -s rice -x 140 -y 50 -c <dir with a session> "opencode -c"`.
- Capture the screen with `tmux capture-pane -ept rice > shot.ans`.
- Render it with an ANSI→PNG script and look at the image.
  - A script existed at `/tmp/rice-dev.wuENbm/ansi2png.py`; /tmp may be gone, if so rewrite it.
  - What it does: truecolor SGR, JetBrainsMono, `▀▄▌▐█` and quadrant glyphs drawn as rectangles.
- Plugin errors: grep `plugin operation failed` in `~/.local/share/opencode/log/opencode.log`.
- The plugin hot-reloads on save.

## Gotchas (opencode v2.5.1 TUI API)

- Plugin API: `@opencode/plugin/tui`. The npm `@opencode-ai/plugin` 1.x is the old API.
  - The source at tag v2.5.1 is the reference for slots, the context and dialogs.
- Commands must be registered with `context.keymap.layer(() => ({ mode: "global", commands }))` inside a mounted slot render (the `app` slot).
- `storage.store` setters are async: await them before reading back (see `settings.tsx`).
- The user's own settings, stored by command, are shared with their live opencode.
  - Right now `anim` and `snowman` are off; the user set that. Do not reset the user's settings.
- Background cells at the end of panel rows are drawn by opencode itself, not by the plugin. Screenshots that skip trailing blanks can make them look like bars.

## Cleanup left by the previous agent

- A test session "say ok" was created in `/tmp/rice-dev.wuENbm`.
