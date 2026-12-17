import express, { type Express } from "express";
import { SignJWT, exportSPKI, generateKeyPair } from "jose";
import {
  MemberRole,
  OperatorStatus,
  type AddMemberRequest,
  type CreateOperatorRequest,
  type GetMembershipRequest,
  type ListSlotsRequest,
  type ListOccupiedSlotsRequest,
  type Operator,
  type Membership,
  type Lot,
  type Slot,
  type Zone,
  type OccupiedSlot,
} from "@parking/proto-gen";
import type { GatewayContainer } from "../container.js";
import { expressErrorHandler } from "../http/error-handler.js";
import { TenantResolver } from "../http/tenant.js";
import type { OperatorClient } from "../clients/operator.client.js";
import {
  makeLot,
  makeOperator,
  makeSlot,
  makeZone,
  routeIds,
} from "./operator.routes.test-data.js";
import { createOperatorRoutes } from "./operator.routes.js";

export interface RouteHarnessOptions {
  readonly memberships?: ReadonlyMap<string, MemberRole>;
  readonly lots?: readonly Lot[];
  readonly slotsByLot?: ReadonlyMap<string, readonly Slot[]>;
  readonly occupiedByLot?: ReadonlyMap<string, readonly OccupiedSlot[]>;
}

export interface RouteHarness {
  readonly app: Express;
  readonly calls: string[];
  readonly tokenFor: (
    userId: string,
    role?: "USER" | "PLATFORM_ADMIN",
  ) => Promise<string>;
}

let keyPairPromise: ReturnType<typeof generateKeyPair> | undefined;

export async function createRouteHarness(
  options: RouteHarnessOptions = {},
): Promise<RouteHarness> {
  keyPairPromise ??= generateKeyPair("RS256");
  const keyPair = await keyPairPromise;
  const publicKey = await exportSPKI(keyPair.publicKey);
  const calls: string[] = [];
  const memberships =
    options.memberships ??
    new Map([
      [routeIds.owner, MemberRole.MEMBER_ROLE_OWNER],
      [routeIds.manager, MemberRole.MEMBER_ROLE_MANAGER],
    ]);
  const operator = makeOperator();
  const lot = makeLot(routeIds.lot);
  const zone = makeZone();
  const slot = makeSlot();

  const operatorClient = {
    listGovernorates: async (): Promise<{ governorates: [] }> => ({
      governorates: [],
    }),
    listOperators: async (): Promise<{ operators: [] }> => ({
      operators: [],
    }),
    getOperatorBySlug: async (): Promise<Operator> => operator,
    getOperator: async (): Promise<Operator> => operator,
    getMembership: async (
      request: GetMembershipRequest,
    ): Promise<Membership> => {
      calls.push("getMembership");
      const role = memberships.get(request.userId);
      if (!role) {
        throw Object.assign(new Error("Membership not found"), {
          code: 5,
          details: "Membership not found",
        });
      }
      return {
        operatorId: routeIds.operator,
        userId: request.userId,
        role,
      };
    },
    createOperator: async (
      request: CreateOperatorRequest,
    ): Promise<Operator> => {
      calls.push(`createOperator:${request.ownerUserId}`);
      return operator;
    },
    updateOperator: async (): Promise<Operator> => {
      calls.push("updateOperator");
      return operator;
    },
    setOperatorStatus: async (): Promise<Operator> => {
      calls.push("setOperatorStatus");
      return { ...operator, status: OperatorStatus.OPERATOR_STATUS_SUSPENDED };
    },
    addMember: async (request: AddMemberRequest): Promise<Membership> => {
      calls.push("addMember");
      return {
        operatorId: request.operatorId,
        userId: request.userId,
        role: request.role,
      };
    },
  };
  const identity = {
    findUserByEmail: async (): Promise<{ id: string }> => {
      calls.push("findUserByEmail");
      return { id: routeIds.invitee };
    },
  };
  const parking = {
    listLots: async (): Promise<{ lots: readonly Lot[] }> => {
      calls.push("listLots");
      return { lots: options.lots ?? [lot] };
    },
    listSlots: async (
      request: ListSlotsRequest,
    ): Promise<{ slots: readonly Slot[] }> => {
      calls.push("listSlots");
      return {
        slots: options.slotsByLot?.get(request.lotId) ?? [slot],
      };
    },
    createLot: async (): Promise<Lot> => {
      calls.push("createLot");
      return lot;
    },
    createZone: async (): Promise<Zone> => {
      calls.push("createZone");
      return zone;
    },
    createSlots: async (): Promise<{ slots: readonly Slot[] }> => {
      calls.push("createSlots");
      return { slots: [slot] };
    },
    setSlotEnabled: async (): Promise<Slot> => {
      calls.push("setSlotEnabled");
      return slot;
    },
  };
  const reservation = {
    listOccupiedSlots: async (
      request: ListOccupiedSlotsRequest,
    ): Promise<{ slots: readonly OccupiedSlot[] }> => {
      calls.push("listOccupiedSlots");
      return { slots: options.occupiedByLot?.get(request.lotId) ?? [] };
    },
  };
  const tenant = new TenantResolver(
    operatorClient as unknown as OperatorClient,
  );
  const container = {
    env: { JWT_PUBLIC_KEY: publicKey },
    operator: operatorClient,
    identity,
    parking,
    reservation,
    tenant,
  } as unknown as GatewayContainer;
  const app = express();
  app.use(express.json());
  app.use(createOperatorRoutes(container));
  app.use(expressErrorHandler);

  return {
    app,
    calls,
    tokenFor: async (
      userId: string,
      role: "USER" | "PLATFORM_ADMIN" = "USER",
    ): Promise<string> =>
      new SignJWT({ role })
        .setProtectedHeader({ alg: "RS256" })
        .setSubject(userId)
        .setExpirationTime("1h")
        .sign(keyPair.privateKey),
  };
}
