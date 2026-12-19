import { Plugin } from "@opencode/plugin/tui"
import { mountBanner } from "./banner.tsx"
import { mountSidebar } from "./sidebar.tsx"
import { mountStatus } from "./status.tsx"
import { mountAudio } from "./audio.ts"
import { mountStats } from "./stats.tsx"
import { mountWalSync } from "./walsync.ts"
import { createDashData } from "./dashdata.ts"
import { mountSnow } from "./snow.tsx"
import { mountStars } from "./stars.tsx"
import { mountSidebarSnow } from "./sidebarsnow.tsx"
import { mountSnowman } from "./snowman.tsx"
import { createSettings, mountSettingsCommands } from "./settings.tsx"
import { mountPet } from "./pet.tsx"

export default Plugin.define({
  id: "rice",
  setup(context) {
    const cleanups: Array<() => void> = []
    const settings = createSettings(context)
    mountSettingsCommands(context, settings)
    cleanups.push(mountWalSync(context, settings))
    mountBanner(context, settings)
    cleanups.push(mountSnow(context, settings))
    cleanups.push(mountStars(context, settings))
    const dash = createDashData(context)
    cleanups.push(mountSidebar(context, dash, settings))
    cleanups.push(mountSidebarSnow(context, settings))
    mountSnowman(context, settings)
    mountPet(context, settings)
    cleanups.push(mountStatus(context, settings))
    cleanups.push(mountAudio(context, settings))
    mountStats(context, dash)
    return () => {
      for (const cleanup of cleanups) cleanup()
    }
  },
})
