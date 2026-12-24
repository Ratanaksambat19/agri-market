/** Only paths inside the app, so a link cannot send the buyer to another site. */
export const safePath = (path: string | null) =>
  path && /^\/(sales|basket|orders|profile|demo)(\/[\w-]+)*$/.test(path) ? path : "/sales";
