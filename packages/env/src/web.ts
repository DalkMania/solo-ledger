/* eslint-disable node/no-process-env */
import { z } from "zod";

const webServerEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  API_URL: z.url().default("http://localhost:8787"),
});

export type WebServerEnv = z.infer<typeof webServerEnvSchema>;

export function getWebServerEnv(): WebServerEnv {
  return webServerEnvSchema.parse(process.env);
}
