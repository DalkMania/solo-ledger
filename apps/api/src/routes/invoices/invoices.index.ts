import { eq } from "drizzle-orm";

import { invoices } from "../../db/schema";
import { createRouter } from "../../lib/create-app.js";
import * as handlers from "./invoices.handlers.js";
import * as routes from "./invoices.routes.js";

const router = createRouter()
  .openapi(routes.list, handlers.list)
  .openapi(routes.create, handlers.create)
  .openapi(routes.getOne, handlers.getOne)
  .openapi(routes.update, handlers.update)
  .openapi(routes.updateStatus, handlers.updateStatus)
  .openapi(routes.generatePdf, handlers.generatePdf)
  .openapi(routes.send, handlers.send)
  .openapi(routes.remind, handlers.remind);

router.get("/invoices/:id/pdf", async (c) => {
  const db = c.get("db");
  const { documentGenerator, pdfStorage } = c.get("services");
  const id = c.req.param("id");

  const invoice = await db.query.invoices.findFirst({
    where: eq(invoices.id, id),
    with: {
      client: true,
      lineItems: {
        orderBy: (fields, { asc }) => [
          asc(fields.sortOrder),
        ],
      },
    },
  });

  if (!invoice?.localPdfPath) {
    return c.json({ message: "PDF not found for this invoice" }, 404);
  }

  let pdfBuffer = (await pdfStorage.readPdf?.(invoice.localPdfPath)) ?? null;

  if (!pdfBuffer) {
    const generated = await handlers.renderInvoicePdfBuffer(db, documentGenerator, invoice);
    pdfBuffer = generated.pdfBuffer;
    await pdfStorage.savePdf(`${invoice.invoiceNumber}.pdf`, pdfBuffer);
  }

  return new Response(new Uint8Array(pdfBuffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${invoice.invoiceNumber}.pdf"`,
    },
  });
});

export default router;
