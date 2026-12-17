export type ConflictKind = "unique" | "wrong_state";

export abstract class AppError extends Error {
  public readonly httpStatus: number;
  public readonly code: string;

  protected constructor(httpStatus: number, code: string, message: string) {
    super(message);
    this.name = new.target.name;
    this.httpStatus = httpStatus;
    this.code = code;
  }
}

export class ValidationError extends AppError {
  public constructor(code: string, message: string) {
    super(400, code, message);
  }
}

export class UnauthorizedError extends AppError {
  public constructor(code: string, message: string) {
    super(401, code, message);
  }
}

export class ForbiddenError extends AppError {
  public constructor(code: string, message: string) {
    super(403, code, message);
  }
}

export class NotFoundError extends AppError {
  public constructor(code: string, message: string) {
    super(404, code, message);
  }
}

export class ConflictError extends AppError {
  public readonly kind: ConflictKind;

  public constructor(
    code: string,
    message: string,
    kind: ConflictKind = "unique",
  ) {
    super(409, code, message);
    this.kind = kind;
  }
}

export class UnavailableError extends AppError {
  public constructor(
    code: string = "DEPENDENCY_UNAVAILABLE",
    message: string = "Dependency unavailable",
  ) {
    super(503, code, message);
  }
}
