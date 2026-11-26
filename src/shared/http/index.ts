import { NextResponse } from 'next/server';
import { ZodError, type ZodTypeAny, type z } from 'zod';
import { AppError } from '../errors';
import type { Result } from '../result';

export function errorResponse(e: unknown): NextResponse {
  if (e instanceof ZodError) {
    const message = e.issues.map((i) => `${i.path.join('.') || 'body'}: ${i.message}`).join('; ');
    return NextResponse.json({ error: { code: 'VALIDATION_ERROR', message } }, { status: 400 });
  }
  if (e instanceof AppError) {
    return NextResponse.json({ error: { code: e.code, message: e.message } }, { status: e.status });
  }
  console.error(e);
  return NextResponse.json(
    { error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } },
    { status: 500 },
  );
}

export function respond<T>(result: Result<T>, status = 200): NextResponse {
  return result.ok ? NextResponse.json(result.value, { status }) : errorResponse(result.error);
}

/** Envuelve un handler: cualquier excepcion se convierte al formato de error del contrato. */
export async function handle(fn: () => Promise<NextResponse>): Promise<NextResponse> {
  try {
    return await fn();
  } catch (e) {
    return errorResponse(e);
  }
}

/** Como parseBody pero acepta body vacio (el schema debe tener default). */
export async function parseOptionalBody<S extends ZodTypeAny>(req: Request, schema: S): Promise<z.infer<S>> {
  const text = await req.text();
  if (!text.trim()) return schema.parse(undefined);
  try {
    return schema.parse(JSON.parse(text));
  } catch (e) {
    if (e instanceof SyntaxError) throw new AppError('VALIDATION_ERROR', 'Body must be valid JSON');
    throw e;
  }
}

export function noContent(): NextResponse {
  return new NextResponse(null, { status: 204 });
}

export async function parseBody<S extends ZodTypeAny>(req: Request, schema: S): Promise<z.infer<S>> {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    throw new AppError('VALIDATION_ERROR', 'Body must be valid JSON');
  }
  return schema.parse(json);
}
