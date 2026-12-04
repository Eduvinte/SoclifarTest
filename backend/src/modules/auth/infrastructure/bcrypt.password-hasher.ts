import { Injectable } from '@nestjs/common';
import { compare, hash } from 'bcryptjs';
import { PasswordHasherPort } from '../application/ports/password-hasher.port';

const BCRYPT_COST = 12;

@Injectable()
export class BcryptPasswordHasher implements PasswordHasherPort {
  hash(password: string): Promise<string> {
    return hash(password, BCRYPT_COST);
  }

  compare(password: string, hashValue: string): Promise<boolean> {
    return compare(password, hashValue);
  }
}
