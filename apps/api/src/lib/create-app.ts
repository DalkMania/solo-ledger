import { OpenAPIHono } from "@hono/zod-openapi";
import { notFound, onError, serveEmojiFavicon } from "stoker/middlewares";
import { defaultHook } from "stoker/openapi";
import type { Database } from "../db/index.js";

export interface AppBindings {
  Variables: {
    db: Database;
  };
}

export function createRouter() {
  return new OpenAPIHono<AppBindings>({
    strict: false,
    defaultHook,
  });
}

export function createApp(db: Database) {
  const app = createRouter();

  app.use("*", serveEmojiFavicon("🧾"));
  app.use("*", async (c, next) => {
    c.set("db", db);
    await next();
  });

  app.notFound(notFound);
  app.onError(onError);

  return app;
}
