# Build the first buyer demo: Telegram mini service

You are building the first clickable demo of the **buyer** side of an agri marketplace. Buyers open it inside Telegram, order vegetables from a province, pay by KHQR and collect the next day in Phnom Penh. **All data is mocked.** The demo is for showing real end users, so it must feel finished on a phone.

## 1. Read these first

| File | Use it for |
|---|---|
| `docs/PRD.md` | Product rules. Focus on sections 4, 6.4, 10, 11 and 13.3 |
| `docs/screens/*.png` | The approved layout of each buyer screen, 390 px wide |
| `docs/assets/products/*.svg` | Product pictures for the mock data |

If they disagree: this prompt wins, then the PRD, then the screens. The design links in the PRD are private, so use the PNG files instead of opening them.

The PNG files hold sample dates, sample amounts and placeholders in square brackets, such as `[Address]`. Take the layout and wording from them, but take the data from section 8.

## 2. Scope

**Build:** TG-1 (simulated) and BUY-1 to BUY-11 from the PRD.

**Do not build:** staff screens, a real backend, a database, a real bot, real KHQR payment or real Telegram login checks. Do not add features that are not listed here.

## 3. Start the project

This folder already contains `docs/`. Create the app in this same folder with the latest Next.js:

```bash
node -v   # needs 20.9 or newer
pnpm create next-app@latest . --ts --tailwind --eslint --app --src-dir --empty --import-alias "@/*" --use-pnpm --yes
pnpm add @tanstack/react-query zustand qrcode.react
pnpm add -D vitest @playwright/test @types/node@22
pnpm exec playwright install chromium
```

This was tested on 24 December 2026 with Next.js 16.5.3 and React 19.3.1. If a newer stable version installs, use it. pnpm may print a peer warning about `eslint`. Lint still runs, so leave it.

**Before writing any code,** read `AGENTS.md` and the matching guides in `node_modules/next/dist/docs/`. This Next.js version may differ from what you remember. Use its current conventions, not older ones.

Copy `docs/assets/products/` to `public/products/`.

## 4. Technical rules

1. **App Router, TypeScript strict.** No `any`. Pages that depend on Telegram, the basket or mock data are client components. Keep server components where nothing interactive is needed.
2. **One data boundary.** Define a typed `BuyerApi` interface in `src/lib/api/types.ts`. Put the mock in `src/lib/api/mock.ts`. Screens call it only through TanStack Query hooks, so a real backend can replace the mock without changing any screen.
3. **The mock acts like a server.** It keeps its state in `localStorage`, waits 300 to 600 ms before replying, and enforces the rules in section 7. Wrap storage in `try/catch` and fall back to memory.
4. **Basket state** lives in a small Zustand store, saved in `localStorage`.
5. **Money is whole riel, quantity is whole kg.** Never use decimals. Format as `15,500 ៛` and `5 kg`.
6. **Times** show in `Asia/Phnom_Penh`, whatever the phone's time zone.
7. **All interface text** goes in `src/lib/copy.ts`, in English. Khmer will be added later, so leave room for longer text and never build sentences by joining fragments.
8. **No hydration warnings.** Read `window`, storage and Telegram data only after mounting.
9. **Tailwind CSS only for the interface.** Build the shared components yourself in `src/components/`. Do not add a UI or component library (shadcn/ui, Radix, MUI, Ant Design or similar), an icon package or an animation library. Use the native `<dialog>` element for the bottom sheet, inline SVG for icons and CSS for motion.

Suggested structure:

```
src/
  app/                  routes from section 6
  components/           shared UI: Button, Card, StatusChip, QuantityControl, BottomBar, Sheet
  features/             sales, basket, payment, orders, demo
  lib/api/              types.ts, mock.ts, seed.ts, hooks.ts
  lib/telegram/         wrapper from section 5
  lib/                  copy.ts, format.ts, clock.ts
```

## 5. Telegram integration

Use Telegram's official script. Do not add a Telegram SDK package.

- Load `https://telegram.org/js/telegram-web-app.js` in the root layout with `next/script` and `strategy="beforeInteractive"`. The script writes styles on `<html>`, so add `suppressHydrationWarning` there.
- Wrap `window.Telegram.WebApp` in one typed module, `src/lib/telegram/`. No other file touches `window.Telegram`.
- The app must also work in a **normal browser**. When it is not inside Telegram, use the mock user and an in-app back button.

| Need | How |
|---|---|
| Startup | Call `ready()` early, then `expand()` |
| Open a specific sale | Read `start_param`, for example `SO-0024` from `t.me/<bot>/<app>?startapp=SO-0024`. In a browser, accept `?startapp=SO-0024` too |
| Back | Show Telegram's `BackButton` on every screen except the first, and hide the in-app one |
| Layout | Use the safe-area and content-safe-area CSS variables. Pin bottom bars with `--tg-viewport-stable-height`, with `100dvh` as the fallback |
| Colours | Keep the app light. Set Telegram's header and background colours to match |
| Touch feedback | Light haptic on + and −, success haptic when payment is confirmed |
| Bot messages | On "Continue with Telegram", call `requestWriteAccess()`. If the buyer says no, continue, and say that ready messages will not arrive |
| Accidental closing | Turn on closing confirmation on the payment screen only |

