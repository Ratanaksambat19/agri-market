/**
 * Only the app's own paths, so a link cannot send people to another site.
 * Each allowed path covers the pages below it: "/sales" also allows "/sales/SO-0031".
 * Anything else becomes the first allowed path.
 */
export function safePath(path: string | null, allowed: readonly [string, ...string[]]): string {
  const known = allowed.some((start) => path === start || path?.startsWith(`${start}/`));
  return path && known && /^(\/[\w-]+)+$/.test(path) ? path : allowed[0];
}
