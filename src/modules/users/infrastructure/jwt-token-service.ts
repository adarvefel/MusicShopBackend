import jwt, { type SignOptions } from 'jsonwebtoken';
import { createHash, randomBytes } from 'node:crypto';
import type { User } from '../domain/entities';
import type { AccessTokenService, OpaqueTokens } from '../domain/ports';

export class JwtAccessTokenService implements AccessTokenService {
  constructor(
    private readonly secret: string,
    private readonly expiresIn: string,
  ) {}

  sign(user: User): string {
    return jwt.sign({ role: user.role }, this.secret, { subject: user.id, expiresIn: this.expiresIn } as SignOptions);
  }

  verify(token: string): string | null {
    try {
      const payload = jwt.verify(token, this.secret);
      return typeof payload === 'object' && payload.sub ? String(payload.sub) : null;
    } catch {
      return null;
    }
  }
}

export class Sha256OpaqueTokens implements OpaqueTokens {
  hash(raw: string): string {
    return createHash('sha256').update(raw).digest('hex');
  }
  generate() {
    const raw = randomBytes(48).toString('base64url');
    return { raw, hash: this.hash(raw) };
  }
}