Check `isVersionAtLeast()` before using a newer method, and carry on quietly if it is missing.

**Identity:** `initDataUnsafe.user` is fine for showing a name in this demo. Add a comment that a real backend must validate `initData` before trusting it.

## 6. Screens and routes

Match the PNG for layout, content and wording.

| Route | PRD | Screen file | Key behaviour |
|---|---|---|---|
| `/` | | | Goes to `/welcome` if not signed in. Otherwise opens the sale in `start_param`, or `/sales` |
| `/welcome` | BUY-1 | `02-sign-in.png` | After continuing, go to the sale the buyer came from, or `/sales` |
| `/sales` | BUY-2 | `03-open-sales.png` | All open sales, soonest closing first. Link to My orders |
| `/sales/[number]` | BUY-3, BUY-11 | `04-choose-goods.png`, `12-sale-closed.png` | Product grid, or the closed message with other open sales |
| (sheet) | BUY-4 | `06-switch-sale.png` | Opens when the basket holds goods from another sale |
| `/basket` | BUY-5 | `05-basket.png` | Items, drop-off point, phone number, total. Has an empty state |
| `/orders/[number]/pay` | BUY-6 | `07-pay.png` | Demo QR, hold countdown, waiting state |
| `/orders/[number]` | BUY-7 | `08-order-confirmed.png` | Success message after payment, then works as order details with live progress |
| `/orders` | BUY-8 | `09-my-orders.png` | Current and past orders. Has an empty state |
| `/orders/[number]/pickup` | BUY-10 | `11-pickup-code.png` | Large order number and QR. Only when ready for pickup |
| `/demo/channel` | TG-1 | `01-channel.png` | Simulated channel with one post for each sale |
| `/demo/bot` | BUY-9 | `10-ready-message.png` | Simulated bot chat for this buyer's orders |

### Details that matter most

**Quantity control on the product card.** This was specifically requested:
- A floating round "+" sits at the top right of the product picture.
- Tapping it changes it to "− 1 +" in the same place.
- Going back to 0 returns it to "+".
- Buyers cannot type a number.
- "+" is disabled at the quantity left. A product with 0 kg left shows "Sold out" and no control.

**Bottom button on the sale screen:** "Add to basket, 5 kg, 15,500 ៛", updating live. When nothing is chosen it is disabled and reads "Choose goods".

**Basket:** the drop-off point and phone number are required before paying. Remember both for the next order. For the demo, accept any phone number with 8 to 15 digits, with or without spaces or a leading +.

**Payment:**
- Creating the order holds the goods for 10 minutes and shows a countdown.
- The QR code must contain only the text `DEMO ONLY - NOT A PAYMENT`. Print "Demo QR, do not pay" under it. **Never generate a valid KHQR code or use the KHQR logo.**
- "Open banking app" simulates a payment that succeeds after 3 seconds.
- The screen checks the order status every 2 seconds and moves on by itself when it is paid.

## 7. Rules the mock must enforce

1. Kg left = offered − sold − held. It never goes below 0.
2. Creating an order checks the quantity left again. If something ran out, return a clear error, and have the basket show what changed.
3. An unpaid order expires when its hold ends, and the goods go back on sale.
4. No new orders after a sale closes. An order created before closing can still be paid within its hold.
5. One order holds goods from one sale only.
6. Paying the same order twice has no extra effect.
7. Order status only moves forward: `pending_payment` → `paid` → `packing` → `on_the_way` → `ready_for_pickup` → `collected`. Other endings are `expired` and `not_collected`.
8. The pickup QR contains a random token, not the order number.

## 8. Mock data

**Demo clock.** The demo must work at any time of day. Each time demo data is reset, the clock starts at **11:40 today** and then runs normally. Pickup is always the next day. Every date and countdown uses this clock (`src/lib/clock.ts`), never `Date.now()` directly. If the app is opened more than 3 hours after the last reset, reset it automatically, so a presenter never starts with closed sales.

The demo controls change an order's status but do not move the clock. For steps that happen the next day, show the pickup date with a sample time: packing 10:00, on the way 11:00, ready 14:00.

**Buyer in a browser:** Dara.

**SO-0024, Mixed vegetables** from Kampong Thom. Opened 08:10, closes 15:00.

| Product | Price per kg | Offered | Left |
|---|---|---|---|
| Morning glory | 3,000 ៛ | 60 kg | 22 kg |
| Long beans | 4,500 ៛ | 40 kg | 18 kg |
| Cucumber | 2,500 ៛ | 80 kg | 39 kg |
| Eggplant | 3,500 ៛ | 50 kg | 33 kg |
| Pumpkin | 2,000 ៛ | 70 kg | 58 kg |

**SO-0025, Cucumber and pumpkin** from Battambang. Opened 08:05, closes 16:00.

| Product | Price per kg | Offered | Left |
|---|---|---|---|
| Cucumber | 2,600 ៛ | 90 kg | 40 kg |
| Pumpkin | 2,100 ៛ | 70 kg | 30 kg |

