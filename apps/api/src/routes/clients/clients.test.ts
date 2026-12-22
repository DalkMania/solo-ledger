import { migrate } from "drizzle-orm/libsql/migrator";
import { testClient } from "hono/testing";
import { beforeEach, describe, expect, it } from "vitest";

import { buildApp } from "../../app.js";
import { createDb } from "../../db/index.js";
import { createFakeServices } from "../../test/fakes.js";

describe("clients API", () => {
  let db: ReturnType<typeof createDb>;
  let client: ReturnType<typeof testClient<ReturnType<typeof buildApp>>>;

  beforeEach(async () => {
    db = createDb(":memory:");
    await migrate(db, { migrationsFolder: "./src/db/migrations" });
    const services = createFakeServices();
    const app = buildApp(db, services);
    client = testClient(app);
  });

  it("creates and retrieves a client", async () => {
    const createRes = await client.api.clients.$post({
      json: {
        name: "Jane Doe",
        email: "jane@acme.test",
        company: "Acme Corp",
        defaultRateCents: 15000,
        paymentTermsDays: 30,
      },
    });

    expect(createRes.status).toBe(201);
    if (createRes.status !== 201) {
      throw new Error("Expected 201 Created response");
    }

    const created = await createRes.json();
    expect(created.name).toBe("Jane Doe");
    expect(created.defaultRateCents).toBe(15000);

    const listRes = await client.api.clients.$get();
    expect(listRes.status).toBe(200);
    const list = await listRes.json();
    expect(list).toHaveLength(1);
  });

  it("returns 422 on invalid email payload", async () => {
    const res = await client.api.clients.$post({
      json: {
        name: "Bad Client",
        email: "not-an-email",
        defaultRateCents: 10000,
        paymentTermsDays: 15,
      },
    });

    expect(res.status).toBe(422);
  });
});
