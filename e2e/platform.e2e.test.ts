import { beforeAll, describe, expect, it } from "vitest";

const API = "http://localhost:3000/api/v1";
const password = "ParkingE2E!2026";
const runId = Date.now().toString();

interface ApiResponse<T> {
  readonly status: number;
  readonly body: T;
}

interface Session {
  readonly email: string;
  readonly token: string;
}

interface Workspace {
  readonly slug: string;
  readonly lotId: string;
  readonly slots: readonly { id: string; code: string }[];
}

interface Flow {
  readonly ownerA: Session;
  readonly ownerB: Session;
  readonly driver: Session;
  readonly operatorA: Workspace;
  readonly operatorB: Workspace;
}

interface AuthBody {
  readonly user: { readonly id: string };
  readonly token: string;
}

interface OperatorBody {
  readonly operator: { readonly id: string };
}

interface LotBody {
  readonly lot: { readonly id: string };
}

interface ZoneBody {
  readonly zone: { readonly id: string };
}

interface SlotsBody {
  readonly slots: readonly { readonly id: string; readonly code: string }[];
}

interface ReservationBody {
  readonly reservation: { readonly id: string };
}

interface GridBody {
  readonly slots: readonly {
    readonly code: string;
    readonly status: string;
    readonly isMine: boolean;
  }[];
  readonly counters: {
    readonly free: number;
    readonly occupied: number;
    readonly disabled: number;
    readonly total: number;
  };
}

let flow: Flow | undefined;

describe("local parking platform E2E", () => {
  beforeAll(async () => {
    flow = await createFlow();
  }, 120_000);

  it("isolates operator A's manager from operator B", async () => {
    const state = requireFlow();
    const response = await send<unknown>(
      "POST",
      `/operators/${state.operatorB.slug}/admin/lots`,
      state.driver.token,
      lotInput("Unauthorized"),
    );
    expect(response.status).toBe(404);
  });

  it("reserves in both operators, composes counters, rejects duplicates, and releases", async () => {
    const state = requireFlow();
    const reservationA = await reserve(state.driver, state.operatorA, 0);
    const reservationB = await reserve(state.driver, state.operatorB, 0);
    expect(reservationA.status).toBe(201);
    expect(reservationB.status).toBe(201);

    const sameSlot = await reserve(state.driver, state.operatorA, 0);
    const secondSlot = await reserve(state.driver, state.operatorA, 1);
    expect(sameSlot.status).toBe(409);
    expect(secondSlot.status).toBe(409);
    await expectGrid(state.operatorA, state.driver.token, 4, 1);
    await expectGrid(state.operatorB, state.driver.token, 4, 1);

    const release = await send<ReservationBody>(
      "POST",
      `/operators/${state.operatorA.slug}/reservations/${reservationA.body.reservation.id}/release`,
      state.driver.token,
    );
    expect(release.status).toBe(200);
    await expectReleasedSlot(state.operatorA, state.driver.token);
  });

  it("allows exactly one of ten parallel reservations for one slot", async () => {
    const state = requireFlow();
    const responses = await Promise.all(
      Array.from({ length: 10 }, () =>
        reserve(state.driver, state.operatorA, 1)),
    );
    expect(responses.filter((response) => response.status === 201)).toHaveLength(1);
    expect(responses.filter((response) => response.status === 409)).toHaveLength(9);
  });
});

async function createFlow(): Promise<Flow> {
  const ownerA = await register("owner-a");
  const ownerB = await register("owner-b");
  const driver = await register("driver");
  const operatorA = await createWorkspace(
    ownerA,
    `e2e-cairo-${runId}`,
    "EG-C",
    "Cairo",
  );
  const operatorB = await createWorkspace(
    ownerB,
    `e2e-alex-${runId}`,
    "EG-ALX",
    "Alexandria",
  );
  await addManager(ownerA, driver.email);
  return { ownerA, ownerB, driver, operatorA, operatorB };
}

async function register(name: string): Promise<Session> {
  const email = `e2e-${name}-${runId}@example.test`;
  const response = await send<AuthBody>("POST", "/auth/register", undefined, {
    fullName: `E2E ${name}`,
    email,
    password,
  });
  expect(response.status).toBe(201);
  return { email, token: response.body.token };
}

