import * as grpc from "@grpc/grpc-js";
import type { CallContext } from "nice-grpc-common";
import { z } from "zod";
import {
  appErrorToGrpcError,
  ValidationError,
  type AppError,
} from "@parking/grpc-kit";
import {
  LotStatus,
  Lot,
  Zone,
  Slot,
  CreateLotRequest,
  CreateZoneRequest,
  CreateSlotsRequest,
  SetSlotEnabledRequest,
  ListSlotsRequest,
  GetSlotRequest,
  GetLotRequest,
  ListLotsRequest,
  ListZonesRequest,
  ListLotsResponse,
  ListZonesResponse,
  CreateSlotsResponse,
  ListSlotsResponse,
  type ParkingServiceImplementation,
} from "@parking/proto-gen";
import type { ParkingService } from "../domain/parking.service.js";
import type {
  Lot as DomainLot,
  Slot as DomainSlot,
  Zone as DomainZone,
  CreateLotInput,
  CreateZoneInput,
} from "../domain/parking.types.js";

const uuid = z.string().uuid();
const zoneCode = z.string().regex(/^[A-Z0-9]{1,10}$/);
const coordinate = z.number().finite();

const lotSchema = z.object({
  operatorId: uuid,
  nameAr: z.string().trim().min(1),
  nameEn: z.string().trim().min(1),
  address: z.string().trim(),
  city: z.string().trim(),
  latitude: coordinate.optional(),
  longitude: coordinate.optional(),
}).superRefine((value, context) => {
  if ((value.latitude === undefined) !== (value.longitude === undefined)) {
    context.addIssue({ code: "custom", message: "Coordinates must be paired" });
  }
  if (value.latitude !== undefined &&
      (value.latitude < -90 || value.latitude > 90)) {
    context.addIssue({ code: "custom", message: "Invalid latitude" });
  }
  if (value.longitude !== undefined &&
      (value.longitude < -180 || value.longitude > 180)) {
    context.addIssue({ code: "custom", message: "Invalid longitude" });
  }
});

export function createParkingHandler(
  service: ParkingService,
): ParkingServiceImplementation {
  return {
    createLot: async (request): Promise<Lot> =>
      handleAppError(async () => {
        const value = parse(lotSchema, request);
        const input: CreateLotInput = {
          ...value,
          latitude: value.latitude ?? null,
          longitude: value.longitude ?? null,
        };
        return toProtoLot(await service.createLot(input));
      }),
    listLots: async (request): Promise<ListLotsResponse> =>
      handleAppError(async () => {
        const operatorId = uuid.parse(request.operatorId);
        const lots = await service.listLots(operatorId);
        return { lots: lots.map(toProtoLot) };
      }),
    getLot: async (request): Promise<Lot> =>
      handleAppError(async () => {
        const operatorId = uuid.parse(request.operatorId);
        const lotId = uuid.parse(request.lotId);
        return toProtoLot(await service.getLot(operatorId, lotId));
      }),
    createZone: async (request): Promise<Zone> =>
      handleAppError(async () => {
        const value = parse(z.object({
          operatorId: uuid,
          lotId: uuid,
          code: zoneCode,
        }), request);
        const input: CreateZoneInput = value;
        return toProtoZone(await service.createZone(input));
      }),
    listZones: async (request): Promise<ListZonesResponse> =>
      handleAppError(async () => {
        const operatorId = uuid.parse(request.operatorId);
        const lotId = uuid.parse(request.lotId);
        const zones = await service.listZones(operatorId, lotId);
        return { zones: zones.map(toProtoZone) };
      }),
    createSlots: async (request): Promise<CreateSlotsResponse> =>
      handleAppError(async () => {
        const value = parse(z.object({
          operatorId: uuid,
          zoneId: uuid,
          count: z.number().int().min(1).max(200),
        }), request);
        const slots = await service.createSlots(
          value.operatorId,
          value.zoneId,
          value.count,
        );
        return { slots: slots.map(toProtoSlot) };
      }),
    listSlots: async (request): Promise<ListSlotsResponse> =>
      handleAppError(async () => {
        const operatorId = uuid.parse(request.operatorId);
        const lotId = uuid.parse(request.lotId);
        const slots = await service.listSlots(operatorId, lotId);
        return { slots: slots.map(toProtoSlot) };
      }),
    getSlot: async (request): Promise<Slot> =>
      handleAppError(async () => {
        const operatorId = uuid.parse(request.operatorId);
        const slotId = uuid.parse(request.slotId);
        return toProtoSlot(await service.getSlot(operatorId, slotId));
      }),
    setSlotEnabled: async (request): Promise<Slot> =>
      handleAppError(async () => {
        const operatorId = uuid.parse(request.operatorId);
        const slotId = uuid.parse(request.slotId);
        const enabled = z.boolean().parse(request.enabled);
        return toProtoSlot(
          await service.setSlotEnabled(operatorId, slotId, enabled),
        );
      }),
  };
}

