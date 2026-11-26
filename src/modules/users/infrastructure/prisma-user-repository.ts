import type { PrismaClient } from '@prisma/client';
import type { Role, User, UserWithHash } from '../domain/entities';
import type { UserRepository } from '../domain/ports';

const select = { id: true, name: true, email: true, role: true } as const;
const toUser = (u: { id: string; name: string; email: string; role: string }): User => ({
  id: u.id,
  name: u.name,
  email: u.email,
  role: u.role as Role,
});

export class PrismaUserRepository implements UserRepository {
  constructor(private readonly db: PrismaClient) {}

  async findByEmail(email: string): Promise<UserWithHash | null> {
    const u = await this.db.user.findUnique({ where: { email }, select: { ...select, passwordHash: true } });
    return u ? { ...toUser(u), passwordHash: u.passwordHash } : null;
  }

  async findById(id: string): Promise<User | null> {
    const u = await this.db.user.findUnique({ where: { id }, select });
    return u ? toUser(u) : null;
  }

  async create(data: { name: string; email: string; passwordHash: string }): Promise<User> {
    return toUser(await this.db.user.create({ data: { ...data, role: 'CUSTOMER' }, select }));
  }
}