async function createWorkspace(
  owner: Session,
  slug: string,
  governorateCode: string,
  city: string,
): Promise<Workspace> {
  const operator = await send<OperatorBody>("POST", "/operators", owner.token, {
    slug,
    nameAr: `موقف ${city}`,
    nameEn: `${city} Parking`,
    governorateCode,
  });
  expect(operator.status).toBe(201);
  return createLot(owner, slug, city);
}

async function createLot(
  owner: Session,
  slug: string,
  city: string,
): Promise<Workspace> {
  const lot = await send<LotBody>(
    "POST",
    `/operators/${slug}/admin/lots`,
    owner.token,
    lotInput(city),
  );
  expect(lot.status).toBe(201);
  const zone = await send<ZoneBody>(
    "POST",
    `/operators/${slug}/admin/lots/${lot.body.lot.id}/zones`,
    owner.token,
    { code: "A" },
  );
  expect(zone.status).toBe(201);
  return createSlots(owner, slug, lot.body.lot.id, zone.body.zone.id);
}

async function createSlots(
  owner: Session,
  slug: string,
  lotId: string,
  zoneId: string,
): Promise<Workspace> {
  const result = await send<SlotsBody>(
    "POST",
    `/operators/${slug}/admin/zones/${zoneId}/slots`,
    owner.token,
    { count: 5 },
  );
  expect(result.status).toBe(201);
  expect(result.body.slots.map((slot) => slot.code)).toEqual([
    "A-01",
    "A-02",
    "A-03",
    "A-04",
    "A-05",
  ]);
  return { slug, lotId, slots: result.body.slots };
}

async function addManager(owner: Session, email: string): Promise<void> {
  const response = await send<unknown>(
    "POST",
    `/operators/e2e-cairo-${runId}/admin/members`,
    owner.token,
    { email, role: "MANAGER" },
  );
  expect(response.status).toBe(201);
}

async function reserve(
  session: Session,
  workspace: Workspace,
  slotIndex: number,
): Promise<ApiResponse<ReservationBody>> {
  const slot = workspace.slots[slotIndex];
  if (!slot) {
    throw new Error(`Missing slot at index ${slotIndex}`);
  }
  return send<ReservationBody>(
    "POST",
    `/operators/${workspace.slug}/reservations`,
    session.token,
    { lotId: workspace.lotId, slotId: slot.id },
  );
}

async function expectGrid(
  workspace: Workspace,
  token: string,
  free: number,
  occupied: number,
): Promise<void> {
  const result = await send<GridBody>(
    "GET",
    `/operators/${workspace.slug}/lots/${workspace.lotId}/slots`,
    token,
  );
  expect(result.status).toBe(200);
  expect(result.body.counters).toEqual({
    free,
    occupied,
    disabled: 0,
    total: 5,
  });
  expect(result.body.slots.find((slot) => slot.code === "A-01")).toMatchObject({
    status: "OCCUPIED",
    isMine: true,
  });
}

async function expectReleasedSlot(
  workspace: Workspace,
  token: string,
): Promise<void> {
  const result = await send<GridBody>(
    "GET",
    `/operators/${workspace.slug}/lots/${workspace.lotId}/slots`,
    token,
  );
  expect(result.body.counters).toEqual({
    free: 5,
    occupied: 0,
    disabled: 0,
    total: 5,
  });
  expect(result.body.slots.find((slot) => slot.code === "A-01")).toMatchObject({
    status: "AVAILABLE",
    isMine: false,
  });
}

function lotInput(city: string): Record<string, string> {
  return {
    nameAr: `موقف ${city}`,
    nameEn: `${city} Lot`,
    address: "Main Street",
    city,
  };
}

async function send<T>(
  method: string,
  path: string,
  token?: string,
  body?: unknown,
): Promise<ApiResponse<T>> {
  const headers: Record<string, string> = { accept: "application/json" };
  if (token) {
    headers.authorization = `Bearer ${token}`;
  }
  if (body !== undefined) {
    headers["content-type"] = "application/json";
  }
  const response = await fetch(`${API}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const result: unknown = await response.json();
  return { status: response.status, body: result as T };
}

function requireFlow(): Flow {
  if (!flow) {
    throw new Error("E2E setup did not complete");
  }
  return flow;
}
