import { env } from "@solo-ledger/env/api";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";

import type { Database } from "../db/index.js";

import * as schema from "../db/schema";

export function createAuth(db: Database) {
  return betterAuth({
    database: drizzleAdapter(db, {
      provider: "sqlite",
      schema,
    }),
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    basePath: "/api/auth",
    trustedOrigins: [env.WEB_ORIGIN],
    emailAndPassword: {
      enabled: true,
    },
    rateLimit: {
      enabled: env.NODE_ENV !== "test" && env.NODE_ENV !== "development",
      window: 60,
      max: 20,
    },
    databaseHooks: {
      user: {
        create: {
          before: async (user) => {
            if (
              env.OWNER_EMAIL
              && user.email.toLowerCase() !== env.OWNER_EMAIL.toLowerCase()
            ) {
              throw new Error("Registration is restricted to the workspace owner.");
            }
            return { data: user };
          },
        },
      },
    },
  });
}

export type AuthInstance = ReturnType<typeof createAuth>;
