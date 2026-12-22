import { createRouter } from "../../lib/create-app.js";
import * as handlers from "./invoices.handlers.js";
import * as routes from "./invoices.routes.js";

const router = createRouter()
  .openapi(routes.list, handlers.list)
  .openapi(routes.create, handlers.create)
  .openapi(routes.getOne, handlers.getOne)
  .openapi(routes.updateStatus, handlers.updateStatus)
  .openapi(routes.generatePdf, handlers.generatePdf);

export default router;
