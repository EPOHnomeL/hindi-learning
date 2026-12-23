import { convexTest } from "convex-test";
import { beforeEach, expect, test } from "vitest";
import schema from "./schema";
import { userByEmail } from "./shareGrants";
import { requireTenant, tenantBySlug } from "./tenantRow";
import { DEFAULT_TENANT_FLAGS } from "./tenantFlags";
import { DEFAULT_TENANT_THEME } from "./tenantTheme";
import { requireOperatorTopic, requireTopic } from "./topicAccess";
import { allowlistRow, requireAdmin } from "./whitelist";

// The shared row lookups and guards, each through its own interface: what it
// finds, and exactly how it refuses.

const modules = import.meta.glob("./**/*.*s");
let t: ReturnType<typeof convexTest>;
beforeEach(() => {
  t = convexTest(schema, modules);
});

test("userByEmail finds an account however the address was typed", async () => {
  await t.run(async (ctx) => {
    const id = await ctx.db.insert("users", { email: "alice@example.com" });
    expect((await userByEmail(ctx, "  Alice@Example.com "))?._id).toBe(id);
    expect(await userByEmail(ctx, "bob@example.com")).toBeNull();
  });
});

test("allowlistRow finds a row however the address was typed", async () => {
  await t.run(async (ctx) => {
    const id = await ctx.db.insert("whitelist", { email: "alice@example.com" });
    expect((await allowlistRow(ctx, " ALICE@example.com"))?._id).toBe(id);
    expect(await allowlistRow(ctx, "bob@example.com")).toBeNull();
  });
});

test("a missing tenant is null to tenantBySlug and a refusal to requireTenant", async () => {
  await t.run(async (ctx) => {
    const id = await ctx.db.insert("tenants", {
      slug: "acme",
      displayName: "Acme",
      theme: DEFAULT_TENANT_THEME,
      flags: DEFAULT_TENANT_FLAGS,
    });
    expect((await requireTenant(ctx, "acme"))._id).toBe(id);
    expect(await tenantBySlug(ctx, "nope")).toBeNull();
    await expect(requireTenant(ctx, "nope")).rejects.toThrow("tenant not found");
  });
});

test("requireTopic refuses an unknown slug", async () => {
  await t.run(async (ctx) => {
    const id = await ctx.db.insert("topics", { slug: "hindi", title: "Hindi" });
    expect((await requireTopic(ctx, "hindi"))._id).toBe(id);
    await expect(requireTopic(ctx, "nope")).rejects.toThrow("topic not found");
  });
});

test("requireOperatorTopic names which half was wrong, and never another owner's course", async () => {
  await t.run(async (ctx) => {
    const alice = await ctx.db.insert("users", { email: "alice@example.com" });
    await ctx.db.insert("users", { email: "bob@example.com" });
    const id = await ctx.db.insert("topics", { slug: "hindi", title: "Hindi", ownerId: alice });
    const found = await requireOperatorTopic(ctx, "Alice@Example.com", "hindi");
    expect([found.owner._id, found.topic._id]).toEqual([alice, id]);
    await expect(requireOperatorTopic(ctx, "nobody@example.com", "hindi")).rejects.toThrow("owner not found");
    await expect(requireOperatorTopic(ctx, "bob@example.com", "hindi")).rejects.toThrow("topic not found");
  });
});

test("requireAdmin: a sys admin passes both scopes, a tenant admin only their own", async () => {
  const [sys, tenantAdmin, member] = await t.run(async (ctx) => {
    const add = async (email: string, row?: { isAdmin?: boolean; tenantSlug?: string }) => {
      const id = await ctx.db.insert("users", { email });
      await ctx.db.insert("whitelist", { email, ...row });
      return id;
    };
    return [
      await add("sys@example.com", { isAdmin: true }),
      await add("ta@example.com", { isAdmin: true, tenantSlug: "acme" }),
      await add("m@example.com"),
    ];
  });
  const as = (id: string, slug?: string) =>
    t.withIdentity({ subject: `${id}|session` }).run((ctx) => requireAdmin(ctx, slug));
  await expect(as(sys!)).resolves.not.toThrow();
  await expect(as(sys!, "acme")).resolves.not.toThrow();
  await expect(as(tenantAdmin!, "acme")).resolves.not.toThrow();
  await expect(as(tenantAdmin!)).rejects.toThrow("forbidden");
  await expect(as(tenantAdmin!, "other")).rejects.toThrow("forbidden");
  await expect(as(member!, "acme")).rejects.toThrow("forbidden");
  await expect(t.run((ctx) => requireAdmin(ctx))).rejects.toThrow("forbidden");
});
