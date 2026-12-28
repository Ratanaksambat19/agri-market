import type { Auth } from "./types";

/** The test people of the mock API. The id is also the token. */
export const TEST_PEOPLE = [
  { id: "distributor", name: "Vichea" },
  { id: "distributor-sen-sok", name: "Sokunthea" },
  { id: "dropoff-sen-sok", name: "Sophea" },
  { id: "dropoff-both", name: "Chenda" },
  { id: "viewer", name: "Ratha" },
];

const KEY = "agri-staff-person";
/** Undefined until it is read. It also keeps the person where session storage is blocked. */
let person: string | null | undefined;

function save(value: string | null): void {
  person = value;
  try {
    if (value === null) sessionStorage.removeItem(KEY);
    else sessionStorage.setItem(KEY, value);
  } catch {
    // Kept in memory until the page is closed.
  }
}

function read(): string | null {
  try {
    return sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
}

/** Remembers the chosen person in session storage, so each browser tab can be someone else. */
export const mockAuth: Auth = {
  getToken: () => (person === undefined ? (person = read()) : person),
  signIn: (id) => save(id ?? null),
  signOut: () => save(null),
};
