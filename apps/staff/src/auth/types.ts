/** Who is signed in. INT-2 adds a Keycloak version, and nothing outside this folder changes. */
export interface Auth {
  /** Null when signed out. It may wait, for example to renew the token. */
  getToken: () => string | null | Promise<string | null>;
  /** The mock needs a test person. Keycloak opens its own page, and then comes back to this address. */
  signIn: (person?: string) => void;
  signOut: () => void;
}
