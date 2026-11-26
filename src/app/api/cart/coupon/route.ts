import { applyCouponSchema, getCart } from '@/modules/cart';
import { handle, parseBody, respond } from '@/shared/http';
import { requireUser } from '../../_lib/auth';

export const dynamic = 'force-dynamic';

export function POST(req: Request) {
  return handle(async () => {
    const user = await requireUser(req);
    const body = await parseBody(req, applyCouponSchema);
    return respond(await getCart().applyCoupon.execute(user.id, body.code));
  });
}

export function DELETE(req: Request) {
  return handle(async () => respond(await getCart().removeCoupon.execute((await requireUser(req)).id)));
}
