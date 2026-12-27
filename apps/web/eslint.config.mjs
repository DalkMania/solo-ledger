import createConfig from "@solo-ledger/eslint-config/create-config";

export default createConfig(
  {
    type: "app",
    react: true,
    ignores: [
      "**/routeTree.gen.ts",
      "**/.tanstack/**",
      "**/.output/**",
      "**/.nitro/**",
      "README.md",
      "__root.tsx",
      ".netlify/**",
      "**/migrations/**",
    ],
  },
  {
    files: ["src/routes/**/*.{ts,tsx}"],
    rules: {
      "react-refresh/only-export-components": [
        "off",
        {
          allowExportNames: ["Route"],
        },
      ],
    },
  },
  {
    files: ["src/components/ui/**/*.{ts,tsx}"],
    rules: {
      "react-refresh/only-export-components": "off",
    },
  },
);
