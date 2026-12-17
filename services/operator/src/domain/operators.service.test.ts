import { describe, expect, it } from "vitest";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "@parking/grpc-kit";
import { OperatorsService } from "./operators.service.js";
import type { OperatorsRepository } from "./ports.js";
import type {
  CreateOperatorInput,
  Governorate,
  Membership,
  MemberRole,
  Operator,
  OperatorStatus,
  UpdateOperatorInput,
} from "./operator.types.js";

class InMemoryOperatorsRepository implements OperatorsRepository {
  public readonly operators = new Map<string, Operator>();
  public readonly memberships = new Map<string, Membership>();

  public async listGovernorates(): Promise<Governorate[]> {
    return [{ code: "EG-C", nameEn: "Cairo", nameAr: "القاهرة" }];
  }

  public async governorateExists(code: string): Promise<boolean> {
    return code === "EG-C";
  }

  public async createWithOwner(input: CreateOperatorInput): Promise<Operator> {
    if ([...this.operators.values()].some((item) => item.slug === input.slug)) {
      throw new ConflictError(
        "OPERATOR_SLUG_TAKEN",
        "Operator slug already taken",
      );
    }
    const operator = makeOperator(input.slug);
    this.operators.set(operator.id, operator);
    this.memberships.set(
      key(operator.id, input.ownerUserId),
      makeMembership(operator.id, input.ownerUserId, "OWNER"),
    );
    return operator;
  }

  public async findBySlug(slug: string): Promise<Operator | null> {
    return [...this.operators.values()].find((item) => item.slug === slug) ?? null;
  }

  public async findById(id: string): Promise<Operator | null> {
    return this.operators.get(id) ?? null;
  }

  public async list(governorateCode?: string): Promise<Operator[]> {
    const values = [...this.operators.values()];
    return governorateCode
      ? values.filter((item) => item.governorateCode === governorateCode)
      : values;
  }

  public async update(input: UpdateOperatorInput): Promise<Operator> {
    const operator = this.operators.get(input.operatorId);
    if (!operator) {
      throw new NotFoundError("OPERATOR_NOT_FOUND", "Operator not found");
    }
    const updated = { ...operator, ...input, operatorId: undefined };
    this.operators.set(operator.id, updated);
    return updated;
  }

  public async setStatus(
    operatorId: string,
    status: OperatorStatus,
  ): Promise<Operator> {
    const operator = this.operators.get(operatorId);
    if (!operator) {
      throw new NotFoundError("OPERATOR_NOT_FOUND", "Operator not found");
    }
    const updated = { ...operator, status };
    this.operators.set(operatorId, updated);
    return updated;
  }

  public async getMembership(
    operatorId: string,
    userId: string,
  ): Promise<Membership | null> {
    return this.memberships.get(key(operatorId, userId)) ?? null;
  }

  public async addMember(
    operatorId: string,
    userId: string,
    role: MemberRole,
  ): Promise<Membership> {
    const membershipKey = key(operatorId, userId);
    if (this.memberships.has(membershipKey)) {
      throw new ConflictError(
        "MEMBER_ALREADY_EXISTS",
        "Member already exists",
      );
    }
    const membership = makeMembership(operatorId, userId, role);
    this.memberships.set(membershipKey, membership);
    return membership;
  }
}

function makeOperator(slug: string): Operator {
  return {
    id: crypto.randomUUID(),
    slug,
    nameAr: "نظام القاهرة",
    nameEn: "Cairo Parking",
    governorateCode: "EG-C",
    contactPhone: "+201234567890",
    brandColor: "#2563EB",
    logoUrl: "",
    defaultLanguage: "ar",
    maxReservationMinutes: 60,
    status: "ACTIVE",
    createdAt: new Date(),
  };
}

function makeMembership(
  operatorId: string,
  userId: string,
  role: MemberRole,
): Membership {
  return { operatorId, userId, role, createdAt: new Date() };
}

function key(operatorId: string, userId: string): string {
  return `${operatorId}:${userId}`;
}

function createService(): {
  service: OperatorsService;
  repository: InMemoryOperatorsRepository;
} {
  const repository = new InMemoryOperatorsRepository();
  return { service: new OperatorsService(repository), repository };
}

const createInput: CreateOperatorInput = {
  ownerUserId: "10000000-0000-4000-8000-000000000001",
  slug: "cairo-parking",
  nameAr: "نظام القاهرة",
  nameEn: "Cairo Parking",
  governorateCode: "EG-C",
  contactPhone: "+201234567890",
};

describe("OperatorsService", () => {
  it("creates an operator", async () => {
    const { service } = createService();
    const operator = await service.createOperator(createInput);
    expect(operator.slug).toBe("cairo-parking");
  });

  it("returns a conflict for duplicate slug", async () => {
    const { service } = createService();
    await service.createOperator(createInput);
    await expect(service.createOperator(createInput)).rejects.toBeInstanceOf(
      ConflictError,
    );
  });

  it("returns membership for a member", async () => {
    const { service } = createService();
    const operator = await service.createOperator(createInput);
    const membership = await service.getMembership(
      operator.id,
      createInput.ownerUserId,
    );
    expect(membership.role).toBe("OWNER");
  });

  it("returns not found for a missing membership", async () => {
    const { service } = createService();
    const operator = await service.createOperator(createInput);
    await expect(
      service.getMembership(
        operator.id,
        "10000000-0000-4000-8000-000000000099",
      ),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it("returns conflict for a duplicate member", async () => {
    const { service } = createService();
    const operator = await service.createOperator(createInput);
    await expect(
      service.addMember(operator.id, createInput.ownerUserId, "MANAGER"),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("rejects invalid update values", async () => {
    const { service } = createService();
    const operator = await service.createOperator(createInput);
    await expect(
      service.update({
        operatorId: operator.id,
        nameAr: "نظام القاهرة",
        nameEn: "Cairo Parking",
        contactPhone: "+201234567890",
        brandColor: "#2563EB",
        logoUrl: "",
        defaultLanguage: "ar",
        maxReservationMinutes: -1,
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("changes operator status", async () => {
    const { service } = createService();
    const operator = await service.createOperator(createInput);
    const suspended = await service.setStatus(operator.id, "SUSPENDED");
    expect(suspended.status).toBe("SUSPENDED");
  });
});
