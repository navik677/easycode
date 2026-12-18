import { Plugin } from "@opencode/plugin/tui"
import { mountBanner } from "./banner.tsx"
import { mountSidebar } from "./sidebar.tsx"
import { mountStatus } from "./status.tsx"
import { mountAudio } from "./audio.ts"
import { mountStats } from "./stats.tsx"
import { mountWalSync } from "./walsync.ts"
import { createDashData } from "./dashdata.ts"
import { mountSnow } from "./snow.tsx"
import { mountSnowman } from "./snowman.tsx"

export default Plugin.define({
  id: "rice",
  setup(context) {
    const cleanups: Array<() => void> = []
    cleanups.push(mountWalSync(context))
    mountBanner(context)
    cleanups.push(mountSnow(context))
    const dash = createDashData(context)
    cleanups.push(mountSidebar(context, dash))
    mountSnowman(context)
    cleanups.push(mountStatus(context))
    cleanups.push(mountAudio(context))
    mountStats(context, dash)
    return () => {
      for (const cleanup of cleanups) cleanup()
    }
  },
})
