import { describe, expect, it } from "vitest";
import express from "express";
import request from "supertest";
import { SignJWT, exportSPKI, generateKeyPair } from "jose";
import { createRequireAuth } from "./auth.js";

describe("requireAuth", () => {
  it("rejects missing bearer token", async () => {
    const keyPair = await generateKeyPair("RS256");
    const publicKey = await exportSPKI(keyPair.publicKey);
    const app = express();
    app.get("/protected", createRequireAuth(publicKey));
    const response = await request(app).get("/protected");
    expect(response.status).toBe(401);
  });

  it("rejects invalid token", async () => {
    const keyPair = await generateKeyPair("RS256");
    const publicKey = await exportSPKI(keyPair.publicKey);
    const app = express();
    app.get("/protected", createRequireAuth(publicKey));
    const response = await request(app)
      .get("/protected")
      .set("Authorization", "Bearer invalid");
    expect(response.status).toBe(401);
  });

  it("rejects expired token", async () => {
    const keyPair = await generateKeyPair("RS256");
    const publicKey = await exportSPKI(keyPair.publicKey);
    const token = await new SignJWT({ role: "USER" })
      .setProtectedHeader({ alg: "RS256" })
      .setSubject("10000000-0000-4000-8000-000000000001")
      .setExpirationTime("1s")
      .sign(keyPair.privateKey);
    await new Promise((resolve) => setTimeout(resolve, 1100));
    const app = express();
    app.get("/protected", createRequireAuth(publicKey));
    const response = await request(app)
      .get("/protected")
      .set("Authorization", `Bearer ${token}`);
    expect(response.status).toBe(401);
  });
});
