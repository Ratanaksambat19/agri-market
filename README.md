# Community goods: buyer demo

The first clickable demo of the buyer side of an agri marketplace. Buyers open it inside Telegram, order vegetables from a province, pay by KHQR and collect the next day in Phnom Penh.

**All data is mocked.** There is no backend, no real bot and no real payment. The payment QR code contains only the text `DEMO ONLY - NOT A PAYMENT`.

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
| `pnpm build` then `pnpm start` | Runs the production version |
| `pnpm lint` | Checks the code style, and the rules in `eslint.config.mjs` |
| `pnpm typecheck` | Checks the types |
| `pnpm test` | Tests the mock server rules, dates and phone numbers |
| `pnpm test:e2e` | Builds the app and tests it in a phone-size browser, on port 3100 |

These cover every app and package. To run one app, use `pnpm --filter buyer dev`.

The [staff app](apps/staff/README.md) has its own README. The rest of this page is about the buyer app.

The [mock API](apps/mock-api/README.md) stands in for the backend. An app sends `/api/v1/*` to it, or to the address in `API_ORIGIN`. The buyer app does not use it yet: its data is still in the browser.

Before the first `pnpm test:e2e`, run `pnpm --filter buyer exec playwright install chromium`.

## Language

The app starts in Khmer. Buyers switch to English in the menu at the top right (in Telegram: **⋯**, then **Settings**), and the app remembers the choice.

| What | Where |
|---|---|
| Khmer and English text, one file for each feature | `apps/buyer/src/locales/km`, `apps/buyer/src/locales/en` |
| Words both apps use, such as days, months and status names | `packages/shared/locales` |
| Names of goods, provinces and drop-off points, in both languages | `apps/buyer/src/lib/api/seed.ts` |

