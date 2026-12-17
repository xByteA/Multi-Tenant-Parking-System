import * as grpc from "@grpc/grpc-js";
import type { CallContext } from "nice-grpc-common";
import { z } from "zod";
import {
  appErrorToGrpcError,
  ValidationError,
  type AppError,
} from "@parking/grpc-kit";
import {
  MemberRole,
  OperatorStatus,
  Governorate,
  Operator,
  Membership,
  ListGovernoratesRequest,
  ListGovernoratesResponse,
  CreateOperatorRequest,
  GetOperatorBySlugRequest,
  GetOperatorRequest,
  ListOperatorsRequest,
  ListOperatorsResponse,
  UpdateOperatorRequest,
  SetOperatorStatusRequest,
  GetMembershipRequest,
  AddMemberRequest,
  type OperatorServiceImplementation,
} from "@parking/proto-gen";
import type { OperatorsService } from "../domain/operators.service.js";
import type {
  CreateOperatorInput,
  Operator as DomainOperator,
  Membership as DomainMembership,
  MemberRole as DomainMemberRole,
  OperatorStatus as DomainOperatorStatus,
} from "../domain/operator.types.js";

const slugSchema = z.string().regex(/^[a-z0-9-]{3,40}$/);
const phoneSchema = z.union([
  z.literal(""),
  z.string().regex(/^\+20[0-9]{10}$/),
]);
const colorSchema = z.string().regex(/^#[0-9A-Fa-f]{6}$/);
const uuidSchema = z.string().uuid();

const createSchema = z.object({
  ownerUserId: uuidSchema,
  slug: slugSchema,
  nameAr: z.string().trim().min(2).max(100),
  nameEn: z.string().trim().min(2).max(100),
  governorateCode: z.string().trim().min(1),
  contactPhone: phoneSchema.optional(),
});

const updateSchema = z.object({
  operatorId: uuidSchema,
  nameAr: z.string().trim().min(2).max(100),
  nameEn: z.string().trim().min(2).max(100),
  contactPhone: phoneSchema,
  brandColor: colorSchema,
  logoUrl: z.string().trim().max(2048),
  defaultLanguage: z.enum(["ar", "en"]),
  maxReservationMinutes: z.number().int().min(0),
});

export function createOperatorHandler(
  service: OperatorsService,
): OperatorServiceImplementation {
  return {
    listGovernorates: async (): Promise<ListGovernoratesResponse> =>
      handleAppError(async () => ({
        governorates: (await service.listGovernorates()).map(
          toProtoGovernorate,
        ),
      })),
    createOperator: async (request): Promise<Operator> =>
      handleAppError(async () => {
        const value = parse(createSchema, request);
        const input: CreateOperatorInput = {
          ...value,
          contactPhone: value.contactPhone ?? "",
        };
        return toProtoOperator(await service.createOperator(input));
      }),
    getOperatorBySlug: async (request): Promise<Operator> =>
      handleAppError(async () => {
        const slug = slugSchema.parse(request.slug);
        return toProtoOperator(await service.getBySlug(slug));
      }),
    getOperator: async (request): Promise<Operator> =>
      handleAppError(async () => {
        const id = uuidSchema.parse(request.operatorId);
        return toProtoOperator(await service.getById(id));
      }),
    listOperators: async (request): Promise<ListOperatorsResponse> =>
      handleAppError(async () => {
        const governorateCode = z
          .string()
          .trim()
          .optional()
          .parse(request.governorateCode || undefined);
        const operators = await service.list(governorateCode);
        return { operators: operators.map(toProtoOperator) };
      }),
    updateOperator: async (request): Promise<Operator> =>
      handleAppError(async () => {
        const input = parse(updateSchema, request);
        return toProtoOperator(await service.update(input));
      }),
    setOperatorStatus: async (request): Promise<Operator> =>
      handleAppError(async () => {
        const operatorId = uuidSchema.parse(request.operatorId);
        const status = toDomainStatus(request.status);
        return toProtoOperator(await service.setStatus(operatorId, status));
      }),
    getMembership: async (request): Promise<Membership> =>
      handleAppError(async () => {
        const operatorId = uuidSchema.parse(request.operatorId);
        const userId = uuidSchema.parse(request.userId);
        return toProtoMembership(
          await service.getMembership(operatorId, userId),
        );
      }),
    addMember: async (request): Promise<Membership> =>
      handleAppError(async () => {
        const operatorId = uuidSchema.parse(request.operatorId);
        const userId = uuidSchema.parse(request.userId);
        const role = toDomainMemberRole(request.role);
        return toProtoMembership(
          await service.addMember(operatorId, userId, role),
        );
      }),
  };
}

export async function handleAppError<T>(action: () => Promise<T>): Promise<T> {
  try {
    return await action();
  } catch (error: unknown) {
    if (error instanceof z.ZodError) {
      throw appErrorToGrpcError(
        new ValidationError("VALIDATION_ERROR", "Invalid request"),
      );
    }
    if (
      error instanceof Error &&
      typeof (error as Partial<AppError>).code === "string"
    ) {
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

function toProtoGovernorate(governorate: {
  code: string;
  nameEn: string;
  nameAr: string;
}): Governorate {
  return {
    code: governorate.code,
    nameEn: governorate.nameEn,
    nameAr: governorate.nameAr,
  };
}

function toProtoOperator(operator: DomainOperator): Operator {
  return {
    id: operator.id,
    slug: operator.slug,
    nameAr: operator.nameAr,
    nameEn: operator.nameEn,
    governorateCode: operator.governorateCode,
    contactPhone: operator.contactPhone,
    brandColor: operator.brandColor,
    logoUrl: operator.logoUrl,
    defaultLanguage: operator.defaultLanguage,
    maxReservationMinutes: operator.maxReservationMinutes,
    status:
      operator.status === "SUSPENDED"
        ? OperatorStatus.OPERATOR_STATUS_SUSPENDED
        : OperatorStatus.OPERATOR_STATUS_ACTIVE,
  };
}

function toProtoMembership(membership: DomainMembership): Membership {
  return {
    operatorId: membership.operatorId,
    userId: membership.userId,
    role:
      membership.role === "OWNER"
        ? MemberRole.MEMBER_ROLE_OWNER
        : MemberRole.MEMBER_ROLE_MANAGER,
  };
}

function toDomainStatus(status: OperatorStatus): DomainOperatorStatus {
  return status === OperatorStatus.OPERATOR_STATUS_SUSPENDED
    ? "SUSPENDED"
    : "ACTIVE";
}

function toDomainMemberRole(role: MemberRole): DomainMemberRole {
  return role === MemberRole.MEMBER_ROLE_OWNER ? "OWNER" : "MANAGER";
}

export const operatorGrpcServiceDefinition: grpc.ServiceDefinition = {
  listGovernorates: createMethodDefinition(
    "/parking.v1.OperatorService/ListGovernorates",
    ListGovernoratesRequest,
    ListGovernoratesResponse,
  ),
  createOperator: createMethodDefinition(
    "/parking.v1.OperatorService/CreateOperator",
    CreateOperatorRequest,
    Operator,
  ),
  getOperatorBySlug: createMethodDefinition(
    "/parking.v1.OperatorService/GetOperatorBySlug",
    GetOperatorBySlugRequest,
    Operator,
  ),
  getOperator: createMethodDefinition(
    "/parking.v1.OperatorService/GetOperator",
    GetOperatorRequest,
    Operator,
  ),
  listOperators: createMethodDefinition(
    "/parking.v1.OperatorService/ListOperators",
    ListOperatorsRequest,
    ListOperatorsResponse,
  ),
  updateOperator: createMethodDefinition(
    "/parking.v1.OperatorService/UpdateOperator",
    UpdateOperatorRequest,
    Operator,
  ),
  setOperatorStatus: createMethodDefinition(
    "/parking.v1.OperatorService/SetOperatorStatus",
    SetOperatorStatusRequest,
    Operator,
  ),
  getMembership: createMethodDefinition(
    "/parking.v1.OperatorService/GetMembership",
    GetMembershipRequest,
    Membership,
  ),
  addMember: createMethodDefinition(
    "/parking.v1.OperatorService/AddMember",
    AddMemberRequest,
    Membership,
  ),
};

export function createOperatorGrpcAdapter(
  implementation: OperatorServiceImplementation,
): grpc.UntypedServiceImplementation {
  return {
    listGovernorates: createUnaryHandler(implementation.listGovernorates),
    createOperator: createUnaryHandler(implementation.createOperator),
    getOperatorBySlug: createUnaryHandler(implementation.getOperatorBySlug),
    getOperator: createUnaryHandler(implementation.getOperator),
    listOperators: createUnaryHandler(implementation.listOperators),
    updateOperator: createUnaryHandler(implementation.updateOperator),
    setOperatorStatus: createUnaryHandler(implementation.setOperatorStatus),
    getMembership: createUnaryHandler(implementation.getMembership),
    addMember: createUnaryHandler(implementation.addMember),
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
    requestDeserialize: (value) => requestType.decode(new Uint8Array(value)),
    responseSerialize: (value) =>
      Buffer.from(responseType.encode(value).finish()),
    responseDeserialize: (value) => responseType.decode(new Uint8Array(value)),
  };
}

function createUnaryHandler<Request, Response>(
  action: (request: Request, context: CallContext) => Promise<Response>,
): grpc.handleUnaryCall<Request, Response> {
  return (
    call: grpc.ServerUnaryCall<Request, Response>,
    callback: grpc.sendUnaryData<Response>,
  ): void => {
    void action(call.request, {} as CallContext).then(
      (response) => callback(null, response),
      (error: unknown) => callback(error as grpc.ServerErrorResponse, null),
    );
  };
}