export async function handleAppError<T>(
  action: () => Promise<T>,
): Promise<T> {
  try {
    return await action();
  } catch (error: unknown) {
    if (error instanceof z.ZodError) {
      throw appErrorToGrpcError(
        new ValidationError("VALIDATION_ERROR", "Invalid request"),
      );
    }
    if (error instanceof Error &&
        typeof (error as Partial<AppError>).code === "string") {
      throw appErrorToGrpcError(error as AppError);
    }
    throw error;
  }
}

function parse<TSchema extends z.ZodType>(
  schema: TSchema,
  value: unknown,
): z.infer<TSchema> {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new z.ZodError(result.error.issues);
  }
  return result.data;
}

function toProtoLot(lot: DomainLot): Lot {
  return {
    id: lot.id,
    operatorId: lot.operatorId,
    nameAr: lot.nameAr,
    nameEn: lot.nameEn,
    address: lot.address,
    city: lot.city,
    latitude: lot.latitude ?? 0,
    longitude: lot.longitude ?? 0,
    status: lot.status === "CLOSED"
      ? LotStatus.LOT_STATUS_CLOSED
      : LotStatus.LOT_STATUS_ACTIVE,
  };
}

function toProtoZone(zone: DomainZone): Zone {
  return {
    id: zone.id,
    operatorId: zone.operatorId,
    lotId: zone.lotId,
    code: zone.code,
  };
}

function toProtoSlot(slot: DomainSlot): Slot {
  return {
    id: slot.id,
    operatorId: slot.operatorId,
    lotId: slot.lotId,
    zoneId: slot.zoneId,
    code: slot.code,
    enabled: slot.enabled,
  };
}

export const parkingGrpcServiceDefinition: grpc.ServiceDefinition = {
  createLot: createMethodDefinition("/parking.v1.ParkingService/CreateLot", CreateLotRequest, Lot),
  listLots: createMethodDefinition("/parking.v1.ParkingService/ListLots", ListLotsRequest, ListLotsResponse),
  getLot: createMethodDefinition("/parking.v1.ParkingService/GetLot", GetLotRequest, Lot),
  createZone: createMethodDefinition("/parking.v1.ParkingService/CreateZone", CreateZoneRequest, Zone),
  listZones: createMethodDefinition("/parking.v1.ParkingService/ListZones", ListZonesRequest, ListZonesResponse),
  createSlots: createMethodDefinition("/parking.v1.ParkingService/CreateSlots", CreateSlotsRequest, CreateSlotsResponse),
  listSlots: createMethodDefinition("/parking.v1.ParkingService/ListSlots", ListSlotsRequest, ListSlotsResponse),
  getSlot: createMethodDefinition("/parking.v1.ParkingService/GetSlot", GetSlotRequest, Slot),
  setSlotEnabled: createMethodDefinition("/parking.v1.ParkingService/SetSlotEnabled", SetSlotEnabledRequest, Slot),
};

export function createParkingGrpcAdapter(
  implementation: ParkingServiceImplementation,
): grpc.UntypedServiceImplementation {
  return {
    createLot: createUnaryHandler(implementation.createLot),
    listLots: createUnaryHandler(implementation.listLots),
    getLot: createUnaryHandler(implementation.getLot),
    createZone: createUnaryHandler(implementation.createZone),
    listZones: createUnaryHandler(implementation.listZones),
    createSlots: createUnaryHandler(implementation.createSlots),
    listSlots: createUnaryHandler(implementation.listSlots),
    getSlot: createUnaryHandler(implementation.getSlot),
    setSlotEnabled: createUnaryHandler(implementation.setSlotEnabled),
  };
}

interface MessageFns<T> {
  encode(message: T): { finish(): Uint8Array };
  decode(input: Uint8Array): T;
}

function createMethodDefinition<Request, Response>(
  path: string,
  requestType: MessageFns<Request>,
  responseType: MessageFns<Response>,
): grpc.MethodDefinition<Request, Response> {
  return {
    path,
    requestStream: false,
    responseStream: false,
    requestSerialize: (value) =>
      Buffer.from(requestType.encode(value).finish()),
    requestDeserialize: (value) =>
      requestType.decode(new Uint8Array(value)),
    responseSerialize: (value) =>
      Buffer.from(responseType.encode(value).finish()),
    responseDeserialize: (value) =>
      responseType.decode(new Uint8Array(value)),
  };
}

function createUnaryHandler<Request, Response>(
  action: (
    request: Request,
    context: CallContext,
  ) => Promise<Response>,
): grpc.handleUnaryCall<Request, Response> {
  return (
    call: grpc.ServerUnaryCall<Request, Response>,
    callback: grpc.sendUnaryData<Response>,
  ): void => {
    void action(call.request, {} as CallContext).then(
      (response) => callback(null, response),
      (error: unknown) =>
        callback(error as grpc.ServerErrorResponse, null),
    );
  };
}
