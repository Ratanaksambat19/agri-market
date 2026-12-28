import type { Permission, Scope } from "@agri/api";

/** What the signed-in person may do. Built from GET /staff/me, or from the buyer session. */
export interface Grant {
  signedIn: boolean;
  permissions: Partial<Record<Permission, Scope>>; // empty for buyers
  pointIds: readonly string[]; // empty for buyers
}

export interface ActionRule {
  /** The action ID in SRS section 5, such as "A18". */
  id: string;
  needs: Permission | readonly Permission[] | "signed-in" | "public";
  /** True when a drop-off point decides the answer. */
  point?: true;
  /** Statuses in which the action makes sense. Leave out for any status. */
  when?: readonly string[];
}

export interface ActionContext { pointId?: string; status?: string }

/**
 * The one place that answers "may this person do this?".
 * Leave the context out to ask "could they ever do it?", which is what tabs need.
 */
export function isAllowed(grant: Grant, rule: ActionRule, context: ActionContext = {}): boolean {
  if (rule.when && context.status !== undefined && !rule.when.includes(context.status)) return false;
  if (rule.needs === "public") return true;
  if (!grant.signedIn) return false;
  if (rule.needs === "signed-in") return true;

  const permissions = typeof rule.needs === "string" ? [rule.needs] : rule.needs;
  return permissions.some((permission) => {
    const scope = grant.permissions[permission];
    if (!scope) return false;
    if (!rule.point || scope === "ALL") return true;
    return context.pointId === undefined ? grant.pointIds.length > 0 : grant.pointIds.includes(context.pointId);
  });
}
