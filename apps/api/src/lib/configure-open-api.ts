import type { OpenAPIHono } from "@hono/zod-openapi";

import { Scalar } from "@scalar/hono-api-reference";

import type { AppBindings } from "./create-app.js";

export function configureOpenAPI(app: OpenAPIHono<AppBindings>) {
  app.doc("/doc", {
    openapi: "3.1.0",
    info: {
      version: "0.1.0",
      title: "SoloLedger API",
      description: "Personal 1099 freelance invoicing, tax reserve tracking, and PDF generation API",
    },
  });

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
}
