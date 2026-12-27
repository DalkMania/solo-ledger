import { migrate } from "drizzle-orm/libsql/migrator";
import { testClient } from "hono/testing";
import { fileURLToPath } from "node:url";
import { beforeEach, describe, expect, it } from "vitest";

import { buildApp } from "../../app.js";
import { createDb } from "../../db/index.js";
import { createFakeServices } from "../../test/fakes.js";

const migrationsFolder = fileURLToPath(new URL("../../db/migrations", import.meta.url));

describe("settings API", () => {
  let client: ReturnType<typeof testClient<ReturnType<typeof buildApp>>>;

  beforeEach(async () => {
    const db = createDb(":memory:");
    await migrate(db, { migrationsFolder });
    const app = buildApp(db, createFakeServices());
    client = testClient(app);
  });

  it("initializes default singleton settings on first GET and persists PATCH updates with presets", async () => {
    const initialRes = await client.api.settings.$get();
    expect(initialRes.status).toBe(200);
    if (initialRes.status !== 200) {
      throw new Error("Expected 200");
    }

    const initial = await initialRes.json();
    expect(initial.id).toBe("default");
    expect(initial.defaultTaxRateBps).toBe(3000);
    expect(initial.defaultPaymentTermsDays).toBe(10);
    expect(initial.paymentInstructionPresets).toEqual([]);
    expect(initial.paymentTermPresets).toEqual([]);

    const patchRes = await client.api.settings.$patch({
      json: {
        fullName: "Niklas Dahlqvist",
        company: "Dahlqvist Studio",
        email: "niklas@example.test",
        defaultTaxRateBps: 2800,
        defaultPaymentTermsDays: 15,
        paymentInstructions: "ACH Routing: 123456789",
        defaultPaymentTerms: "Payment is due within {{DAYS}} days.",
        paymentInstructionPresets: [
          {
            id: "ach",
            label: "Domestic ACH",
            content: "ACH Routing: 123456789",
            isDefault: true,
          },
        ],
        paymentTermPresets: [
          {
            id: "net",
            label: "Standard Net",
            content: "Payment is due within {{DAYS}} days.",
            isDefault: true,
          },
        ],
      },
    });

    expect(patchRes.status).toBe(200);
    if (patchRes.status !== 200) {
      throw new Error("Expected 200");
    }

    const updated = await patchRes.json();
    expect(updated.fullName).toBe("Niklas Dahlqvist");
    expect(updated.defaultTaxRateBps).toBe(2800);
    expect(updated.defaultPaymentTermsDays).toBe(15);
    expect(updated.paymentInstructionPresets).toHaveLength(1);
    expect(updated.paymentTermPresets).toHaveLength(1);
  });

  it("rejects out-of-range tax rates with 422", async () => {
    const res = await client.api.settings.$patch({
      json: { defaultTaxRateBps: 15000 },
    });
    expect(res.status).toBe(422);
  });
});
