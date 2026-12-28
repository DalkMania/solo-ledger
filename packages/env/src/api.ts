/* eslint-disable node/no-process-env */
import { config } from "dotenv";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";

const currentDir = dirname(fileURLToPath(import.meta.url));
const rootEnvPath = resolve(currentDir, "../../../.env");

config({ path: rootEnvPath });

const apiEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().default(8787),
  LOG_LEVEL: z.enum([
    "fatal",
    "error",
    "warn",
    "info",
    "debug",
    "trace",
    "silent",
  ]).default("info"),
  DATABASE_URL: z.string().default("file:local.db"),
  DATABASE_AUTH_TOKEN: z.string().optional(),
  INVOICES_OUTPUT_DIR: z.string().default("./generated-invoices"),
  GOOGLE_SERVICE_ACCOUNT_KEY_PATH: z.string().optional(),
  GOOGLE_SERVICE_ACCOUNT_JSON: z.string().optional(),
  GOOGLE_TEMPLATE_DOC_ID: z.string().optional(),
  BETTER_AUTH_SECRET: z.string().min(32).default("local-dev-secret-key-at-least-32-chars!!"),
  BETTER_AUTH_URL: z.url().default("http://localhost:8787"),
  WEB_ORIGIN: z.url().default("http://localhost:3000"),
  OWNER_EMAIL: z.email().optional(),
  RESEND_API_KEY: z.string().min(1).optional(),
  EMAIL_FROM: z.string().min(1).optional(),
  STORAGE_DRIVER: z.enum(["local", "memory", "netlify-blobs"]).default("local"),
});

export type ApiEnv = z.infer<typeof apiEnvSchema>;

const parsed = apiEnvSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment variables:", parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env: ApiEnv = parsed.data;
export default env;
