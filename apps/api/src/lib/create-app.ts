import { OpenAPIHono } from "@hono/zod-openapi";
import { notFound, onError, serveEmojiFavicon } from "stoker/middlewares";
import { defaultHook } from "stoker/openapi";

import type { Database } from "../db/index.js";
import type { EmailSender } from "../services/email/index.js";
import type { DocumentGenerator, PdfStorage } from "../services/pdf-pipeline.js";

export type AppServices = {
  documentGenerator: DocumentGenerator;
  pdfStorage: PdfStorage;
  emailSender?: EmailSender;
};

export type AppBindings = {
  Variables: {
    db: Database;
    services: AppServices;
  };
};

export function createRouter() {
  return new OpenAPIHono<AppBindings>({
    strict: false,
    defaultHook,
  });
}

export function createApp(db: Database, services: AppServices) {
  const app = createRouter();

  app.use("*", serveEmojiFavicon("🧾"));
  app.use("*", async (c, next) => {
    c.set("db", db);
    c.set("services", services);
    await next();
  });

  app.notFound(notFound);
  app.onError(onError);

  return app;
}
