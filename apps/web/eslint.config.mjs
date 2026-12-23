import createConfig from "@solo-ledger/eslint-config/create-config";
import pluginQuery from "@tanstack/eslint-plugin-query";

export default createConfig(
  {
    react: true,
    ignores: ["src/routeTree.gen.ts"],
  },
  {
    plugins: {
      "@tanstack/query": pluginQuery,
    },
    rules: {
      "antfu/top-level-function": "off",
      "@tanstack/query/exhaustive-deps": "error",
      "unicorn/filename-case": [
        "error",
        {
          case: "kebabCase",
          ignore: ["README.md", "LICENSE.md", "__root.tsx"],
        },
      ],
      "react-refresh/only-export-components": [
        "off",
        {
          allowExportNames: ["Route"],
        },
      ],
    },
    files: ["src/routes/**/*.tsx"],
  },
  {
    files: ["src/components/ui/**/*.tsx"],
    rules: {
      "react-refresh/only-export-components": "off",
    },
  },
);
