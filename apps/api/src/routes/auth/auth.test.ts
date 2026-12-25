import { env } from "@solo-ledger/env/api";
import { migrate } from "drizzle-orm/libsql/migrator";
import { fileURLToPath } from "node:url";
import { beforeEach, describe, expect, it } from "vitest";

import { buildApp } from "../../app.js";
import { createDb } from "../../db/index.js";
import { createFakeServices } from "../../test/fakes.js";

const migrationsFolder = fileURLToPath(new URL("../../db/migrations", import.meta.url));

describe("better Auth & Route Protection", () => {
  let app: ReturnType<typeof buildApp>;

  beforeEach(async () => {
    const db = createDb(":memory:");
    await migrate(db, { migrationsFolder });
    const services = createFakeServices();
    app = buildApp(db, services, { requireAuth: true });
  });

  it("blocks unauthenticated requests to protected /api routes with 401", async () => {
    const res = await app.request("/api/clients");
    expect(res.status).toBe(401);
  });

  it("allows owner sign-up, grants access with session cookie, and revokes access on sign-out", async () => {
    const ownerEmail = env.OWNER_EMAIL ?? "owner@sololedger.test";
    const password = "SuperSecurePassword123!";

    // 1. Register the workspace owner
    const signUpRes = await app.request("/api/auth/sign-up/email", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Origin": env.WEB_ORIGIN,
      },
      body: JSON.stringify({
        name: "Niklas Dahlqvist",
        email: ownerEmail,
        password,
      }),
    });
    expect(signUpRes.status).toBe(200);

    const setCookie = signUpRes.headers.get("set-cookie");
    expect(setCookie).toBeTruthy();

    // 2. Access protected route with the session cookie
    const authedRes = await app.request("/api/settings", {
      headers: {
        Cookie: setCookie ?? "",
      },
    });
    expect(authedRes.status).toBe(200);

    // 3. Reject non-owner registration when OWNER_EMAIL is set
    if (env.OWNER_EMAIL) {
      const intruderRes = await app.request("/api/auth/sign-up/email", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Origin": env.WEB_ORIGIN,
        },
        body: JSON.stringify({
          name: "Intruder",
          email: "intruder@other.test",
          password,
        }),
      });
      expect(intruderRes.ok).toBe(false);
    }

    // 4. Sign out and verify protected route returns 401 again
    const signOutRes = await app.request("/api/auth/sign-out", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Origin": env.WEB_ORIGIN,
        "Cookie": setCookie ?? "",
      },
      body: JSON.stringify({}),
    });
    expect(signOutRes.status).toBe(200);

    const afterSignOutRes = await app.request("/api/settings", {
      headers: {
        Cookie: setCookie ?? "",
      },
    });
    expect(afterSignOutRes.status).toBe(401);
  });

  it("reports setup-status as initialized only after the owner account is created", async () => {
    const beforeRes = await app.request("/api/auth/setup-status");
    expect(beforeRes.status).toBe(200);
    expect(await beforeRes.json()).toEqual({ initialized: false });

    const ownerEmail = env.OWNER_EMAIL ?? "owner@sololedger.test";
    const signUpRes = await app.request("/api/auth/sign-up/email", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Origin": env.WEB_ORIGIN,
      },
      body: JSON.stringify({
        name: "Niklas Dahlqvist",
        email: ownerEmail,
        password: "SuperSecurePassword123!",
      }),
    });
    expect(signUpRes.status).toBe(200);

    const afterRes = await app.request("/api/auth/setup-status");
    expect(afterRes.status).toBe(200);
    expect(await afterRes.json()).toEqual({ initialized: true });
  });
});
