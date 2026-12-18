import { Plugin } from "@opencode/plugin/tui"
import { mountBanner } from "./banner.tsx"
import { mountSidebar } from "./sidebar.tsx"
import { mountStatus } from "./status.tsx"
import { mountAudio } from "./audio.ts"
import { mountStats } from "./stats.tsx"

export default Plugin.define({
  id: "rice",
  setup(context) {
    const cleanups: Array<() => void> = []
    mountBanner(context)
    cleanups.push(mountSidebar(context))
    cleanups.push(mountStatus(context))
    cleanups.push(mountAudio(context))
    mountStats(context)
    return () => {
      for (const cleanup of cleanups) cleanup()
    }
  },
})
