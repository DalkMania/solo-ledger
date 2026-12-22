import { configureOpenAPI } from "./lib/configure-open-api.js";
import { createApp } from "./lib/create-app.js";
import clientsRouter from "./routes/clients/clients.index.js";
import invoicesRouter from "./routes/invoices/invoices.index.js";
import statsRouter from "./routes/stats/stats.index.js";
import type { Database } from "./db/index.js";

export function buildApp(db: Database) {
  const app = createApp(db);
  configureOpenAPI(app);

  const routes = app.basePath("/api").route("/", clientsRouter).route("/", invoicesRouter).route("/", statsRouter);

  return routes;
}

export type AppType = ReturnType<typeof buildApp>;
