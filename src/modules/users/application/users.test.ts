import { describe, expect, it } from 'vitest';
import { AuthenticateUser, LoginUser, LogoutUser, RefreshSession, RegisterUser, SessionIssuer } from './use-cases';
import type { AccessTokenService, OpaqueTokens, PasswordHasher, RefreshTokenRepository, UserRepository } from '../domain/ports';
import type { RefreshTokenRecord, UserWithHash } from '../domain/entities';

function setup() {
  const db: UserWithHash[] = [];
  const tokensDb: RefreshTokenRecord[] = [];
  let n = 0;
  const repo: UserRepository = {
    findByEmail: async (e) => db.find((u) => u.email === e) ?? null,
    findById: async (id) => {
      const u = db.find((x) => x.id === id);
      return u ? { id: u.id, name: u.name, email: u.email, role: u.role } : null;
    },
    create: async (d) => {
      const u: UserWithHash = { id: `u${db.length + 1}`, role: 'CUSTOMER', ...d };
      db.push(u);
      return { id: u.id, name: u.name, email: u.email, role: u.role };
    },
  };
  const hasher: PasswordHasher = { hash: async (p) => `h:${p}`, compare: async (p, h) => h === `h:${p}` };
  const access: AccessTokenService = {
    sign: (u) => `tok-${u.id}`,
    verify: (t) => (t.startsWith('tok-') ? t.slice(4) : null),
  };
  const opaque: OpaqueTokens = {
    generate: () => {
      const raw = `raw${++n}`;
      return { raw, hash: `H(${raw})` };
    },
    hash: (r) => `H(${r})`,
  };
  const refreshRepo: RefreshTokenRepository = {
    create: async (d) => {
      const r = { id: `t${tokensDb.length + 1}`, revokedAt: null, ...d };
      tokensDb.push(r);
      return r;
    },
    findByHash: async (h) => tokensDb.find((t) => t.tokenHash === h) ?? null,
    revoke: async (id) => {
      tokensDb.find((t) => t.id === id)!.revokedAt = new Date();
    },
    revokeFamily: async (f) => {
      tokensDb.filter((t) => t.familyId === f).forEach((t) => (t.revokedAt ??= new Date()));
    },
  };
  const sessions = new SessionIssuer(access, opaque, refreshRepo, 7);
  return {
    db,
    tokensDb,
    register: new RegisterUser(repo, hasher, sessions),
    login: new LoginUser(repo, hasher, sessions),
    refresh: new RefreshSession(repo, opaque, refreshRepo, sessions),
    logout: new LogoutUser(opaque, refreshRepo),
    auth: new AuthenticateUser(repo, access),
  };
}

describe('users / auth use cases', () => {
  it('registra, normaliza email, rol CUSTOMER y no guarda la contrasena en claro', async () => {
    const { db, register, tokensDb } = setup();
    const r = await register.execute({ name: 'Ana', email: 'ANA@Mail.com', password: 'secret123' });
    expect(r.ok && r.value.user).toMatchObject({ email: 'ana@mail.com', role: 'CUSTOMER' });
    expect(db[0].passwordHash).toBe('h:secret123');
    expect(tokensDb[0].tokenHash).not.toBe(r.ok && r.value.refreshToken); // solo se guarda el hash
  });

  it('rechaza email duplicado', async () => {
    const { register } = setup();
    await register.execute({ name: 'Ana', email: 'a@a.com', password: 'secret123' });
    const r = await register.execute({ name: 'Ana2', email: 'a@a.com', password: 'secret123' });
    expect(!r.ok && r.error.code).toBe('CONFLICT');
  });

  it('login correcto e incorrecto', async () => {
    const { register, login } = setup();
    await register.execute({ name: 'Ana', email: 'a@a.com', password: 'secret123' });
    expect((await login.execute({ email: 'a@a.com', password: 'secret123' })).ok).toBe(true);
    const bad = await login.execute({ email: 'a@a.com', password: 'wrong' });
    expect(!bad.ok && bad.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('refresh rota el token y mantiene la familia', async () => {
    const { register, refresh, tokensDb } = setup();
    const reg = await register.execute({ name: 'Ana', email: 'a@a.com', password: 'secret123' });
    const first = reg.ok ? reg.value.refreshToken : '';
    const r = await refresh.execute(first);
    expect(r.ok && r.value.refreshToken).not.toBe(first);
    expect(tokensDb).toHaveLength(2);
    expect(tokensDb[0].revokedAt).not.toBeNull();
    expect(tokensDb[1].familyId).toBe(tokensDb[0].familyId);
  });

  it('reutilizar un refresh token viejo revoca toda la familia', async () => {
    const { register, refresh, tokensDb } = setup();
    const reg = await register.execute({ name: 'Ana', email: 'a@a.com', password: 'secret123' });
    const first = reg.ok ? reg.value.refreshToken : '';
    const second = await refresh.execute(first);
    const reuse = await refresh.execute(first);
    expect(!reuse.ok && reuse.error.code).toBe('INVALID_REFRESH');
    expect(tokensDb.every((t) => t.revokedAt)).toBe(true);
    const newer = await refresh.execute(second.ok ? second.value.refreshToken : '');
    expect(!newer.ok && newer.error.code).toBe('INVALID_REFRESH');
  });

  it('refresh invalido o expirado falla; logout revoca', async () => {
    const { register, refresh, logout, tokensDb } = setup();
    expect(!(await refresh.execute(undefined)).ok).toBe(true);
    expect(!(await refresh.execute('nope')).ok).toBe(true);
    const reg = await register.execute({ name: 'Ana', email: 'a@a.com', password: 'secret123' });
    const raw = reg.ok ? reg.value.refreshToken : '';
    tokensDb[0].expiresAt = new Date(Date.now() - 1000);
    const exp = await refresh.execute(raw);
    expect(!exp.ok && exp.error.code).toBe('INVALID_REFRESH');
    tokensDb[0].expiresAt = new Date(Date.now() + 100000);
    await logout.execute(raw);
    expect(tokensDb[0].revokedAt).not.toBeNull();
  });

  it('autentica con Bearer valido y rechaza invalidos', async () => {
    const { register, auth } = setup();
    const reg = await register.execute({ name: 'Ana', email: 'a@a.com', password: 'secret123' });
    const token = reg.ok ? reg.value.accessToken : '';
    expect((await auth.execute(`Bearer ${token}`)).ok).toBe(true);
    expect((await auth.execute(null)).ok).toBe(false);
    expect((await auth.execute('Bearer garbage')).ok).toBe(false);
  });
});
