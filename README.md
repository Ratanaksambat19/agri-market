# Community goods

An agri marketplace. Buyers open it inside Telegram, order vegetables from several provinces in one basket, collect them the next day in Phnom Penh, and pay there.

**Version 3 is being built.** The buyer app has its shell: sign-in, tabs, menu, language and data. Each screen is a simple stub with the ID of the task that builds it, such as BUYER-3. The first demo, with every screen finished for version 2, is in the tag `demo-v2`.

**In development, all data comes from a mock** that answers like the real API. See [Connect the real backend](#connect-the-real-backend).

- Product rules: [docs/PRD.md](docs/PRD.md)
- Build brief: [docs/PROMPT.md](docs/PROMPT.md)
- Screen designs: [docs/screens](docs/screens)

## Run it

You need Node.js 22.12 or newer, and pnpm.

```bash
pnpm install
pnpm dev                 # the buyer app on http://localhost:3000, the staff app on 3001, the mock API on 4000
```

To use a phone on the same Wi-Fi, open the "Network" address that `next dev` prints.

| Command | Does |
|---|---|
| `pnpm build` then `pnpm start` | Runs the production version. The build needs [settings](#settings-for-a-build) |
| `pnpm lint` | Checks the code style, and the rules in `eslint.config.mjs` |
| `pnpm typecheck` | Checks the types |
| `pnpm test` | Tests everything that needs no browser |
| `pnpm check-backend` | Compares the code with the real API. It changes nothing there |
| `pnpm dev:real` | Runs both apps on the real API. Read [the warning](#connect-the-real-backend) first |
| `pnpm test:e2e` | Builds the apps and tests them in a phone-size browser, on ports 3100 and 3101. Needs no settings |

These cover every app and package. To run one app, use `pnpm --filter buyer dev`.

The [staff app](apps/staff/README.md) has its own README. The rest of this page is about the buyer app.

The [mock API](apps/mock-api/README.md) stands in for the backend. An app sends `/api/v1/*` to the address in `API_ORIGIN`, and in development that is the mock.

The buyer app needs the mock API. With `pnpm --filter buyer dev` alone, start it too: `pnpm --filter mock-api dev`. The buyer is then Dara, from the sample data. To see another day, load a scenario and open the app again:

```bash
curl -X POST localhost:3000/__mock/reset -d '{ "scenario": "day2" }'
```

Before the first `pnpm test:e2e`, run `pnpm --filter buyer exec playwright install chromium`.

## Settings for a build

`pnpm dev` takes its settings from `.env.development` in each app and works right after cloning. **A production build does not read that file.** Set them where you build, such as `API_ORIGIN=https://api.example.com pnpm build`. They are read while building, so a change needs a new build.

| Setting | Real build | Demo build | Browser tests |
|---|---|---|---|
| `API_ORIGIN`: address of the API, without `/api/v1` | **Needed** | **Needed**, the mock API | Set in each `playwright.config.ts` |
| `NEXT_PUBLIC_DEMO`, buyer app: the demo panel, the `/demo` pages and the sample buyer | Leave out | `true` | `true` |
| `NEXT_PUBLIC_AUTH`, staff app: the list of test people on the sign-in page | Leave out | `mock` | `mock` |
| `MOCK_CONTROLS`, both apps: the `/dev` pages, and `/__mock` | Leave out | Leave out | `true` |

- Without `API_ORIGIN` the build stops and says so.
- Any other value counts as left out. Then a buyer can only sign in inside Telegram, and staff only with a username and password.
- To change a value on your computer only, use `.env.development.local` for `pnpm dev`. A `.env.local` also changes your production builds. Git ignores both.

To run a demo with the mock API on this computer:

```bash
API_ORIGIN=http://localhost:4000 NEXT_PUBLIC_DEMO=true NEXT_PUBLIC_AUTH=mock pnpm build
pnpm start
```

**Each production build checks itself.** It fails when it was made without the demo or the test people and still contains some of their code. `checkBuild` in `scripts/build.ts` does this, with the patterns in each `next.config.ts`. The build for the browser tests looks for the same patterns and must find them, so they cannot get out of date. On GitHub, each push also makes a build without those settings. It only compiles, which takes about a third of the time of a full build.

## Language

The app starts in Khmer. Buyers switch to English in the menu at the top right (in Telegram: **⋯**, then **Settings**), and the app remembers the choice.

| What | Where |
|---|---|
| Khmer and English text, one file for each feature | `apps/buyer/src/locales/km`, `apps/buyer/src/locales/en` |
| Words both apps use, such as days, months and status names | `packages/shared/locales` |
| Names of goods, provinces and drop-off points, in both languages | The server. The sample names are in `apps/mock-api/src/fixtures.ts` |

The text uses [i18next](https://www.i18next.com). To change it, edit the JSON files:

- Keep the names in double braces, such as `{{kg}}`. The app fills them in.
- Text between `**` is shown in bold.
- Both languages need the same files and keys. `pnpm test` names the file and the key when one is missing.

**The Khmer text needs a review by a native speaker** before real buyers see it.

## The buyer app

| In `apps/buyer/` | What |
|---|---|
| `src/app/` | The routes. Each page asks for its action with `RequireAccess` |
| `src/features/` | The screens, one folder for each task |
| `src/queries/` | The only way to the API. `session.ts` also starts the session |
| `src/access/` | What a buyer may do. Use `ActionButton`, `Can` and `useActionMutation` from here |
| `src/components/Screen.tsx` | Header, menu, tabs and Telegram parts of every screen |
| `src/lib/telegram/` | The only code that uses Telegram |
| `e2e/` | Browser tests, one file for each task. `shell.spec.ts` and `routes.spec.ts` cover what all screens share |

**Session.** The app sends Telegram's signed `initData` to the server and gets a token, which it keeps in memory only. So it asks for a new one each time it opens. When the server no longer accepts a token, the app gets a new one and repeats the request once. The welcome screen shows only the first time on a phone.

**Clock.** The app follows the server's time, from `X-Server-Time`, or the ordinary `Date` header when that is missing. In development that is the mock's time, such as 11:40 for the first scenario.

**Browser tests.** Each test has its own data in the mock API. `test.use({ scenario: "day2" })` picks another day, `signedIn: false` starts on the welcome screen, and `expectedProblem` allows a console error that the test causes. A test that waits for a task is marked `test.fixme` with the task's ID. Take the mark away when you build the screen.

**Pages for testing a hook.** A file named `page.dev.tsx` is a page only in development and in the build for the browser tests. Put it in `src/app/(buyer)/dev/data/`, such as `src/app/(buyer)/dev/data/sales/page.dev.tsx` for `/dev/data/sales`. Outside `(buyer)` nobody is signed in, so the hook never loads anything.

## Demo parts

**Press and hold the screen title for 1 second**, or add `?demo=1` to the address, to open the demo panel. The panel, `/demo/channel` and `/demo/bot` are empty until BUYER-10.

**They are only in a build made with `NEXT_PUBLIC_DEMO=true`**, and in development. Without it, the panel, the "Demo" label and the `/demo/*` pages are not in the build at all. Outside Telegram nobody can sign in then, because the sample buyer is a demo part too.

- A file named `page.demo.tsx` is a page only with the demo.
- Everywhere else, write `process.env.NEXT_PUBLIC_DEMO === "true"` in the file that needs it. The code behind it is only left out when each file has the check itself, not when it imports the answer.

## Open it inside Telegram

1. Deploy the app to an HTTPS address. Any host that runs Next.js works.
2. **Manual step:** in Telegram, open [@BotFather](https://t.me/BotFather) and create a bot with `/newbot`.
3. **Manual step:** in @BotFather, create a mini app for that bot with `/newapp`. Set its URL to your HTTPS address, and choose a short name.
4. Open `https://t.me/<bot>/<app>?startapp=SO-0031`, using your bot's username and the short name.

"Show pickup code" in the bot's message uses the same link with the order number: `?startapp=pickup_0147` opens the pickup code of order 0147.

**Never put the bot token in this code.** Only the server needs it, to check `initData`. The mock API cannot check it, so inside Telegram everybody is Dara.

**Real channel posts** must use a normal URL button with the `t.me` link above. `web_app` buttons only work in private chats with the bot, not in channels.

## Connect the real backend

The real API is at `https://api.vengteu.dev`, with its [documentation](https://api.vengteu.dev/docs). The types in `packages/api/src/contract.ts` are the same as there.

| To | Run |
|---|---|
| See whether the code still matches the API, after each backend release | `pnpm check-backend` |
| Also sign in and check real answers. It asks for a username and password, and only reads | `pnpm check-backend --sign-in` |
| Use the real API while developing | `pnpm dev:real` |
| Build for it | `API_ORIGIN=https://api.vengteu.dev pnpm build` |

**With `dev:real`, everything you do is real.** Opening a sale posts to the Telegram channel, and pressing Arrived messages buyers. First make sure that the API uses a test bot and a test channel. The buyer app only works inside Telegram there, because the sample buyer belongs to the mock.

**One thing is missing in the real API.** The basket asks for the buyer's name, and sends it as `name` with `PATCH /buyer/me`. The API does not take that yet, so staff still see the name from Telegram. An order works without it. The API must also keep the typed name when the buyer signs in again. `pnpm check-backend` shows the difference until then.

The apps call `/api/v1/*` on their own address, and Next.js sends that on.

Colours and shapes are at the top of `packages/ui/src/styles/base.css`.

## Product photos

| Product | Source | Licence |
|---|---|---|
| Morning glory, long beans | Supplied by the project owner | **To confirm** before public use |
| Cucumber | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Cucumber_from_Denmark.jpg) | CC0 |
| Eggplant | [rawpixel](https://www.rawpixel.com/image/5965683/photo-image-background-public-domain-plant) | CC0 |
| Pumpkin | [rawpixel](https://www.rawpixel.com/image/5910661/image-background-public-domain-plant) | CC0 |

To change a photo, replace the file in `apps/mock-api/public/products/`. Use a square picture on a white background.

## Assumptions

**Basket**
- Back from the basket goes to the open sales, because the basket can hold goods from several.
- The basket button on the main sales screen is by request. Its number counts products, not kg.

**Screens**
- The main colour is green, by request, instead of the blue in the brief and the first designs.
- "Open sales" and "My orders" are tabs at the bottom, by request. Screens with their own bottom button, such as a sale or the basket, have no tabs.
- The menu at the top right opens a drawer that slides in from the right and has the profile and the language choice.
- Inside Telegram there is no header or burger button of our own, by request. The title sits in Telegram's header, between its buttons, and the menu opens from **⋯**, then **Settings**. Telegram does not let an app rename that item, add others, or change the text of its header.
- Where Telegram is not in fullscreen, such as on a computer, its header shows the bot name and our title is right below it. Telegram versions older than 7.0 keep our own header and burger button.
- In a browser, the X on the first screens goes to the demo channel. Inside Telegram, Telegram's own close button is used.
- Zoom is off and the page itself never scrolls, by request, so it feels like a phone app. Buyers who need larger text must use their phone's text or zoom settings.
- Swiping right goes back, by request. The screen follows the finger, with the previous screen below it. It goes back when let go past 40% of the width or after a quick flick, and returns to its place otherwise. In a browser, swipes that start at the very left edge are left to the browser.
- Screens slide when the buyer taps a button or link, or swipes. The browser's own back button and swipe have no slide, because React skips them.
- Instant-navigation checks in `next dev` are off, because all data is loaded in the browser and no page can render on the server.
