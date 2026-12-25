import { Scalar } from "@scalar/hono-api-reference";

import type { Database } from "./db/index.js";
import type { AppServices } from "./lib/create-app.js";

import { createApp } from "./lib/create-app.js";
import clientsRouter from "./routes/clients/clients.index.js";
import expenseRouter from "./routes/expenses/expenses.index.js";
import invoicesRouter from "./routes/invoices/invoices.index.js";
import settingsRouter from "./routes/settings/settings.index.js";
import statsRouter from "./routes/stats/stats.index.js";

export function buildApp(db: Database, services: AppServices) {
  const app = createApp(db, services);

  const routes = app.basePath("/api").route("/", clientsRouter).route("/", invoicesRouter).route("/", statsRouter).route("/", settingsRouter).route("/", expenseRouter);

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
