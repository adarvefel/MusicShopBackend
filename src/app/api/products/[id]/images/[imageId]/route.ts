import { getCatalog } from '@/modules/catalog';
import { handle, noContent } from '@/shared/http';
import { requireAdmin } from '../../../../_lib/auth';

export const dynamic = 'force-dynamic';

export function DELETE(req: Request, ctx: { params: Promise<{ id: string; imageId: string }> }) {
  return handle(async () => {
    await requireAdmin(req);
    const { id, imageId } = await ctx.params;
    const r = await getCatalog().removeProductImage.execute(id, imageId);
    if (!r.ok) throw r.error;
    return noContent();
  });
}
