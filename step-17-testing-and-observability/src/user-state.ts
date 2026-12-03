// UserState — one Durable Object per signed-in user (named org:<orgId>:user:<userId>).
// Holds a draft order, per-minute write-tool rate limit, and event subscriptions (step 15).
// The /mcp handler stays stateless; this object owns all cross-request application state.

export interface DraftItem {
  product_id: number;
  quantity: number;
}

export interface DraftOrder {
  customer_email: string;
  order_date: string;
  items: DraftItem[];
}

export interface Subscription {
  id: string;
  eventTypes: string[];
  deliveryMethod: "poll" | "webhook";
  endpoint?: string;
  createdAt: number;
}

type Action =
  | { action: "checkRateLimit" }
  | { action: "viewDraft" }
  | { action: "addToDraft"; customer_email?: string; order_date?: string; item?: DraftItem }
  | { action: "clearDraft" }
  | { action: "submitDraft" }
  | { action: "subscribe"; eventTypes: string[]; deliveryMethod: "poll" | "webhook"; endpoint?: string }
  | { action: "unsubscribe"; subscriptionId: string }
  | { action: "getSubscriptions" };

const RATE_LIMIT = 20; // write-tool calls per minute per user
const DRAFT_TTL_MS = 86_400_000; // 24 hours

export class UserState {
  private state: DurableObjectState;

  constructor(state: DurableObjectState) {
    this.state = state;
  }

  async fetch(request: Request): Promise<Response> {
    const body = await request.json() as Action;

    switch (body.action) {
      case "checkRateLimit": {
        const now = Date.now();
        const count = (await this.state.storage.get<number>("rl_count")) ?? 0;
        const reset = (await this.state.storage.get<number>("rl_reset")) ?? 0;

        if (now > reset) {
          await this.state.storage.put("rl_count", 1);
          await this.state.storage.put("rl_reset", now + 60_000);
          return Response.json({ ok: true });
        }

        if (count >= RATE_LIMIT) {
          const retryAfter = Math.ceil((reset - now) / 1000);
          return Response.json({
            ok: false,
            retryAfter,
            message: `Rate limit exceeded (${RATE_LIMIT} write-tool calls per minute). Try again in ${retryAfter} seconds.`,
          });
        }

        await this.state.storage.put("rl_count", count + 1);
        return Response.json({ ok: true });
      }

      case "viewDraft": {
        const draft = (await this.state.storage.get<DraftOrder>("draft")) ?? null;
        return Response.json({ draft });
      }

      case "addToDraft": {
        const { customer_email, order_date, item } = body;
        const existing = (await this.state.storage.get<DraftOrder>("draft")) ?? {
          customer_email: customer_email ?? "",
          order_date: order_date ?? "",
          items: [],
        };
        if (customer_email) existing.customer_email = customer_email;
        if (order_date) existing.order_date = order_date;
        if (item) {
          const found = existing.items.find(i => i.product_id === item.product_id);
          if (found) found.quantity += item.quantity;
          else existing.items.push({ product_id: item.product_id, quantity: item.quantity });
        }
        await this.state.storage.put("draft", existing);
        // Reset alarm so stale drafts expire 24h after the last touch
        await this.state.storage.setAlarm(Date.now() + DRAFT_TTL_MS);
        return Response.json({ draft: existing });
      }

      case "clearDraft": {
        await this.state.storage.delete("draft");
        return Response.json({ cleared: true });
      }

      case "submitDraft": {
        const draft = (await this.state.storage.get<DraftOrder>("draft")) ?? null;
        if (!draft) return Response.json({ error: "No draft order to submit." }, { status: 400 });
        if (!draft.customer_email || !draft.order_date || draft.items.length === 0) {
          return Response.json({ error: "Draft is incomplete. Set customer_email, order_date and at least one item." }, { status: 400 });
        }
        // Clear only after returning — the Worker will execute create_order
        await this.state.storage.delete("draft");
        return Response.json({ draft });
      }

      // ── Subscription management (step 15 — Events) ──────────────────────────

      case "subscribe": {
        const { eventTypes, deliveryMethod, endpoint } = body;
        const subs = (await this.state.storage.get<Subscription[]>("subscriptions")) ?? [];
        const id = crypto.randomUUID();
        const sub: Subscription = { id, eventTypes, deliveryMethod, createdAt: Date.now() };
        if (endpoint) sub.endpoint = endpoint;
        subs.push(sub);
        await this.state.storage.put("subscriptions", subs);
        return Response.json({ subscription: sub });
      }

      case "unsubscribe": {
        const { subscriptionId } = body;
        const subs = (await this.state.storage.get<Subscription[]>("subscriptions")) ?? [];
        const filtered = subs.filter(s => s.id !== subscriptionId);
        await this.state.storage.put("subscriptions", filtered);
        return Response.json({ deleted: filtered.length < subs.length, subscriptionId });
      }

      case "getSubscriptions": {
        const subs = (await this.state.storage.get<Subscription[]>("subscriptions")) ?? [];
        return Response.json({ subscriptions: subs });
      }
    }

    return Response.json({ error: "Unknown action" }, { status: 400 });
  }

  // Called automatically when the alarm fires. Clears drafts left untouched for 24 hours.
  async alarm(): Promise<void> {
    await this.state.storage.delete("draft");
  }
}
