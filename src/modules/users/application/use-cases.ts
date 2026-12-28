import { randomUUID } from 'node:crypto';
import { AppError } from '@/shared/errors';
import { err, ok, type Result } from '@/shared/result';
import type { User } from '../domain/entities';
import type {
  AccessTokenService,
  OpaqueTokens,
  PasswordHasher,
  RefreshTokenRepository,
  UserRepository,
} from '../domain/ports';

export interface Session {
  user: User;
  accessToken: string;
  refreshToken: string;
  refreshExpiresAt: Date;
}

const DAY_MS = 86_400_000;

/** Emite access + refresh token. Reutilizado por registro, login y refresh. */
export class SessionIssuer {
  constructor(
    private readonly access: AccessTokenService,
    private readonly opaque: OpaqueTokens,
    private readonly refreshRepo: RefreshTokenRepository,
    private readonly refreshTtlDays: number,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async issue(user: User, familyId: string = randomUUID()): Promise<Session> {
    const { raw, hash } = this.opaque.generate();
    const refreshExpiresAt = new Date(this.now().getTime() + this.refreshTtlDays * DAY_MS);
    await this.refreshRepo.create({ userId: user.id, familyId, tokenHash: hash, expiresAt: refreshExpiresAt });
    return { user, accessToken: this.access.sign(user), refreshToken: raw, refreshExpiresAt };
  }
}

export class RegisterUser {
  constructor(
    private readonly users: UserRepository,
    private readonly hasher: PasswordHasher,
    private readonly sessions: SessionIssuer,
  ) {}

  async execute(input: { name: string; email: string; password: string }): Promise<Result<Session>> {
    const email = input.email.trim().toLowerCase();
    if (await this.users.findByEmail(email)) {
      return err(new AppError('CONFLICT', 'Email already registered'));
    }
    const passwordHash = await this.hasher.hash(input.password);
    const user = await this.users.create({ name: input.name.trim(), email, passwordHash });
    return ok(await this.sessions.issue(user));
  }
}

export class LoginUser {
  constructor(
    private readonly users: UserRepository,
    private readonly hasher: PasswordHasher,
    private readonly sessions: SessionIssuer,
  ) {}

  async execute(input: { email: string; password: string }): Promise<Result<Session>> {
    const found = await this.users.findByEmail(input.email.trim().toLowerCase());
    const valid = found && (await this.hasher.compare(input.password, found.passwordHash));
    if (!found || !valid) return err(new AppError('INVALID_CREDENTIALS', 'Invalid email or password'));
    const user: User = { id: found.id, name: found.name, email: found.email, role: found.role };
    return ok(await this.sessions.issue(user));
  }
}

/** Rota el refresh token. Reutilizar uno ya rotado revoca toda la familia. */
export class RefreshSession {
  constructor(
    private readonly users: UserRepository,
    private readonly opaque: OpaqueTokens,
    private readonly refreshRepo: RefreshTokenRepository,
    private readonly sessions: SessionIssuer,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async execute(rawToken: string | null | undefined): Promise<Result<Session>> {
    const invalid = () => err(new AppError('INVALID_REFRESH', 'Invalid refresh token'));
    if (!rawToken) return invalid();
    const rec = await this.refreshRepo.findByHash(this.opaque.hash(rawToken));
    if (!rec) return invalid();
    if (rec.revokedAt) {
      await this.refreshRepo.revokeFamily(rec.familyId); // reutilizacion detectada
      return invalid();
    }
    if (rec.expiresAt.getTime() <= this.now().getTime()) return invalid();
    const user = await this.users.findById(rec.userId);
    if (!user) return invalid();
    await this.refreshRepo.revoke(rec.id);
    return ok(await this.sessions.issue(user, rec.familyId));
  }
}

export class LogoutUser {
  constructor(
    private readonly opaque: OpaqueTokens,
    private readonly refreshRepo: RefreshTokenRepository,
  ) {}

  async execute(rawToken: string | null | undefined): Promise<Result<null>> {
    if (rawToken) {
      const rec = await this.refreshRepo.findByHash(this.opaque.hash(rawToken));
      if (rec) await this.refreshRepo.revokeFamily(rec.familyId);
    }
    return ok(null);
  }
}

/** Resuelve el usuario autenticado a partir de un header Authorization. */
export class AuthenticateUser {
  constructor(
    private readonly users: UserRepository,
    private readonly access: AccessTokenService,
  ) {}

  async execute(authorizationHeader: string | null): Promise<Result<User>> {
    const unauthorized = () => err(new AppError('UNAUTHORIZED', 'Missing or invalid token'));
    const match = authorizationHeader?.match(/^Bearer\s+(.+)$/i);
    if (!match) return unauthorized();
    const userId = this.access.verify(match[1]);
    if (!userId) return unauthorized();
    const user = await this.users.findById(userId);
    return user ? ok(user) : unauthorized();
  }
}

/** Consulta de un usuario por id (la usa el modulo orders, via su API publica, para notificar por correo). */
export class GetUserById {
  constructor(private readonly users: UserRepository) {}
  async execute(id: string): Promise<User | null> {
    return this.users.findById(id);
  }
}
