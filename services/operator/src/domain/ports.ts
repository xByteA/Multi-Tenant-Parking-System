import type {
  CreateOperatorInput,
  Governorate,
  Membership,
  MemberRole,
  Operator,
  OperatorStatus,
  UpdateOperatorInput,
} from "./operator.types.js";

export interface OperatorsRepository {
  listGovernorates(): Promise<Governorate[]>;
  governorateExists(code: string): Promise<boolean>;
  createWithOwner(input: CreateOperatorInput): Promise<Operator>;
  findBySlug(slug: string): Promise<Operator | null>;
  findById(id: string): Promise<Operator | null>;
  list(governorateCode?: string): Promise<Operator[]>;
  update(input: UpdateOperatorInput): Promise<Operator>;
  setStatus(operatorId: string, status: OperatorStatus): Promise<Operator>;
  getMembership(operatorId: string, userId: string): Promise<Membership | null>;
  addMember(operatorId: string, userId: string, role: MemberRole): Promise<Membership>;
}
