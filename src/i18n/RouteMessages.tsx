import { getMessages } from "next-intl/server";
import { MergeMessages } from "./MergeMessages";
import type { RouteNamespace } from "./routeNamespaces";

// Adds this route's own namespaces to the shared catalogue (routeNamespaces.ts).
export async function RouteMessages({ ns, children }: { ns: RouteNamespace[]; children: React.ReactNode }) {
  const all = (await getMessages()) as Record<string, unknown>;
  return <MergeMessages messages={Object.fromEntries(ns.map((n) => [n, all[n]]))}>{children}</MergeMessages>;
}
