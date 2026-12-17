import { describe, expect, it } from "vitest";
import request, { type Response as SupertestResponse } from "supertest";
import type { Express } from "express";
import { MemberRole } from "@parking/proto-gen";
import { createRouteHarness } from "./operator.routes.test-support.js";
import { routeIds } from "./operator.routes.test-data.js";

const roles = [
  { name: "driver", userId: routeIds.driver, tokenRole: "USER" as const },
  { name: "manager", userId: routeIds.manager, tokenRole: "USER" as const },
  { name: "owner", userId: routeIds.owner, tokenRole: "USER" as const },
  {
    name: "platform admin",
    userId: routeIds.platformAdmin,
    tokenRole: "PLATFORM_ADMIN" as const,
  },
  {
    name: "non-member",
    userId: routeIds.nonMember,
    tokenRole: "USER" as const,
  },
];

const adminRoutes = [
  {
    name: "PATCH settings",
    method: "patch" as const,
    path: "/operators/cairo/admin",
    body: { brandColor: "#123456" },
    ownerOnly: true,
    successStatus: 200,
  },
  {
    name: "POST members",
    method: "post" as const,
    path: "/operators/cairo/admin/members",
    body: { email: "member@example.test", role: "MANAGER" },
    ownerOnly: true,
    successStatus: 201,
  },
  {
    name: "POST lots",
    method: "post" as const,
    path: "/operators/cairo/admin/lots",
    body: {
      nameAr: "الموقف",
      nameEn: "Parking",
      address: "Main Street",
      city: "Cairo",
    },
    ownerOnly: false,
    successStatus: 201,
  },
  {
    name: "POST lot zones",
    method: "post" as const,
    path: `/operators/cairo/admin/lots/${routeIds.lot}/zones`,
    body: { code: "B" },
    ownerOnly: false,
    successStatus: 201,
  },
  {
    name: "POST zone slots",
    method: "post" as const,
    path: `/operators/cairo/admin/zones/${routeIds.zone}/slots`,
    body: { count: 2 },
    ownerOnly: false,
    successStatus: 201,
  },
  {
    name: "PATCH slot",
    method: "patch" as const,
    path: `/operators/cairo/admin/slots/${routeIds.slot}`,
    body: { enabled: false },
    ownerOnly: false,
    successStatus: 200,
  },
  {
    name: "GET overview",
    method: "get" as const,
    path: "/operators/cairo/admin/overview",
    ownerOnly: false,
    successStatus: 200,
  },
];

describe.each(adminRoutes)("$name role matrix", (route) => {
  it.each(roles)("$name access for $name", async (role) => {
    const harness = await createRouteHarness();
    const token = await harness.tokenFor(role.userId, role.tokenRole);
    const expected = expectedAdminStatus(role.name, route);
    const response = await sendAdminRequest(harness.app, route, token);
    expect(response.status).toBe(expected);
    if (expected >= 400) {
      expect(harness.calls).not.toContain("updateOperator");
      expect(harness.calls).not.toContain("createLot");
      expect(harness.calls).not.toContain("createZone");
      expect(harness.calls).not.toContain("createSlots");
      expect(harness.calls).not.toContain("setSlotEnabled");
      expect(harness.calls).not.toContain("findUserByEmail");
      expect(harness.calls).not.toContain("listLots");
    }
  });
});

describe("operator creation and member invitation", () => {
  it("uses the token user as owner when creating an operator", async () => {
    const harness = await createRouteHarness();
    const token = await harness.tokenFor(routeIds.driver);
    const response = await request(harness.app)
      .post("/operators")
      .set("Authorization", `Bearer ${token}`)
      .send({
        ownerUserId: routeIds.nonMember,
        slug: "cairo-new",
        nameAr: "موقف",
        nameEn: "Parking",
        governorateCode: "EG-C",
      });
    expect(response.status).toBe(201);
    expect(harness.calls).toContain(`createOperator:${routeIds.driver}`);
  });

  it("looks up the invitee before adding the member", async () => {
    const harness = await createRouteHarness();
    const token = await harness.tokenFor(routeIds.owner);
    const response = await request(harness.app)
      .post("/operators/cairo/admin/members")
      .set("Authorization", `Bearer ${token}`)
      .send({ email: "member@example.test", role: "MANAGER" });
    expect(response.status).toBe(201);
    expect(response.body.membership).toEqual({
      operatorId: routeIds.operator,
      userId: routeIds.invitee,
      role: "MANAGER",
    });
    expect(harness.calls.slice(-2)).toEqual(["findUserByEmail", "addMember"]);
  });
});

describe("platform operator status role matrix", () => {
  it.each(roles)("$name access", async (role) => {
    const harness = await createRouteHarness({
      memberships: new Map([
        [routeIds.owner, MemberRole.MEMBER_ROLE_OWNER],
        [routeIds.manager, MemberRole.MEMBER_ROLE_MANAGER],
      ]),
    });
    const token = await harness.tokenFor(role.userId, role.tokenRole);
    const response = await request(harness.app)
      .patch("/platform/operators/cairo/status")
      .set("Authorization", `Bearer ${token}`)
      .send({ status: "SUSPENDED" });
    expect(response.status).toBe(role.name === "platform admin" ? 200 : 403);
    expect(harness.calls).not.toContain("getMembership");
  });
});

function expectedAdminStatus(
  role: string,
  route: (typeof adminRoutes)[number],
): number {
  if (role === "driver" || role === "non-member" || role === "platform admin") {
    return 404;
  }
  if (role === "manager" && route.ownerOnly) {
    return 403;
  }
  return route.successStatus;
}

async function sendAdminRequest(
  app: Express,
  route: (typeof adminRoutes)[number],
  token: string,
): Promise<SupertestResponse> {
  const call = request(app)
    [route.method](route.path)
    .set("Authorization", `Bearer ${token}`);
  return "body" in route ? call.send(route.body) : call;
}
