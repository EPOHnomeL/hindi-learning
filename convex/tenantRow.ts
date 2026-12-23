import type { QueryCtx } from "./_generated/server";
import type { Doc } from "./_generated/dataModel";

// Finding a tenant by its slug, the only way one is ever named. (Plain module, no
// Convex functions registered here.) Below every other `tenant*.ts` on purpose:
// it imports none of them, so the flag gate, the skin, the donation rail and the
// invite email can all read a tenant without importing each other.

// The tenant with this slug, or null. For a caller with its own answer to "no such
// tenant": the default skin, a flag that reads as off, a refusal of its own.
export async function tenantBySlug(ctx: QueryCtx, slug: string): Promise<Doc<"tenants"> | null> {
  return await ctx.db
    .query("tenants")
    .withIndex("by_slug", (q) => q.eq("slug", slug))
    .unique();
}

// The tenant with this slug, or a refusal. For a write that needs one to exist.
export async function requireTenant(ctx: QueryCtx, slug: string): Promise<Doc<"tenants">> {
  const tenant = await tenantBySlug(ctx, slug);
  if (!tenant) throw new Error("tenant not found");
  return tenant;
}