**SO-0023, Morning glory and beans** from Kampong Thom. Closed yesterday at 15:00. Use it to show the closed screen.

**Existing orders**

| Order | Sale | Items | Total | Point | Pickup | Status |
|---|---|---|---|---|---|---|
| 0131 | SO-0023, Morning glory and beans | Morning glory 1 kg, long beans 1 kg | 7,500 ៛ | 1 | Today | On the way |
| 0098 | SO-0019, Mixed vegetables | Morning glory 3 kg | 9,000 ៛ | 1 | 3 days ago | Collected |

The next new order is number **0147**. The basket starts empty.

**Drop-off points:** "Drop-off point 1" and "Drop-off point 2". Both use "Sample address, Phnom Penh" and "08:00 to 18:00 (sample)". "Open in maps" shows a short message that the map link comes later. Do not invent real addresses.

## 9. Demo controls

The presenter plays the staff side with a hidden panel. Open it by **pressing and holding the screen title for 1 second**, or by adding `?demo=1`. Turn the panel and `/demo/*` routes off when `NEXT_PUBLIC_DEMO` is not `true`. Set it to `true` in a committed `.env`, since it is not a secret.

| Control | Effect |
|---|---|
| Next status | Moves the newest active order one step forward |
| Mark ready for pickup | Jumps the newest paid order to ready, and adds the ready message to `/demo/bot` |
| Payment arrives | Confirms the pending order now |
| Hold ends | Expires the pending order now |
| Close this sale | Closes the sale on screen |
| Sell out a product | Sets the first product with kg left to 0 |
| Open channel / Open bot | Goes to the simulated Telegram screens |
| Reset demo | Restores all mock data, the clock and the basket |

Show a small "Demo" label in the app header so nobody mistakes it for the live service.

## 10. Look and feel

Clean, light and simple, close to the PNG files. Put these in the theme as named tokens, so the style can be changed in one place later.

| Token | Value |
|---|---|
| Primary | `#1d4f91` |
| Primary tint | `#e4edf8` |
| Text / muted text | `#1c2126` / `#59626b` |
| Lines / page background | `#dfe3e7` / `#f4f5f7` |
| Product picture background | `#edf4ea` |
| Chip: info | `#1d4f91` on `#e2ecfa` |
| Chip: ready | `#17603f` on `#e3f3ea` |
| Chip: waiting | `#7a4d00` on `#fdf0d5` |
| Chip: neutral | `#4a525a` on `#e9ecef` |

- **Font:** Inter with Noto Sans Khmer, through `next/font`. The ៛ sign must be clear at body size.
- **Shape:** cards 14 px radius, buttons 12 px radius and at least 48 px high.
- **Touch targets:** at least 44 px.
- **Width:** design for 360 to 430 px. On a wide screen, centre a phone-width column.
- **States:** every screen that loads data needs loading, empty and error states. Use skeletons, not a full-page spinner.
- **Motion:** short and useful only, such as the quantity control opening. Respect reduced motion.
- **Accessibility:** real buttons and labels, visible focus, readable contrast, and no meaning shown by colour alone.

## 11. How to work

Work in this order, and make one commit after each step:

1. Project setup, tokens, Telegram wrapper, demo clock
2. `BuyerApi`, seed data and mock rules, with tests
3. Welcome, open sales, choose goods, closed sale
4. Basket and the switch-sale sheet
5. Payment, confirmation, my orders, pickup code
6. Simulated channel and bot, demo controls
7. Polish, tests and `README.md`

- Start with a short plan, then build. Do not wait for approval between steps.
- If something small is unclear, choose the simplest option that fits the PRD, and list it under "Assumptions" in the README.
- Stop and ask only if a choice would change the product rules.
- Compare each finished screen with its PNG at 390 × 844 before moving on.

## 12. Done when

**Checks pass**
- `pnpm lint`, `pnpm build` and all tests succeed, with no console errors or hydration warnings.
- Unit tests cover rules 1 to 7 in section 7.
- One Playwright test at 390 × 844 runs the full path: channel post → sign in → choose 5 kg → basket → pay → confirmed → mark ready → bot message → pickup code.

**The demo works by hand**
- Opening `/?startapp=SO-0024` lands on that sale after sign-in.
- Morning glory 2 kg, long beans 1 kg and cucumber 2 kg come to 5 kg and 15,500 ៛.
- Adding goods from a second sale shows the switch-sale choice, and both answers work.
- Refreshing any screen keeps the basket and orders.
- "Reset demo" gives a clean start in under 5 seconds.
- Everything works in a normal browser, without Telegram.

**The README explains**
- How to run it, and how to use the demo controls
- A 3-minute presenter script
- How to open it inside Telegram: deploy to an HTTPS address, create a bot and a mini app in @BotFather, set the app's URL, then open `https://t.me/<bot>/<app>?startapp=SO-0024`. Mark the @BotFather steps as manual, and never put a bot token in the code
- That a real channel post must use a normal URL button with that `t.me` link, because `web_app` buttons only work in private chats
- Which files to replace when the real backend is ready
- Assumptions you made

When you finish, reply with what works, what does not, and the assumptions you made.
