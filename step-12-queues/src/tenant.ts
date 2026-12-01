// Tenant context resolved once per request from the verified token.
// Every tool, resource and prompt receives this — no tool may accept orgId as input.

export interface TenantContext {
  orgId: string;
  userId: string;
  role: "member" | "admin";
  email: string;
  tier: "shared" | "enterprise";
}

// TenantEnvelope carries tenant identity through background work (queues, workflows, tasks, events).
export interface TenantEnvelope {
  orgId: string;
  userId: string;
  requestId: string;
}

// Builds a company-scoped KV key so two companies can never share an entry.
// Example: tenantKey(ctx, "settings") → "org:abc123:settings"
export function tenantKey(ctx: TenantContext, ...parts: string[]): string {
  return ["org", ctx.orgId, ...parts].join(":");
}

// Builds a company-scoped Durable Object name.
// Example: tenantObjectName(ctx) → "org:abc123"
export function tenantObjectName(ctx: TenantContext): string {
  return `org:${ctx.orgId}`;
}

// Builds a per-user Durable Object name that includes both org and user IDs.
// Two users with the same user ID in different companies never share an object.
// Example: userObjectName(ctx) → "org:abc123:user:def456"
export function userObjectName(ctx: TenantContext): string {
  return `org:${ctx.orgId}:user:${ctx.userId}`;
}
