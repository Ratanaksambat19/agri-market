/**
 * Only the app's own paths, so a link cannot send people to another site.
 * Each allowed path covers the pages below it: "/sales" also allows "/sales/SO-0031".
 * What comes after "?" or "#" stays as it is, because it cannot lead to another site.
 * Anything else becomes the first allowed path.
 */
export function safePath(path: string | null, allowed: readonly [string, ...string[]]): string {
  const page = path?.split(/[?#]/, 1)[0] ?? "";
  const known = allowed.some((start) => page === start || page.startsWith(`${start}/`));
  // Only plain letters, so no "..", "\", "%2F" or new line gets through.
  return path && known && /^(\/[\w-]+)+$/.test(page) ? path : allowed[0];
}
