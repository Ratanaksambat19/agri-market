import type { SignInInput } from "@agri/api";
import { useActionMutation } from "@/access";
import { useApi } from "@/api";
import { signIn } from "@/auth";

/**
 * POST /staff/session. After a success the sign-in page opens the page the person wanted.
 * The status of the error tells what to say. 401: wrong username or password. 429: too many tries, wait a minute.
 */
export function useSignIn() {
  const api = useApi();
  return useActionMutation("session.start", {}, {
    mutationFn: async (input: SignInInput) => {
      const { token, expiresAt } = await api.signIn(input);
      signIn(token, expiresAt);
    },
  });
}
