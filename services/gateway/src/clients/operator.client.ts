import { createGrpcChannel, createGrpcClientFactory } from "@parking/grpc-kit";
import { OperatorServiceDefinition } from "@parking/proto-gen";
import type {
  ListGovernoratesRequest,
  ListGovernoratesResponse,
  ListOperatorsRequest,
  ListOperatorsResponse,
  GetOperatorBySlugRequest,
  GetOperatorRequest,
  GetMembershipRequest,
  CreateOperatorRequest,
  UpdateOperatorRequest,
  SetOperatorStatusRequest,
  AddMemberRequest,
  Operator,
  Membership,
} from "@parking/proto-gen";

export class OperatorClient {
  private readonly client: {
    listGovernorates(
      request: ListGovernoratesRequest,
    ): Promise<ListGovernoratesResponse>;
    listOperators(
      request: ListOperatorsRequest,
    ): Promise<ListOperatorsResponse>;
    getOperatorBySlug(request: GetOperatorBySlugRequest): Promise<Operator>;
    getOperator(request: GetOperatorRequest): Promise<Operator>;
    getMembership(request: GetMembershipRequest): Promise<Membership>;
    createOperator(request: CreateOperatorRequest): Promise<Operator>;
    updateOperator(request: UpdateOperatorRequest): Promise<Operator>;
    setOperatorStatus(request: SetOperatorStatusRequest): Promise<Operator>;
    addMember(request: AddMemberRequest): Promise<Membership>;
  };

  public constructor(address: string, requestId?: string) {
    const channel = createGrpcChannel(address);
    this.client = createGrpcClientFactory(requestId).create(
      OperatorServiceDefinition,
      channel,
    );
  }

  public async listGovernorates(
    request: ListGovernoratesRequest,
  ): Promise<ListGovernoratesResponse> {
    return this.client.listGovernorates(request);
  }

  public async listOperators(
    request: ListOperatorsRequest,
  ): Promise<ListOperatorsResponse> {
    return this.client.listOperators(request);
  }

  public async getOperatorBySlug(
    request: GetOperatorBySlugRequest,
  ): Promise<Operator> {
    return this.client.getOperatorBySlug(request);
  }

  public async getOperator(request: GetOperatorRequest): Promise<Operator> {
    return this.client.getOperator(request);
  }

  public async getMembership(
    request: GetMembershipRequest,
  ): Promise<Membership> {
    return this.client.getMembership(request);
  }

  public async createOperator(
    request: CreateOperatorRequest,
  ): Promise<Operator> {
    return this.client.createOperator(request);
  }

  public async updateOperator(
    request: UpdateOperatorRequest,
  ): Promise<Operator> {
    return this.client.updateOperator(request);
  }

  public async setOperatorStatus(
    request: SetOperatorStatusRequest,
  ): Promise<Operator> {
    return this.client.setOperatorStatus(request);
  }

  public async addMember(request: AddMemberRequest): Promise<Membership> {
    return this.client.addMember(request);
  }
}
