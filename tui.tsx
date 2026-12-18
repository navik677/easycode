import { Plugin } from "@opencode/plugin/tui"
import { mountBanner } from "./banner.tsx"

export default Plugin.define({
  id: "rice",
  setup(context) {
    mountBanner(context)
  },
})
