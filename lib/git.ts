/**
 * Parser for `git status --porcelain -b` (v1 porcelain), used by the sidebar git widget.
 * Pure: the TUI spawns git and hands its stdout here.
 */

export type GitStatus = {
  /** Branch name, or null on a detached HEAD. */
  branch: string | null
  detached: boolean
  upstream: string | null
  ahead: number
  behind: number
  staged: number
  unstaged: number
  untracked: number
}

/** Expand a leading `~` to `home`; other paths are returned as-is. */
export function expandHome(p: string, home: string): string {
  if (p === "~") return home
  return p.startsWith("~/") ? home + p.slice(1) : p
}

/** True when the working tree has anything to show: staged, unstaged or untracked changes. */
export function gitDirty(s: GitStatus): boolean {
  return s.staged + s.unstaged + s.untracked > 0
}

export function parseGitStatus(stdout: string): GitStatus | undefined {
  let head: Omit<GitStatus, "staged" | "unstaged" | "untracked"> | undefined
  let staged = 0
  let unstaged = 0
  let untracked = 0
  for (const line of stdout.split("\n")) {
    if (!line) continue
    if (line.startsWith("## ")) {
      const body = line.slice(3)
      if (body.startsWith("No commits yet on ")) {
        head = { branch: body.slice("No commits yet on ".length), detached: false, upstream: null, ahead: 0, behind: 0 }
      } else if (body.startsWith("HEAD")) {
        head = { branch: null, detached: true, upstream: null, ahead: 0, behind: 0 }
      } else {
        const [headPart, ...rest] = body.split("...")
        const track = rest.join("...")
        const ahead = /\[ahead (\d+)/.exec(track)?.[1]
        const behind = /behind (\d+)/.exec(track)?.[1]
        head = {
          branch: headPart || null,
          detached: false,
          upstream: track.replace(/\s*\[.*$/, "") || null,
          ahead: ahead ? Number(ahead) : 0,
          behind: behind ? Number(behind) : 0,
        }
      }
      continue
    }
    if (line.startsWith("??")) {
      untracked++
      continue
    }
    if (line.startsWith("!!")) continue
    const x = line[0]
    const y = line[1]
    if (x !== "." && x !== " ") staged++
    if (y !== "." && y !== " ") unstaged++
  }
  if (!head) return undefined
  return { ...head, staged, unstaged, untracked }
}