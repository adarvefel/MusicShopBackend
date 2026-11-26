import { getCatalog, updateCategorySchema } from '@/modules/catalog';
import { handle, noContent, parseBody, respond } from '@/shared/http';
import { requireAdmin } from '../../_lib/auth';

export const dynamic = 'force-dynamic';
type Ctx = { params: Promise<{ id: string }> };

export function PATCH(req: Request, ctx: Ctx) {
  return handle(async () => {
    await requireAdmin(req);
    const body = await parseBody(req, updateCategorySchema);
    return respond(await getCatalog().updateCategory.execute((await ctx.params).id, body));
  });
}

export function DELETE(req: Request, ctx: Ctx) {
  return handle(async () => {
    await requireAdmin(req);
    const r = await getCatalog().deleteCategory.execute((await ctx.params).id);
    if (!r.ok) throw r.error;
    return noContent();
  });
}
