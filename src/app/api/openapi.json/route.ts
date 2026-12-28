import { NextResponse } from 'next/server';
import { openApiSpec } from '@/shared/openapi/spec';

export function GET() {
  return NextResponse.json(openApiSpec);
}
