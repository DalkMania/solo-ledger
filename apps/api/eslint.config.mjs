import createConfig from "@solo-ledger/eslint-config/create-config";

export default createConfig({
  type: "app",
  ignores: [
    "**/db/migrations/**",
    "generated-invoices/**",
    "public/**",
    "*.db*",
  ],
});
