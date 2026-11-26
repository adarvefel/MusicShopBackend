import { getCart, setQuantitySchema } from '@/modules/cart';
import { handle, parseBody, respond } from '@/shared/http';
import { requireUser } from '../../../_lib/auth';

export const dynamic = 'force-dynamic';
type Ctx = { params: Promise<{ productId: string }> };

export function PATCH(req: Request, ctx: Ctx) {
  return handle(async () => {
    const user = await requireUser(req);
    const body = await parseBody(req, setQuantitySchema);
    return respond(await getCart().setItemQuantity.execute(user.id, (await ctx.params).productId, body.quantity));
  });
}

export function DELETE(req: Request, ctx: Ctx) {
  return handle(async () => {
    const user = await requireUser(req);
    return respond(await getCart().removeItem.execute(user.id, (await ctx.params).productId));
  });
}