The text uses [i18next](https://www.i18next.com). To change it, edit the JSON files:

- Keep the names in double braces, such as `{{kg}}`. The app fills them in.
- Text between `**` is shown in bold.
- Both languages need the same files and keys. `pnpm test` names the file and the key when one is missing.

**The Khmer text needs a review by a native speaker** before real buyers see it.

## Demo controls

**Press and hold the screen title for 1 second**, or add `?demo=1` to the address.

| Control | Effect |
|---|---|
| Next status | Moves the newest active order one step forward |
| Mark ready for pickup | Jumps the newest paid order to ready, and adds the bot message |
| Payment arrives | Confirms the pending order now |
| Hold ends | Expires the pending order now |
| Close this sale | Closes the sale shown on the button |
| Sell out a product | Sets the first product with kg left to 0 |
| Open channel, Open bot | Opens the simulated Telegram screens |
| Reset demo | Restores all data, the clock and the basket, and signs the buyer out |

**The demo clock** starts at 11:40 today after each reset, then runs normally. If the app is opened more than 3 hours after the last reset, it resets by itself.

**To turn the demo parts off,** set `NEXT_PUBLIC_DEMO` to anything except `true` in `apps/buyer/.env`, then build again. This removes the panel, the "Demo" label and the `/demo/*` pages.

## Presenter script (3 minutes)

The script uses the English button names. The app starts in Khmer with the same buttons in the same places. To present in English, switch the language in the menu first.

Before you start, open the demo controls and tap **Reset demo**. Then open `/demo/channel`.

| Time | Do | Say |
|---|---|---|
| 0:00 | Show the channel | Each sale from a province gets its own post, with prices and a closing time |
| 0:20 | Tap **Order from this sale** on Mixed vegetables, then **Continue with Telegram** | No password. The buyer lands on the sale they tapped |
| 0:40 | Choose morning glory 2 kg, long beans 1 kg, cucumber 2 kg | Buyers tap + and −. They cannot choose more than is left |
| 1:00 | Tap **Add to basket**. Choose **National Bank of Cambodia, Sen Sok** and type any phone number, such as 012 345 678 | Pickup is the next day. The point and phone are remembered for next time |
| 1:20 | Tap **Pay 15,500 ៛** | The goods are held for 10 minutes, so nobody else can buy them |
| 1:35 | Tap **Open banking app** and wait 3 seconds | The page moves on by itself when the payment arrives |
| 1:55 | Hold the title, tap **Mark ready for pickup** | We now play the staff at the drop-off point |
| 2:10 | Hold the title, tap **Open bot** | Each buyer gets a personal message |
| 2:25 | Tap **Show pickup code** | Staff scan this code and hand over the package |
| 2:40 | Tap the back arrow twice to reach the **My orders** tab | Current and past orders are in one place |

**If there is time:** open the other sale while goods are in the basket to show "Start a new basket?". Or use **Sell out a product** on the basket screen, then tap Pay.

## Open it inside Telegram

1. Deploy the app to an HTTPS address. Any host that runs Next.js works.
2. **Manual step:** in Telegram, open [@BotFather](https://t.me/BotFather) and create a bot with `/newbot`.
3. **Manual step:** in @BotFather, create a mini app for that bot with `/newapp`. Set its URL to your HTTPS address, and choose a short name.
4. Open `https://t.me/<bot>/<app>?startapp=SO-0024`, using your bot's username and the short name.

**Never put the bot token in this code.** The demo does not need it.

**Real channel posts** must use a normal URL button with the `t.me` link above. `web_app` buttons only work in private chats with the bot, not in channels.

## Connect the real backend

Screens only use the hooks in `apps/buyer/src/lib/api/hooks.ts`, so they do not need to change.

| File | What to do |
|---|---|
| `apps/buyer/src/lib/api/types.ts` | Keep. `BuyerApi` is the contract the backend must meet |
| `apps/buyer/src/lib/api/hooks.ts` | Change `const api = mock.buyerApi` to the real client |
| `apps/buyer/src/lib/api/mock.ts`, `apps/buyer/src/lib/api/seed.ts` | Replace with a client that calls the backend. Throw `ApiError` with the same codes |
| `apps/buyer/src/features/demo/clock.ts` | Remove. `now()` follows the server once the API client passes `X-Server-Time` to `setServerTime()` |
| `apps/buyer/src/lib/telegram/index.ts` | Send the signed `initData` to the backend. The backend must validate it before trusting who the buyer is |
| `apps/buyer/src/features/payment/PayScreen.tsx` | Show the KHQR code from the payment provider, and open the real banking app link |
| `apps/buyer/src/features/demo/`, `apps/buyer/src/app/demo/` | Delete, along with their uses in `AppGate.tsx`, `Providers.tsx` and `Screen.tsx` |

The mock returns names in the chosen language. The real client should send the language with each request, for example in an `Accept-Language` header.

Colours and shapes are at the top of `packages/ui/src/styles/base.css`.

## Product photos

| Product | Source | Licence |
|---|---|---|
| Morning glory, long beans | Supplied by the project owner | **To confirm** before public use |
| Cucumber | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Cucumber_from_Denmark.jpg) | CC0 |
| Eggplant | [rawpixel](https://www.rawpixel.com/image/5965683/photo-image-background-public-domain-plant) | CC0 |
| Pumpkin | [rawpixel](https://www.rawpixel.com/image/5910661/image-background-public-domain-plant) | CC0 |

To change a photo, replace the file in `apps/buyer/public/products/`. Use a square picture on a white background.

## Assumptions

**Orders and basket**
- The basket empties when the order is created, because the order now holds the goods. Back from the payment screen goes to My orders, where an unpaid order shows "Waiting for payment".
- An order whose hold ended is not listed in My orders. Its payment screen explains what happened.
- The two drop-off points are real National Bank of Cambodia locations with real map links. Their opening hours are still samples.
- No drop-off point is chosen for the buyer the first time.
- Basket rows show the photo and an outlined quantity button, by request. A tap opens it to − and +. Tapping − at 1 kg asks first, then removes the product.
- The main sales screen shows a floating basket button when there are goods, by request. Its number counts products, not kg. Goods chosen on a sale screen are kept in the basket when the buyer goes back without tapping "Add to basket".
- Setting every product back to 0 on the sale screen also empties the basket.
- The switch-sale choice appears when the buyer opens the other sale, before they can add goods from it.

**Screens**
- The main colour is green, by request, instead of the blue in the brief and the designs. "Paid" and "Being packed" labels stay blue, so they are not mistaken for the green "Ready for pickup".
- "Open sales" and "My orders" are tabs at the bottom, by request, instead of the list icon in the designs. Screens with their own bottom button, such as a sale or the basket, have no tabs.
- The menu at the top right opens a drawer that slides in from the right and has the profile and the language choice.
- The profile shows the Telegram name, username and photo from sign-in. Telegram does not share the phone number by itself, so the buyer types it.
- The default pickup location and phone number are the ones the basket remembers. Changing them in either place changes both.
- Inside Telegram there is no header or burger button of our own, by request. The title sits in Telegram's header, between its buttons, and the menu opens from **⋯**, then **Settings**. Telegram does not let an app rename that item, add others, or change the text of its header.
- Where Telegram is not in fullscreen, such as on a computer, its header shows the bot name and our title is right below it. Telegram versions older than 7.0 keep our own header and burger button.
- In a browser, the X on the first screens goes to the simulated channel. Inside Telegram, Telegram's own close button is used.
- Zoom is off and the page itself never scrolls, by request, so it feels like a phone app. Buyers who need larger text must use their phone's text or zoom settings.
- Order details also list the items. The design shows only the progress.
- Swiping right goes back, by request. The screen follows the finger, with the previous screen below it. It goes back when let go past 40% of the width or after a quick flick, and returns to its place otherwise. In a browser, swipes that start at the very left edge are left to the browser.
- Screens slide when the buyer taps a button or link, or swipes. The browser's own back button and swipe have no slide, because React skips them.
- The channel includes yesterday's closed sale, marked closed, and opens at the newest post like Telegram does.
- Inside Telegram, "Save KHQR image" asks the buyer to take a screenshot, because Telegram cannot save an image made on the page.

**Demo**
- SO-0023 has sample quantities, because the brief gives none.
- "Next status" also moves an unpaid order to paid.
- "Close this sale" and "Sell out a product" use the sale on screen, then the basket's sale, then the first open sale. The button shows which one.
- "Reset demo" also signs the buyer out and forgets the phone number, so each show starts the same. The language stays as chosen.
- If a buyer refuses bot messages in Telegram, `/demo/bot` stays empty for them.
- Instant-navigation checks in `next dev` are off, because all data is in the browser and no page can render on the server.
