import { NextResponse } from 'next/server';
import { createCategorySchema, getCatalog } from '@/modules/catalog';
import { handle, parseBody, respondWithEtag } from '@/shared/http';
import { requireAdmin } from '../_lib/auth';

export const dynamic = 'force-dynamic';

export function GET(req: Request) {
  return handle(async () => respondWithEtag(req, await getCatalog().listCategories.execute()));
}

export function POST(req: Request) {
  return handle(async () => {
    await requireAdmin(req);
    const body = await parseBody(req, createCategorySchema);
    const r = await getCatalog().createCategory.execute(body);
    if (!r.ok) throw r.error;
    return NextResponse.json(r.value, { status: 201 });
  });
}
