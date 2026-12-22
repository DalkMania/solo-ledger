import createConfig from "@solo-ledger/eslint-config/create-config";

export default createConfig({
  ignores: ["src/db/migrations/**", "generated-invoices/**", "public/**"],
});
