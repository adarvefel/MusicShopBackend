// API publica del modulo users (auth + usuarios) + composition root.
import { prisma } from '@/shared/db/prisma';
import { getConfig } from '@/shared/config';
import { AuthenticateUser, GetUserById, LoginUser, LogoutUser, RefreshSession, RegisterUser, SessionIssuer } from './application/use-cases';
import { BcryptHasher } from './infrastructure/bcrypt-hasher';
import { JwtAccessTokenService, Sha256OpaqueTokens } from './infrastructure/jwt-token-service';
import { PrismaRefreshTokenRepository } from './infrastructure/prisma-refresh-token-repository';
import { PrismaUserRepository } from './infrastructure/prisma-user-repository';

export type { Role, User } from './domain/entities';
export type { Session } from './application/use-cases';
export { loginSchema, registerSchema, toAuthDto, toUserDto } from './presentation/schemas';

let cached: ReturnType<typeof build> | undefined;

function build() {
  const cfg = getConfig();
  const users = new PrismaUserRepository(prisma);
  const refreshRepo = new PrismaRefreshTokenRepository(prisma);
  const hasher = new BcryptHasher();
  const access = new JwtAccessTokenService(cfg.jwtSecret, cfg.accessTokenExpiresIn);
  const opaque = new Sha256OpaqueTokens();
  const sessions = new SessionIssuer(access, opaque, refreshRepo, cfg.refreshTokenTtlDays);
  return {
    register: new RegisterUser(users, hasher, sessions),
    login: new LoginUser(users, hasher, sessions),
    refresh: new RefreshSession(users, opaque, refreshRepo, sessions),
    logout: new LogoutUser(opaque, refreshRepo),
    authenticate: new AuthenticateUser(users, access),
    getById: new GetUserById(users),
  };
}

export function getUsers() {
  return (cached ??= build());
}
