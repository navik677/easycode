import { test } from "node:test"
import assert from "node:assert/strict"
import { gitDirty, parseGitStatus, expandHome } from "../lib/git.ts"

test("parseGitStatus reads branch, upstream and ahead/behind", () => {
  assert.deepEqual(parseGitStatus("## main...origin/main [ahead 2, behind 1]\n"), {
    branch: "main",
    detached: false,
    upstream: "origin/main",
    ahead: 2,
    behind: 1,
    staged: 0,
    unstaged: 0,
    untracked: 0,
  })
})

test("ahead-only and behind-only markers", () => {
  assert.equal(parseGitStatus("## main...origin/main [ahead 3]\n")?.ahead, 3)
  assert.equal(parseGitStatus("## main...origin/main [behind 4]\n")?.behind, 4)
  assert.equal(parseGitStatus("## main...origin/main [gone]\n")?.upstream, "origin/main")
})

test("solo branch, unborn branch and detached head", () => {
  const solo = parseGitStatus("## feature/x\n")
  assert.equal(solo?.branch, "feature/x")
  assert.equal(solo?.upstream, null)
  const unborn = parseGitStatus("## No commits yet on main\n")
  assert.equal(unborn?.branch, "main")
  assert.equal(unborn?.detached, false)
  const detached = parseGitStatus("## HEAD (no branch)\n")
  assert.ok(detached?.detached)
  assert.equal(detached?.branch, null)
})

test("change lines are classified staged, unstaged and untracked", () => {
  const out = ["## main", " M mod.ts", "M  staged.ts", "MM both.ts", "?? new.ts", "!! ignored.ts", "R  old.ts -> new.ts"].join("\n")
  const s = parseGitStatus(out)
  assert.equal(s?.staged, 3)
  assert.equal(s?.unstaged, 2)
  assert.equal(s?.untracked, 1)
  assert.ok(gitDirty(s!))
})

test("expandHome replaces a leading tilde", () => {
  assert.equal(expandHome("~/repos/rice", "/home/ona"), "/home/ona/repos/rice")
  assert.equal(expandHome("~", "/home/ona"), "/home/ona")
  assert.equal(expandHome("/abs/path", "/home/ona"), "/abs/path")
  assert.equal(expandHome("rel/path", "/home/ona"), "rel/path")
})

test("clean repo, empty output and non-repos", () => {
  const clean = parseGitStatus("## main...origin/main\n")
  assert.ok(clean && !gitDirty(clean))
  assert.equal(parseGitStatus(""), undefined)
  assert.equal(parseGitStatus("fatal: not a git repository"), undefined)
})