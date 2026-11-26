/** Codigos de error de Prisma: P2002 = unique violation, P2025 = registro no encontrado. */
export const isPrismaError = (e: unknown, code: string): boolean =>
  typeof e === 'object' && e !== null && (e as { code?: string }).code === code;
