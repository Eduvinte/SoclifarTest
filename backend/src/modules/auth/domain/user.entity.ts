export enum UserRole {
  USER = 'USER',
  ADMIN = 'ADMIN',
}

export class User {
  constructor(
    readonly id: string,
    readonly name: string,
    readonly email: string,
    readonly passwordHash: string,
    readonly role: UserRole,
  ) {}

  toSafe() {
    return { id: this.id, name: this.name, email: this.email, role: this.role };
  }
}
