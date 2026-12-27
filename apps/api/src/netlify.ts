import { createRuntimeApp } from "./create-runtime-app.js";

const app = createRuntimeApp();

export function netlifyHandler(req: Request): Promise<Response> | Response {
  return app.fetch(req);
}
