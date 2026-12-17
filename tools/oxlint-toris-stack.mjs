// Toris Stack repo-specific oxlint plugin (convention 9: lint-plugin).
export default {
  meta: { name: "toris-stack" },
  rules: {
    "no-bare-npm": {
      meta: {
        type: "problem",
        docs: { description: "Use pnpm instead of npm/npx in Toris Stack scripts." },
      },
      create(context) {
        if (context.physicalFilename.includes("/tests/")) return {};
        return {
          Literal(node) {
            if (
              typeof node.value === "string" &&
              /(^|\s)(npm|npx)\s+(install|run|exec|ci|add)\b/.test(node.value)
            ) {
              context.report({
                node,
                message: "Use pnpm / pnpm exec / pnpm dlx instead of npm/npx.",
              });
            }
          },
        };
      },
    },
  },
};
