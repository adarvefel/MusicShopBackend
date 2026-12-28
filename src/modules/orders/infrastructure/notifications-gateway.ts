import { getNotifications } from '@/modules/notifications';
import { getUsers } from '@/modules/users';
import type { Order } from '../domain/entities';
import type { OrderNotifier } from '../domain/ports';

/** Adaptador: consume users y notifications solo mediante su API publica (index.ts). Nunca lanza. */
export class NotificationsModuleNotifier implements OrderNotifier {
  private async recipient(order: Order) {
    const u = await getUsers().getById.execute(order.userId);
    return u ? { name: u.name, email: u.email } : null;
  }

  async created(order: Order): Promise<void> {
    try {
      const to = await this.recipient(order);
      if (to) await getNotifications().notifyOrder.created(order, to);
    } catch (e) {
      console.error('[orders] notificacion de pedido creado fallo', e);
    }
  }

  async statusChanged(order: Order): Promise<void> {
    try {
      const to = await this.recipient(order);
      if (to) await getNotifications().notifyOrder.statusChanged(order, to);
    } catch (e) {
      console.error('[orders] notificacion de cambio de estado fallo', e);
    }
  }
}
