import { createRouter } from "../../lib/create-app.js";
import * as handlers from "./invoices.handlers.js";
import * as routes from "./invoices.routes.js";

import { readFile } from "node:fs/promises";
import { eq } from "drizzle-orm";
import { invoices } from "../../db/schema";

const router = createRouter()
  .openapi(routes.list, handlers.list)
  .openapi(routes.create, handlers.create)
  .openapi(routes.getOne, handlers.getOne)
  .openapi(routes.updateStatus, handlers.updateStatus)
  .openapi(routes.generatePdf, handlers.generatePdf);

router.get("/invoices/:id/pdf", async (c) => {
  const db = c.get("db");
  const id = c.req.param("id");

  const invoice = await db.query.invoices.findFirst({
    where: eq(invoices.id, id),
  });

  if (!invoice?.localPdfPath) {
    return c.json({ message: "PDF not found for this invoice" }, 404);
  }

  const pdfBuffer = await readFile(invoice.localPdfPath);

  return new Response(pdfBuffer, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${invoice.invoiceNumber}.pdf"`,
    },
  });
});

export default router;
