import { NextResponse } from 'next/server';
import { toUserDto } from '@/modules/users';
import { handle } from '@/shared/http';
import { requireUser } from '../../_lib/auth';

export const dynamic = 'force-dynamic';

export function GET(req: Request) {
  return handle(async () => NextResponse.json(toUserDto(await requireUser(req))));
}
