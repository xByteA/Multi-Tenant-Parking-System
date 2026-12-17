import * as grpc from "@grpc/grpc-js";
import type { CallContext } from "nice-grpc-common";
import { z } from "zod";
import {
  appErrorToGrpcError,
  ValidationError,
  type AppError,
} from "@parking/grpc-kit";
import {
  Reservation,
  ReserveRequest,
  ReleaseRequest,
  GetActiveReservationRequest,
  GetActiveReservationResponse,
  ListOccupiedSlotsRequest,
  ListOccupiedSlotsResponse,
  OccupiedSlot,
  type ReservationServiceImplementation,
} from "@parking/proto-gen";
import type { ReservationsService } from "../domain/reservations.service.js";
import type {
  Reservation as DomainReservation,
  ReserveInput,
} from "../domain/reservation.types.js";

const uuid = z.string().uuid();
const plate = z.string().trim().max(20).optional();

export function createReservationHandler(
  service: ReservationsService,
): ReservationServiceImplementation {
  return {
    reserve: async (request): Promise<Reservation> =>
      handleAppError(async () => {
        const value = parse(z.object({
          operatorId: uuid,
          userId: uuid,
          lotId: uuid,
          slotId: uuid,
          vehiclePlate: plate,
        }), request);
        const input: ReserveInput = {
          operatorId: value.operatorId,
          userId: value.userId,
          lotId: value.lotId,
          slotId: value.slotId,
          vehiclePlate: value.vehiclePlate ?? null,
        };
        return toProtoReservation(await service.reserve(input));
      }),
    release: async (request): Promise<Reservation> =>
      handleAppError(async () => {
        const value = parse(z.object({
          operatorId: uuid,
          userId: uuid,
          reservationId: uuid,
        }), request);
        return toProtoReservation(
          await service.release(
            value.operatorId,
            value.userId,
            value.reservationId,
          ),
        );
      }),
    getActiveReservation: async (request): Promise<GetActiveReservationResponse> =>
      handleAppError(async () => {
        const value = parse(z.object({
          operatorId: uuid,
          userId: uuid,
        }), request);
        const reservation = await service.getActive(
          value.operatorId,
          value.userId,
        );
        return {
          reservation: reservation
            ? toProtoReservation(reservation)
            : undefined,
        };
      }),
    listOccupiedSlots: async (request): Promise<ListOccupiedSlotsResponse> =>
      handleAppError(async () => {
        const value = parse(z.object({
          operatorId: uuid,
          lotId: uuid,
        }), request);
        const slots = await service.listOccupied(
          value.operatorId,
          value.lotId,
        );
        return {
          slots: slots.map((slot): OccupiedSlot => ({
            slotId: slot.slotId,
            userId: slot.userId,
          })),
        };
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

function toProtoReservation(
  reservation: DomainReservation,
): Reservation {
  return {
    id: reservation.id,
    operatorId: reservation.operatorId,
    lotId: reservation.lotId,
    slotId: reservation.slotId,
    slotCode: reservation.slotCode,
    userId: reservation.userId,
    vehiclePlate: reservation.vehiclePlate ?? "",
    reservedAt: reservation.reservedAt,
    expiresAt: reservation.expiresAt ?? undefined,
    releasedAt: reservation.releasedAt ?? undefined,
  };
}

export const reservationGrpcServiceDefinition: grpc.ServiceDefinition = {
  reserve: createMethodDefinition(
    "/parking.v1.ReservationService/Reserve",
    ReserveRequest,
    Reservation,
  ),
  release: createMethodDefinition(
    "/parking.v1.ReservationService/Release",
    ReleaseRequest,
    Reservation,
  ),
  getActiveReservation: createMethodDefinition(
    "/parking.v1.ReservationService/GetActiveReservation",
    GetActiveReservationRequest,
    GetActiveReservationResponse,
  ),
  listOccupiedSlots: createMethodDefinition(
    "/parking.v1.ReservationService/ListOccupiedSlots",
    ListOccupiedSlotsRequest,
    ListOccupiedSlotsResponse,
  ),
};

export function createReservationGrpcAdapter(
  implementation: ReservationServiceImplementation,
): grpc.UntypedServiceImplementation {
  return {
    reserve: createUnaryHandler(implementation.reserve),
    release: createUnaryHandler(implementation.release),
    getActiveReservation: createUnaryHandler(
      implementation.getActiveReservation,
    ),
    listOccupiedSlots: createUnaryHandler(
      implementation.listOccupiedSlots,
    ),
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
