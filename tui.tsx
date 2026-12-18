import { Plugin } from "@opencode/plugin/tui"

export default Plugin.define({
  id: "rice",
  setup(context) {
    context.ui.slot({
      append: "home.footer.status",
      render: () => <text fg={context.theme.text.base}>RICE-SMOKE</text>,
    })
  },
})
