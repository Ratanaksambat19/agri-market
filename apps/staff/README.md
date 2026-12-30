# Staff app

For distributors and drop-off staff. One app, where each person sees only what their permissions allow. Phone size only.

`pnpm dev` at the root starts it on http://localhost:3001, together with the [mock API](../mock-api/README.md). To run it alone, use `pnpm --filter staff dev`.

**Most screens are stubs.** Each one shows the ID of the task that builds it.

## Sign in

Staff sign in with a username and password. The token stays in local storage, because staff have their own phones: closing the browser keeps it, until they sign out or the server ends the session. All tabs are the same person. To be two people at once while testing, use a private window.

With `NEXT_PUBLIC_AUTH=mock`, the page also lists the test people of the mock API, who need no password. In the form, use a name such as `vichea` and the password `mock`. `.env.development` sets it for `pnpm dev`. A production build leaves the list out unless you [set it there too](../../README.md#settings-for-a-build).

## Install it on a phone

The app must be on an HTTPS address. Then it opens from the home screen, without the browser around it.

Tap **Add to home screen** on the Account screen. It is not there when the app is already open from the home screen.

- **Android:** Chrome asks to install. When it cannot ask, the button shows the steps: tap **⋮**, then **Add to Home screen** and **Install**.
- **iPhone:** no website may ask, so the button shows the steps: in Safari, tap **Share**, then **Add to Home Screen**. The installed app does not share the sign-in with Safari, so sign in once more.

It still needs a connection, because there is no service worker. The name and colours are in `src/app/manifest.ts`. For another logo, replace `icon.png` (512 px) and `apple-icon.png` (180 px) in `src/app/`. Keep the logo in the middle 80%, because Android cuts the picture into a circle.

## Where things are

| Folder in `src/` | What |
|---|---|
| `app/` | The routes. Each page says which action it needs, or hands over to `shell/` |
| `shell/` | Signing in, access, tabs, and the routes whose screen depends on a status. Screen tasks do not change it |
| `features/` | The screens, one folder for each |
| `queries/` | Every request, one file for each DATA task. `keys.ts` names the saved answers, so one file can refresh another's |
| `access/` | What each action needs. Import `ActionButton`, `Can` and the others from here |
| `auth/`, `api/` | Who is signed in, and the connection to the API |
| `locales/` | Khmer and English text, one file for each feature |

- **Signing in or out starts everything again**: every screen is drawn new, with an empty cache. So a screen never has to clear anything.
- **After a `401`** the app goes to sign in, and then back to the same page. **After a `403`** it asks for the person's access again.

## Component gallery

`/dev/ui` shows every shared component. A file named `page.dev.tsx` is a page only in development and in the build for the browser tests, never in a production build. Use the same name for a page that tests a hook, and put it in `src/app/(staff)/dev/data/`, such as `src/app/(staff)/dev/data/items/page.dev.tsx` for `/dev/data/items`. Outside `(staff)` nobody is signed in, so every hook in `src/queries/` stops with "useAccess needs an AccessProvider".

## Browser tests

`pnpm --filter staff test:e2e` builds the app and tests it on port 3101, with its own mock on port 4002. Start a test like this:

```ts
import { expect, test } from "./fixtures";

test.use({ person: "dropoff-sen-sok", scenario: "day2" });
```

`e2e/routes.spec.ts` has a table of every page and person. It keeps working when a stub becomes a real screen.
