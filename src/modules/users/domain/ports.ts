import type { RefreshTokenRecord, User, UserWithHash } from './entities';

export interface UserRepository {
  findByEmail(email: string): Promise<UserWithHash | null>;
  findById(id: string): Promise<User | null>;
  create(data: { name: string; email: string; passwordHash: string }): Promise<User>;
}

export interface PasswordHasher {
  hash(plain: string): Promise<string>;
  compare(plain: string, hash: string): Promise<boolean>;
}

/** Access token (JWT corto). */
export interface AccessTokenService {
  sign(user: User): string;
  /** Devuelve el userId o null si el token es invalido/expirado. */
  verify(token: string): string | null;
}

/** Refresh token opaco: se entrega en claro una vez y solo se persiste su hash. */
export interface OpaqueTokens {
  generate(): { raw: string; hash: string };
  hash(raw: string): string;
}

export interface RefreshTokenRepository {
  create(data: { userId: string; familyId: string; tokenHash: string; expiresAt: Date }): Promise<RefreshTokenRecord>;
  findByHash(tokenHash: string): Promise<RefreshTokenRecord | null>;
  revoke(id: string): Promise<void>;
  revokeFamily(familyId: string): Promise<void>;
}
