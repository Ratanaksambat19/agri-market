import { safePath } from "@agri/shared";

/** Where to go after signing in. Only pages of this app. Anything else becomes "/", which is the first tab. */
export const safeNext = (next: string | null) =>
  safePath(next, ["/", "/sales", "/items", "/deliveries", "/handover", "/account"]);
