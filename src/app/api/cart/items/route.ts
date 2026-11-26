import { addItemSchema, getCart } from '@/modules/cart';
import { handle, parseBody, respond } from '@/shared/http';
import { requireUser } from '../../_lib/auth';

export const dynamic = 'force-dynamic';

export function POST(req: Request) {
  return handle(async () => {
    const user = await requireUser(req);
    const body = await parseBody(req, addItemSchema);
    return respond(await getCart().addItem.execute(user.id, body.productId, body.quantity));
  });
}
