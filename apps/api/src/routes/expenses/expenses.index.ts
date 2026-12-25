import { createRouter } from "../../lib/create-app.js";
import * as handlers from "./expenses.handlers.js";
import * as routes from "./expenses.routes.js";

const router = createRouter()
  .openapi(routes.list, handlers.list)
  .openapi(routes.create, handlers.create)
  .openapi(routes.patch, handlers.patch)
  .openapi(routes.remove, handlers.remove);

export default router;
