import { Scalar } from "@scalar/hono-api-reference";
import { env } from "@solo-ledger/env/api";
import { cors } from "hono/cors";
import * as HttpStatusCodes from "stoker/http-status-codes";

import type { Database } from "./db/index.js";
import type { AppServices } from "./lib/create-app.js";

import { createAuth } from "./lib/auth.js";
import { createApp } from "./lib/create-app.js";
import clientsRouter from "./routes/clients/clients.index.js";
import expenseRouter from "./routes/expenses/expenses.index.js";
import invoicesRouter from "./routes/invoices/invoices.index.js";
import settingsRouter from "./routes/settings/settings.index.js";
import statsRouter from "./routes/stats/stats.index.js";

export type BuildAppOptions = {
  requireAuth?: boolean;
};

export function buildApp(db: Database, services: AppServices, options?: BuildAppOptions) {
  const app = createApp(db, services);
  const auth = createAuth(db);
  const requireAuth = options?.requireAuth ?? env.NODE_ENV !== "test";

  // CORS for Better Auth & cross-origin credentials
  app.use(
    "/api/*",
    cors({
      origin: env.WEB_ORIGIN,
      allowHeaders: ["Content-Type", "Authorization"],
      allowMethods: [
        "POST",
        "GET",
        "PATCH",
        "DELETE",
        "OPTIONS",
      ],
      exposeHeaders: ["Content-Length"],
      maxAge: 600,
      credentials: true,
    }),
  );

  app.get("/api/auth/setup-status", async (c) => {
    const existingUser = await db.query.user.findFirst({
      columns: { id: true },
    });
    return c.json({
      initialized: Boolean(existingUser),
    });
  });

  // Better Auth handler (/api/auth/sign-in, /api/auth/sign-up, /api/auth/get-session, etc.)
  app.on(["POST", "GET"], "/api/auth/*", c => auth.handler(c.req.raw));

  // Protect business endpoints behind Better Auth session
  if (requireAuth) {
    app.use("/api/*", async (c, next) => {
      if (c.req.path.startsWith("/api/auth")) {
        return next();
      }
      const session = await auth.api.getSession({
        headers: c.req.raw.headers,
      });
      if (!session) {
        return c.json({ message: "Unauthorized" }, HttpStatusCodes.UNAUTHORIZED);
      }
      return next();
    });
  }

  const routes = app
    .basePath("/api")
    .route("/", clientsRouter)
    .route("/", invoicesRouter)
    .route("/", statsRouter)
    .route("/", settingsRouter)
    .route("/", expenseRouter);

  const openApiConfig = {
    openapi: "3.1.0",
    info: {
      version: "0.1.0",
      title: "SoloLedger API",
      description: "Personal 1099 freelance invoicing, tax reserve tracking, and PDF generation API",
    },
  };

  app.get("/doc", c => c.json(routes.getOpenAPI31Document(openApiConfig)));

  app.get(
    "/reference",
    Scalar({
      theme: "kepler",
      layout: "modern",
      defaultHttpClient: {
        targetKey: "js",
        clientKey: "fetch",
      },
      url: "/doc",
    }),
  );

  return routes;
}

export type AppType = ReturnType<typeof buildApp>;
