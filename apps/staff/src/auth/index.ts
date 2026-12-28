import { create } from "zustand";
import { forgetTabs, showToast } from "@agri/ui";
import { mockAuth, TEST_PEOPLE } from "./mock";
import type { Auth } from "./types";

const isMock = process.env.NEXT_PUBLIC_AUTH === "mock";

/** Until INT-2 there is no other way to sign in, so without the mock everybody stays signed out. */
const noAuth: Auth = { getToken: () => null, signIn: () => {}, signOut: () => {} };
const auth = isMock ? mockAuth : noAuth;

/** For the list on the sign-in screen. Empty without the mock. */
export const testPeople = isMock ? TEST_PEOPLE : [];

interface Session {
  /** Null until the first check. */
  signedIn: boolean | null;
  /** Goes up each time someone signs in or out. Everything on screen and in memory belongs to one visit. */
  visit: number;
  /** Whether signing in returns to this page. Not after "Sign out", because the next person may be someone else. */
  comeBack: boolean;
}

export const useSession = create<Session>(() => ({ signedIn: null, visit: 0, comeBack: true }));

export const getToken = auth.getToken;

/** Looks for a person who signed in earlier. */
export async function startSession(): Promise<void> {
  const token = await auth.getToken();
  useSession.setState({ signedIn: token !== null });
}

export function signIn(person?: string): void {
  auth.signIn(person);
  useSession.setState(({ visit }) => ({ signedIn: true, visit: visit + 1, comeBack: true }));
}

/** Also forgets everything the server sent, because the next visit starts with an empty cache. */
export const signOut = () => leave(false);

/** For a 401. After signing in again, the person is back on the same page. */
export const endSession = () => leave(true);

function leave(comeBack: boolean): void {
  auth.signOut();
  forgetTabs();
  showToast(""); // The last message can name an order. An empty one hides it.
  useSession.setState(({ visit }) => ({ signedIn: false, visit: visit + 1, comeBack }));
}
