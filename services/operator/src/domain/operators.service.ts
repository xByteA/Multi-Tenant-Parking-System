import {
  NotFoundError,
  ValidationError,
} from "@parking/grpc-kit";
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

export class OperatorsService {
  public constructor(private readonly repository: OperatorsRepository) {}

  public async listGovernorates(): Promise<Governorate[]> {
    return this.repository.listGovernorates();
  }

  public async createOperator(input: CreateOperatorInput): Promise<Operator> {
    await this.requireGovernorate(input.governorateCode);
    return this.repository.createWithOwner(input);
  }

  public async getBySlug(slug: string): Promise<Operator> {
    const operator = await this.repository.findBySlug(slug);
    return this.requireOperator(operator);
  }

  public async getById(id: string): Promise<Operator> {
    const operator = await this.repository.findById(id);
    return this.requireOperator(operator);
  }

  public async list(governorateCode?: string): Promise<Operator[]> {
    if (governorateCode) {
      await this.requireGovernorate(governorateCode);
    }
    return this.repository.list(governorateCode);
  }

  public async update(input: UpdateOperatorInput): Promise<Operator> {
    if (input.maxReservationMinutes < 0) {
      throw new ValidationError(
        "INVALID_MAX_RESERVATION_MINUTES",
        "maxReservationMinutes must be 0 or greater",
      );
    }
    if (!["ar", "en"].includes(input.defaultLanguage)) {
      throw new ValidationError(
        "INVALID_DEFAULT_LANGUAGE",
        "defaultLanguage must be ar or en",
      );
    }
    const operator = await this.repository.update(input);
    return this.requireOperator(operator);
  }

  public async setStatus(
    operatorId: string,
    status: OperatorStatus,
  ): Promise<Operator> {
    const operator = await this.repository.setStatus(operatorId, status);
    return this.requireOperator(operator);
  }

  public async getMembership(
    operatorId: string,
    userId: string,
  ): Promise<Membership> {
    const membership = await this.repository.getMembership(
      operatorId,
      userId,
    );
    if (!membership) {
      throw new NotFoundError(
        "MEMBERSHIP_NOT_FOUND",
        "Membership not found",
      );
    }
    return membership;
  }

  public async addMember(
    operatorId: string,
    userId: string,
    role: MemberRole,
  ): Promise<Membership> {
    return this.repository.addMember(operatorId, userId, role);
  }

  private async requireGovernorate(code: string): Promise<void> {
    const exists = await this.repository.governorateExists(code);
    if (!exists) {
      throw new ValidationError(
        "GOVERNORATE_NOT_FOUND",
        "Governorate not found",
      );
    }
  }

  private requireOperator(operator: Operator | null): Operator {
    if (!operator) {
      throw new NotFoundError("OPERATOR_NOT_FOUND", "Operator not found");
    }
    return operator;
  }
}
