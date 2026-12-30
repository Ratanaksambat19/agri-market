import { create } from "zustand";
import { forgetTabs, showToast } from "@agri/ui";
import type { IsoTime } from "@agri/api";
import { forgetNewSale } from "@/lib/newSale";
import { TEST_PEOPLE } from "./testPeople";
import { getToken, saveToken } from "./token";

/** For the list on the sign-in screen, which only works with the mock API. Empty in a real build. */
export const testPeople = process.env.NEXT_PUBLIC_AUTH === "mock" ? TEST_PEOPLE : [];

interface Session {
  /** Null until the first check. */
  signedIn: boolean | null;
  /** Goes up each time someone signs in or out. Everything on screen and in memory belongs to one visit. */
  visit: number;
  /** Whether signing in returns to this page. Not after "Sign out", because the next person may be someone else. */
  comeBack: boolean;
}

export const useSession = create<Session>(() => ({ signedIn: null, visit: 0, comeBack: true }));

export { getToken };

/** Looks for a person who signed in earlier. */
export function startSession(): void {
  useSession.setState({ signedIn: getToken() !== null });
}

/** With the token from POST /staff/session, or the id of a test person. */
export function signIn(token: string, expiresAt: IsoTime | null = null): void {
  saveToken({ token, expiresAt });
  useSession.setState(({ visit }) => ({ signedIn: true, visit: visit + 1, comeBack: true }));
}

/** Also forgets everything the server sent, because the next visit starts with an empty cache. */
export function signOut(): void {
  // The next person may be someone else. After a 401 it is the same person, who goes on where they were.
  forgetNewSale();
  leave(false);
}

/** For a 401. After signing in again, the person is back on the same page. */
export const endSession = () => leave(true);

function leave(comeBack: boolean): void {
  saveToken(null);
  forgetTabs();
  showToast(""); // The last message can name an order. An empty one hides it.
  useSession.setState(({ visit }) => ({ signedIn: false, visit: visit + 1, comeBack }));
}
