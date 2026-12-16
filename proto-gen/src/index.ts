export {
  PlatformRole,
  platformRoleFromJSON,
  platformRoleToJSON,
  IdentityServiceDefinition,
  type IdentityServiceImplementation,
  type IdentityServiceClient,
  User,
  RegisterRequest,
  LoginRequest,
  AuthResponse,
  GetUserRequest,
  FindUserByEmailRequest,
} from "./generated/parking/v1/identity.js";
export * as operator from "./generated/parking/v1/operator.js";
export * as parking from "./generated/parking/v1/parking.js";
export * as reservation from "./generated/parking/v1/reservation.js";
