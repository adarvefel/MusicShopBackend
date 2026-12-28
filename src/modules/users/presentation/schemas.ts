import { z } from 'zod';
import type { Session } from '../application/use-cases';
import type { User } from '../domain/entities';

export const registerSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(200),
  password: z.string().min(8).max(100),
});

export const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1).max(100),
});

export const toUserDto = (u: User) => ({ id: u.id, name: u.name, email: u.email, role: u.role });

/** register/login: el refresh token viaja SOLO en la cookie httpOnly, nunca en el body (no es legible por JS). */
export const toAuthDto = (s: Session) => ({
  user: toUserDto(s.user),
  accessToken: s.accessToken,
});
