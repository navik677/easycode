import { Plugin } from "@opencode/plugin/tui"
import { mountBanner } from "./banner.tsx"
import { mountSidebar } from "./sidebar.tsx"

export default Plugin.define({
  id: "rice",
  setup(context) {
    const cleanups: Array<() => void> = []
    mountBanner(context)
    cleanups.push(mountSidebar(context))
    return () => {
      for (const cleanup of cleanups) cleanup()
    }
  },
})
