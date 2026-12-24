import antfu from "@antfu/eslint-config";

export default function createConfig(options = {}, ...userConfigs) {
  const { ignores = [], ...restOptions } = options;

  return antfu(
    {
      type: "app",
      typescript: true,
      formatters: true,
      stylistic: {
        indent: 2,
        semi: true,
        quotes: "double",
      },
      ...restOptions,
    },
    {
      rules: {
        "ts/consistent-type-definitions": ["error", "type"],
        "no-console": ["warn"],
        "antfu/no-top-level-await": ["off"],
        "node/prefer-global/process": ["off"],
        "node/no-process-env": ["error"],
        "perfectionist/sort-imports": [
          "error",
          {
            tsconfig: {
              rootDir: ".",
            },
          },
        ],
        "unicorn/filename-case": [
          "error",
          {
            case: "kebabCase",
            ignore: ["README.md"],
          },
        ],
      },
    },
    ...userConfigs,
    {
      ignores: ["**/node_modules/**", "**/dist/**", "**/.tanstack/**", "**/.nitro/**", "**/.output/**", ...ignores],
    },
  );
}
