export abstract class DomainError extends Error {
  abstract readonly statusCode: number;

  constructor(message: string) {
    super(message);
    this.name = this.constructor.name;
  }
}

export class BusinessRuleViolationError extends DomainError {
  readonly statusCode = 400;
}

export class UnauthorizedError extends DomainError {
  readonly statusCode = 401;
}

export class CredentialsError extends UnauthorizedError {}

export class ForbiddenError extends DomainError {
  readonly statusCode = 403;
}

export class NotOwnerError extends ForbiddenError {}

export class NotFoundError extends DomainError {
  readonly statusCode = 404;
}

export class ConflictError extends DomainError {
  readonly statusCode = 409;
}

export class OverlapConflictError extends ConflictError {}

export class InvalidStateError extends ConflictError {}
