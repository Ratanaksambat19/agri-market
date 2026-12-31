# Frontend tasks: buyer and staff apps

> **New since 31 December 2026:** buyers pay first. The work for that is in `agri-marketplace-frontend-tasks-v4.md`. The rules in sections 1 to 4 here still count. Do not start BUYER-7, BUYER-10 or QA-2 from this list. Their new versions are V4-9, V4-12 and V4-17.

| | |
|---|---|
| **Date** | 28 December 2026 |
| **For** | Frontend developers, including juniors |
| **Based on** | `agri-marketplace-prd-v3.md`, `agri-marketplace-srs-v3.md`, the [V3 canvas](https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM) and the current code |
| **Total** | 76 tasks: 11 foundation, 28 building blocks, 31 screens, 6 whole-app checks. 4 more wait on other teams |

**Contents:** [1 How this works](#1-how-this-works) · [2 Rules for every task](#2-rules-for-every-task) · [3 Mobile rules](#3-mobile-rules) · [4 Permissions](#4-permissions) · [5 Wave 0](#5-wave-0-foundation) · [6 Wave 1](#6-wave-1-building-blocks) · [7 Wave 2, staff](#7-wave-2-staff-screens) · [8 Wave 2, buyer](#8-wave-2-buyer-screens) · [9 Wave 3](#9-wave-3-whole-app-checks) · [10 Waiting on others](#10-waiting-on-others) · [11 Task board](#11-task-board) · [Appendix A: endpoint types](#appendix-a-endpoint-types) · [B: endpoints](#appendix-b-endpoints) · [C: sample data](#appendix-c-sample-data)

---

## 1. How this works

Tasks come in four waves. **Inside waves 1, 2 and 3, no task waits for another task in the same wave.** Each one only needs work from earlier waves.

```mermaid
flowchart LR
  W0[Wave 0<br/>Foundation<br/>lead or senior] --> W1[Wave 1<br/>Components, data hooks,<br/>mock behaviour]
  W1 --> W2[Wave 2<br/>Screens]
  W2 --> W3[Wave 3<br/>Whole-app checks]
```

| Wave | Who | Can run side by side? |
|---|---|---|
| 0 Foundation | Lead or senior | Partly. The order is in section 5 |
| 1 Building blocks | Anyone | Yes, all of them |
| 2 Screens | Anyone | Yes, all of them |
| 3 Whole-app checks | Anyone, with a senior reviewing | Yes, all of them |

**Wave 0 cannot be shared out to juniors.** It decides the structure everyone else builds on. Merge all of it before starting wave 1.

### Why nobody gets blocked

- **No backend needed.** A mock API answers every endpoint from the SRS at its real address. Switching to the real backend changes one setting.
- **No empty links.** Wave 0 creates every route and every component file as a stub. You replace the inside of your own stubs.
- **No shared files.** Each task lists the files it owns. Two tasks in one wave never edit the same file.
- **No missing designs.** Where the canvas has no screen, the task gives the layout and the text.

### What wave 0 left for you

Wave 0 is built. Read the part for your kind of task before you start.

**Everybody**

- Run `pnpm dev`. The buyer app is on port 3000, the staff app on 3001, the mock API on 4000.
- Add a package only with the pnpm version in `package.json`: `npx pnpm@8.15.5 add ...`. A newer pnpm changes the whole lockfile.
- `Date.now()` and `new Date()` are lint errors. Use `now()` and `useNow()` from `@agri/shared`. `useNow()` is 0 in the first render, so do not show it there.
- Each screen has an empty offline bar with `role="status"`. In browser tests, look for a status by its text, not only by its role.
- A production build needs `API_ORIGIN`, and has no test people and no demo unless you ask for them. See "Settings for a build" in `README.md`.
- For one line of text that may be cut, use `oneLine` from `@agri/ui`, not `truncate`. `truncate` cuts the lower part of Khmer letters.
- A test marked `test.fixme` with your task ID is yours. Take the mark away and correct the texts.

**UI tasks**

- Every component has a stub and a gallery page: `localhost:3001/dev/ui`.
- UI-2: `NumberField` removes everything except digits, so `2.5` becomes 25. The cursor also jumps to the end after a Khmer digit in the middle. Both are marked in the code.
- UI-5: `useTabParam` already remembers the last tab when someone goes back.
- UI-6: a sheet already closes when a spinner inside it never stops. Keep that test passing.
- UI-9: `ScreenLayout` already shows `OfflineBar`. Do not add it to a screen.

**DATA tasks**

- Use `useActionMutation` for every change. While the phone is offline it fails at once, and nothing is sent later.
- DATA-5 and BUYER-5: use one key for one attempt. After a success, make a new key for the next payment or order.
- DATA-6: the 401 rule is already in `session.ts`, with tests.
- DATA-9: until this is done, a reload empties the basket.
- Test pages go in `src/app/(staff)/dev/data/<name>/page.dev.tsx` or `src/app/(buyer)/dev/data/<name>/page.dev.tsx`. The address is `/dev/data/<name>`.
- Staff: a new key in `queries/keys.ts` also needs a sample answer in `shell/pageAccess.test.ts`.

**MOCK tasks**

- Change the state in `state.ts` through your own file in `routes/`. The answers in `views/` follow it.
- `/__mock/next` takes a `path` and a `method`, so a background refresh does not use up your planned failure.
- MOCK-6: Excel needs no package. The PDF uses `pdfkit`, for its Khmer letters.

**Screens**

- STAFF-1 and STAFF-21: the browser tests look for buttons named "Sign in", "Sign out" and one with each person's name.
- STAFF-15: do not wait for `useSale`. Drop-off staff may not load a sale.
- BUYER-1, BUYER-2 and DATA-6: write `process.env.NEXT_PUBLIC_DEMO === "true"` in the file that needs it. A shared constant would leave demo code in the real app.
- BUYER-5: empty the basket only when the form goes away, or "Your basket is empty" shows for a moment. `CheckoutForm` has a note.
- STAFF-2 and STAFF-14: do not link a sale or delivery that the person may not open. The page would say "You cannot open this page".

### What wave 1 left for you

Wave 1 is built. Each hook and component has a comment that says how to use it. Read it before you use one. The lines below are what is easy to miss.

**Every screen**

- `ActionButton` and `Button`: always pass `loading={mutation.isPending}`, also while it is false. Without it a double tap counts twice.
- Two buttons side by side go in a grid, so they are equally wide.
- Moving to the first error: find `[aria-invalid="true"]` and focus it.
- Show the answer of a change in the callbacks of `mutate()`, because the screen can be replaced right after.
- `ApiError.details` is `unknown`. Read only the parts that the note of the hook names.
- Lists that load more: load the next page only when `hasNextPage && !isFetchingNextPage && !isFetchNextPageError`. Without the last part a failing page is asked for without end.
- The phone's back button closes a sheet by itself. What is inside a sheet is gone when it closes, so keep what must stay in the screen. To leave the screen from a sheet, use `router.push` or `router.replace`, not `router.back()`.
- `PullToRefresh`: one for each screen, directly in `ScreenLayout`. Return the promise, such as `query.refetch()`.
- For browser tests, load the data you need with `/__mock/reset`. The addresses of all controls are in `apps/mock-api/README.md`.

**Staff**

- STAFF-3, 4, 5, 6: on `CHANGED`, say that someone else changed the draft, and fill the form again from the `sale` prop. Deleting can give `CHANGED` too. On `NETWORK`, stay on the step.
- STAFF-5: opening gives `INVALID_STATUS` when it is already open. The page then moves by itself.
- STAFF-7: `/__mock/fail-post` makes the channel post fail, so you can see the warning.
- STAFF-13: `onBusy` of `PhotoPicker` is true from choosing the photo until it is uploaded. Saving waits for it. The picker shows only `photoUrl`, so make an object URL from the photo after the upload, and release it later. To ask before leaving with unsaved changes, use `useBackGuard(dirty, ask)` for the phone's back button, and `onBack` of `ScreenLayout` for the header button and the swipe. It returns false to stay. To leave, clear `dirty` first and then call `router.replace(back, GO_BACK)`.
- STAFF-16: look at `arrivedBy` first. If it is not this person: "Already confirmed by Chenda". If `savedAsSent` is false: an earlier count was saved, not this one. Only then: "29 buyers were messaged".
- STAFF-18: after a code or a problem the camera is off. Set `active` to false and then true to scan again.
- STAFF-19: show `method` and `amount` from the answer, not from the form. On `AMOUNT_CHANGED`, clear the method. With `details.saved`, say that 6,800 ៛ was already taken and the new amount is for the new goods. On `ALREADY_PAID` with `moreToCome`, say that the rest has not arrived. On `NETWORK`, offer "Try again" and the pickup list.
- STAFF-20: `INVALID_STATUS` with `status: "finished"` means that it is done.

**Buyer**

- BUYER-1, 5, 9: save the phone number and pickup point when the buyer leaves the field, with one `useSaveBuyer()` for each field. The server saves the phone number without spaces.
- BUYER-3, 6, 7: read the number in the address once, as `apps/staff/src/shell/useRouteParams.ts` does. In a screen that Next.js keeps hidden, `useParams` gives the address of the next page, and the kept screen loses its place.
- BUYER-3, 4: `dataUpdatedAt` says how old the goods on screen are.
- BUYER-5: always open the order that comes back.
  - `placedEarlier`: say "You already placed this order at 14:05", and name what is in `notAsSent` as not ordered.
  - Only `notAsSent`: say "perhaps not ordered", with what is in it.
  - Call `removeUnknown(groups.map(({ sale }) => sale))` in an effect when the goods have loaded. If it returns true, say that some goods are no longer sold. BUYER-4 does not call it.
  - The button can stay busy for some seconds after a lost connection, while the hook tries again.
- BUYER-7: the code stays on the phone after it was loaded once, also without a signal.
- BUYER-10: the types of the messages are in `apps/mock-api/src/routes/control.ts`. Copy them, because an app cannot import the mock.

### What the real API changed

INT-1 changed the types, the data hooks and the mock to match the real API (30 December). **Where a task below says something else, this section is right.**

**Every screen**

- An item has two names. Use `itemName(item)` from `src/lib/itemName.ts` in the staff app. Other answers have one `name`, already in the right language.
- `sale.status` is now one field. From `packing` to `ready_for_pickup` the sale is closed, and `StatusChip` shows the right words. Test for `"open"`, `"draft"` or `"completed"`, never for `"closed"` alone. The permission rules know this.
- `buyerCount` is people and `orderCount` is orders. Orders not collected in a completed sale: `orderCount - collectedCount`.
- Delivery, pickup and handover rows have no photo. `ProductPicture` shows its placeholder.

**Staff**

- The second pickup point is now **វត្តភ្នំ** (Wat Phnom). Its id is still `phnom_penh`. The staff screens on the canvas still have the old name.
- STAFF-1 is built, because the real API needs it: a form with username and password. With the mock, the password of every test person is `mock`, or tap a name.
- STAFF-3 and 4: **a draft needs every field** (decided 30 December). A new sale stays on the phone, in `useNewSale` from `src/lib/newSale.ts`, until step 2 is complete. The two tasks still do not depend on each other.
- STAFF-3: an item in a draft can have `hidden: true`. Say that it must be taken out, because opening the sale is refused.
- STAFF-5: `usePostPreview(sale)` gives the text of the post. It is HTML with only `<b>` and line breaks. Split it yourself and never use `dangerouslySetInnerHTML`.
- STAFF-9: `sale.points` has orders and kg, and only points with orders. The status of each point is in `useDelivery(sale.number, point.id)`.
- STAFF-10: the photo is in the sale. Find it by `saleItemId`, which is the `id` of an item in `sale.items`.
- STAFF-11: `useSortingList(sale)` has every point at once.
- STAFF-13: there are two name fields. Khmer is needed, English is not. Use `useCreateItem()` for a new item and `useSaveItem(id)` for a change. `useUploadPhoto()` also gives the `photoUrl`.
- STAFF-14: `useDeliveries()` gives one row for each sale at each point, already in the right order.
- STAFF-15: `finishedAt` and `finishedBy` are there too.
- STAFF-20: `usePickupSummary()` still has `orders` and `packsHandedOver`. The money is in `money.cash`, `money.khqr` and `money.total`, and what is left in `ordersLeft`.

**Buyer**

- BUYER-5: `notAsSent` is now always certain, so it never needs "perhaps".
- BUYER-6, 7: `mapUrl` can be `null`. Then show no map link. In a part it is `totalKg` and `paymentMethod`.
- BUYER-8: `useOrders()` loads 20 orders at a time. Load more at the end of the list, as its comment says.
- BUYER-9: the photo comes from Telegram, not from the server. `Avatar` already does this.

### How to do a task

1. Take any task from the current wave on the [task board](#11-task-board).
2. Read the task, then sections 2, 3 and 4 once.
3. Create the branch named in the task.
4. Change only the files under **Own**. If you need a change elsewhere, ask for it in your hand-over message. Do not make it yourself.
5. Check your work against **Done when** and the [definition of done](#24-definition-of-done).
6. Push the branch and send the reviewer its **Create PR** link. See below.

### Branches and pull requests

**One task is one branch and one pull request.** The developer pushes the branch. Sambat reviews it, creates the pull request and merges it.

| Step | Who | What |
|---|---|---|
| 1 | Developer | Start from the newest `main` and create the task's branch |
| 2 | Developer | Commit often, with the task ID first: `STAFF-4: add closing time` |
| 3 | Developer | When finished, bring in the newest `main` and run the checks again |
| 4 | Developer | Push, wait for the checks to pass, and send the hand-over message |
| 5 | Sambat | Open the link, read the changes, and create the pull request |
| 6 | Sambat | Ask for changes in the pull request, or merge. Then tick the task and delete the branch. Wave 0 needs merge commits, because its branches build on each other. From wave 1, squash and merge is fine |

```bash
# Start
git switch main && git pull
git switch -c staff-4-create-details

# Finish
git fetch origin && git merge origin/main
pnpm lint && pnpm test
git push -u origin staff-4-create-details
```

**Hand-over message**, which Sambat can paste into the pull request:

```
STAFF-4: Create a sale, step 2: details
Create PR: (link from the task board)
Screens: canvas next to the app, at 390 px
Tested as: distributor, viewer
Phone used: iPhone 14, Safari
Changes needed outside my files: none
```

- Never push to `main`, and never put two tasks in one branch.
- Do not start from another person's unfinished branch. Everything a task needs is already in `main`.
- After changes are asked for, push to the same branch. The pull request updates by itself.
- If fixing something needs a new branch after merging, add `-fix` to the name, such as `staff-4-create-details-fix`.

**Sizes:** S is up to half a day, M about one day, L about two days, for a junior developer.

---

## 2. Rules for every task

### 2.1 Structure

```
nbc-agri-market/
  apps/
    buyer/          Telegram mini service
    staff/          Distributor and drop-off staff
    mock-api/       Answers every endpoint until the backend is ready
  packages/
    api/            Endpoint types, API client, ApiError
    access/         The permission hook, ActionButton, Can
    ui/             Shared components and styles
    shared/         Formatting, clock, language, storage
```

Import as `@agri/api`, `@agri/access`, `@agri/ui` and `@agri/shared`. Packages never import from apps, and apps never import from each other. The linter checks this.

### 2.2 Code rules

| # | Rule |
|---|---|
| C1 | Read the matching guide in `node_modules/next/dist/docs/` before using a Next.js feature. This version differs from older tutorials |
| C2 | Never call `fetch` or `useMutation` in a screen. Use the hooks in the app's `src/queries/` |
| C3 | Never check a role name. Use `can`, `ActionButton` or `Can` (section 4) |
| C4 | Use a component from `@agri/ui` when one exists. Never copy one into an app |
| C5 | Use color and radius tokens such as `bg-primary` and `rounded-card`. Never write a hex color in a screen |
| C6 | All text comes from your task's two language files, `km` and `en`, with the same keys. Khmer text is on the canvas |
| C7 | Call `t()` while rendering, never in a constant at the top of a file. Otherwise it keeps the old language |
| C8 | Next.js keeps earlier screens mounted but hidden. Use `useId()` for ids and radio names, or two screens will share them |
| C9 | Money, kg and dates always go through `formatRiel`, `formatKg` and the date functions in `@agri/shared` |
| C10 | Use `now()` from `@agri/shared`, not `Date.now()`. It follows the server's clock |
| C11 | Khmer text needs a line height of at least 1.5. Never cut Khmer with a fixed height |
| C12 | Never show a payment or handover as done before the server confirms it |

### 2.3 Every screen handles these states

| State | What to show |
|---|---|
| Loading | `QueryState` with a skeleton shaped like the content |
| Error | `QueryState` with "Try again" |
| Empty | `Message` with an icon, a title and one next step |
| Refresh failed | Keep the old data on screen |
| Sending | The button shows `loading` and cannot be pressed again |
| No permission | The button is not drawn. A whole screen shows "You cannot open this page" |

### 2.4 Definition of done

- [ ] Matches the canvas at 390 px wide, and nothing breaks at 360 px and 430 px.
- [ ] Every button that calls the API uses an action from section 4.
- [ ] Works with the mock API, with every state in 2.3 checked.
- [ ] Follows the mobile rules in section 3, checked on one real iPhone or Android phone.
- [ ] Khmer and English files have the same keys.
- [ ] `pnpm lint`, `pnpm test` and your own Playwright file pass.
- [ ] Only files under **Own** changed.
- [ ] The branch is pushed, its checks pass, and the hand-over message is sent with a screenshot next to the canvas screen.

---

## 3. Mobile rules

This is a phone app. Shared components already follow most of these rules, so use them instead of building your own.

| # | Rule | How |
|---|---|---|
| G1 | **No zoom when an input is tapped** | Every `input`, `textarea` and `select` has a font size of at least **16 px**. iPhones zoom in on anything smaller. `base.css` sets it, so never put `text-sm` on a field |
| G2 | **No double-tap or pinch zoom** | `touch-action: pan-y` on the page, already in `base.css`. Never override it |
| G3 | **Touch targets of at least 44 × 44 px** | The visible shape may be smaller, but the tappable area may not. Leave 8 px between targets |
| G4 | **Instant feedback on touch** | Use `active:` styles. Never depend on `hover:`, because phones have none |
| G5 | **Only the middle scrolls** | Header, tabs and bottom buttons stay still. Use `ScreenLayout`. Never set `overflow` on the page |
| G6 | **Scrolling stays inside** | Scroll areas use `overscroll-contain`, so a sheet never moves the page behind it |
| G7 | **The right keyboard** | Whole numbers: `inputMode="numeric"`. Phone: `type="tel"`. Search: `enterKeyHint="search"` |
| G8 | **The keyboard never hides the field or the button** | `ScreenLayout` handles it (UI-12). Do not put your own fixed bar at the bottom |
| G9 | **Safe areas** | Bottom bars add `var(--safe-bottom)` and headers add `var(--safe-top)` |
| G10 | **Taps and scrolls do not mix** | Act on `click`, not `touchstart`. A finger that scrolls must not press a button |
| G11 | **No accidental repeats** | Buttons are disabled while sending. Orders and payments also send an `Idempotency-Key` |
| G12 | **Less motion** | Animations stop when the phone asks for reduced motion. `base.css` handles CSS. Check it yourself for JavaScript animation |
| G13 | **Khmer in one-line fields** | Chrome cuts off lower vowels in `<input>`. `TextField` avoids this, so always use it for Khmer text |

### Gestures

Each gesture is built once. Screens turn it on and never write their own touch code.

| Gesture | What it does | Built in |
|---|---|---|
| Swipe right | Goes back, with the screen following the finger | `ScreenLayout`, from today's `useSwipeBack` |
| Swipe down on a sheet | Closes it | `Sheet` (UI-6) |
| Tap outside a sheet | Closes it | `Sheet` |
| Pull down on a list | Refreshes | `PullToRefresh` (UI-10) |
| Swipe between two tabs | Not used, because it clashes with swipe back | — |
| Tap + and − | Changes kg, with a light vibration in Telegram | `QuantityControl` in the buyer app |
| Long press | Opens the demo panel. Never used for a real feature | Buyer app only |

---

## 4. Permissions

### 4.1 One hook for both apps

`@agri/access` answers one question in one place: **may this person do this?** Both apps use the same code. Each app gives it a list of actions and who is signed in.

| App | Where the answer comes from |
|---|---|
| Staff | Permissions and drop-off points from `GET /staff/me` |
| Buyer | Whether the buyer is signed in. Buyers have no permission list, and the server only returns their own data |

```tsx
// A button for an action. It is not drawn when the action is not allowed.
<ActionButton action="delivery.arrive" pointId={delivery.point.id} status={delivery.status} onClick={openConfirm}>
  {t("arrive.button")}
</ActionButton>

// A link to a screen
<ActionLink action="sales.create" href="/sales/new">{t("sales.create")}</ActionLink>

// Anything else
<Can action="orders.view" status={sale.status}><OrdersCard sale={sale} /></Can>

// In code, such as choosing tabs. Without a point or status it means "could they ever do this?"
const { can } = useAccess();
const showItems = can("items.view");
```

TypeScript asks for `pointId` and `status` when an action needs them, so a missing check does not compile.

### 4.2 Rules

| # | Rule |
|---|---|
| P1 | Every button, link or field that reads or changes server data has an action from the tables below |
| P2 | Plain `Button` is only for things that stay on the phone: Cancel, Close, Try again |
| P3 | Queries pass `enabled: can(...)`. Changes use `useActionMutation`, which refuses to send a request that is not allowed |
| P4 | Every page is wrapped in `RequireAccess` with its action. Wave 0 sets this up |
| P5 | Hide what is not allowed. Do not grey it out |
| P6 | Never write `me.role`, except to show its name on the Account screen |
| P7 | On a `403`, the app reloads `/staff/me`, because access may have changed |
| P8 | Hiding a button is for comfort, not safety. The server checks again |

### 4.3 Staff actions

| Action | SRS | Permission | Needs point | Allowed status | Where it is used |
|---|---|---|:-:|---|---|
| `items.view` | A01 | `ITEMS.VIEW` | | Any | Items tab, item rows, choosing items |
| `items.create` | A02 | `ITEMS.CREATE` | | Any | "+" button, Save on a new item |
| `items.edit` | A03 | `ITEMS.EDIT` | | Any | Item row link, Save, Show in list |
| `items.uploadPhoto` | A04 | `ITEMS.CREATE` or `ITEMS.EDIT` | | Any | Photo picker |
| `sales.view` | A05, A06 | `SALES.VIEW` | | Any | Sales tab, sale cards |
| `sales.create` | A07 | `SALES.CREATE` | | Any | Create a sale |
| `sales.edit` | A08 | `SALES.EDIT` | | Draft | Continue, Save as draft |
| `sales.delete` | A09 | `SALES.EDIT` | | Draft | Delete draft |
| `sales.publish` | A10 | `SALES.PUBLISH` | | Draft | Open and post to Telegram |
| `sales.setClosing` | A11 | `SALES.SET_CLOSING` | | Open | Change time |
| `orders.view` | A12, A13 | `ORDERS.VIEW` | | Open, closed, completed | See orders, both tabs |
| `orders.sort` | A14 | `ORDERS.VIEW` | | Closed, completed | Sort by buyer |
| `orders.export` | A15 | `ORDERS.EXPORT` | | Open, closed, completed | Every Excel and PDF button |
| `delivery.view` | A16, A17 | `DELIVERY.VIEW` | ✔ | Any | Delivery tab, delivery cards |
| `delivery.arrive` | A18 | `DELIVERY.ARRIVE` | ✔ | Waiting for goods | Receive goods, Arrived, Confirm |
| `pickup.list` | A19 | `DELIVERY.HANDOVER` | ✔ | Ready for pickup | Pickup list |
| `pickup.scan` | A20 | `DELIVERY.HANDOVER` | ✔ | Any | Scan buyer code |
| `pickup.handover` | A21, A22 | `DELIVERY.HANDOVER` | ✔ | Ready for pickup | Hand over, Cash, KHQR, Confirm |
| `pickup.finish` | A23, A24 | `DELIVERY.HANDOVER` | ✔ | Ready for pickup | Finish pickup, Call buyer |

### 4.4 Buyer actions

| Action | SRS | Allowed when | Where it is used |
|---|---|---|---|
| `session.start` | B01 | Always | Continue with Telegram |
| `profile.edit` | B02 | Signed in | Phone, usual pickup point, language |
| `sales.view` | B03, B04 | Signed in | Open sales, View goods |
| `points.view` | B05 | Signed in | Choosing a pickup point |
| `basket.edit` | None, stays on the phone | Signed in, sale open | + and −, Remove |
| `order.place` | B06 | Signed in | Order |
| `order.view` | B07, B08 | Signed in | My orders, order details |
| `order.pickupCode` | B09 | Signed in, at least one part ready | Show pickup code |

### 4.5 The code

This code is type-checked and tested. FND-7 copies it into `packages/access/src`.

<details>
<summary><code>isAllowed.ts</code>: the decision</summary>

```ts
import type { Permission, Scope } from '@agri/api';

/** What the signed-in person may do. Built from GET /staff/me, or from the buyer session. */
export interface Grant {
  signedIn: boolean;
  permissions: Partial<Record<Permission, Scope>>; // empty for buyers
  pointIds: readonly string[]; // empty for buyers
}

export interface ActionRule {
  /** The action ID in SRS section 5, such as "A18". */
  id: string;
  needs: Permission | readonly Permission[] | 'signed-in' | 'public';
  /** True when a drop-off point decides the answer. */
  point?: true;
  /** Statuses in which the action makes sense. Leave out for any status. */
  when?: readonly string[];
}

export interface ActionContext { pointId?: string; status?: string }

/**
 * The one place that answers "may this person do this?".
 * Leave the context out to ask "could they ever do it?", which is what tabs need.
 */
export function isAllowed(grant: Grant, rule: ActionRule, context: ActionContext = {}): boolean {
  if (rule.when && context.status !== undefined && !rule.when.includes(context.status)) return false;
  if (rule.needs === 'public') return true;
  if (!grant.signedIn) return false;
  if (rule.needs === 'signed-in') return true;

  const permissions = typeof rule.needs === 'string' ? [rule.needs] : rule.needs;
  return permissions.some((permission) => {
    const scope = grant.permissions[permission];
    if (!scope) return false;
    if (!rule.point || scope === 'ALL') return true;
    return context.pointId === undefined ? grant.pointIds.length > 0 : grant.pointIds.includes(context.pointId);
  });
}
```
</details>

<details>
<summary><code>createAccess.tsx</code>: the hook and components</summary>

```tsx
'use client';

import { useMutation, type UseMutationOptions } from '@tanstack/react-query';
import { createContext, useContext, useMemo, type ComponentProps, type ReactNode } from 'react';
import { Button, ButtonLink } from '@agri/ui';
import { isAllowed, type ActionContext, type ActionRule, type Grant } from './isAllowed';

/** TypeScript asks for pointId and status only when the action needs them. */
type ContextFor<R> = (R extends { point: true } ? { pointId: string } : { pointId?: undefined }) &
  (R extends { when: readonly string[] } ? { status: string } : { status?: undefined });

/** Each app calls this once, with its own list of actions. */
export function createAccess<const T extends Record<string, ActionRule>>(actions: T) {
  type Action = keyof T & string;
  type Props<A extends Action> = { action: A } & ContextFor<T[A]>;

  const GrantContext = createContext<Grant | null>(null);

  function AccessProvider({ grant, children }: { grant: Grant; children: ReactNode }) {
    return <GrantContext value={grant}>{children}</GrantContext>;
  }

  function useAccess() {
    const grant = useContext(GrantContext);
    if (!grant) throw new Error('useAccess needs an AccessProvider');
    return useMemo(
      () => ({ can: (action: Action, context?: ActionContext) => isAllowed(grant, actions[action], context) }),
      [grant],
    );
  }

  /** Shows its children only when the action is allowed. */
  function Can<A extends Action>({ action, pointId, status, fallback = null, children }: Props<A> & { fallback?: ReactNode; children: ReactNode }) {
    return useAccess().can(action, { pointId, status }) ? children : fallback;
  }

  /** A button that is not drawn when the action is not allowed. */
  function ActionButton<A extends Action>({ action, pointId, status, ...props }: Props<A> & Omit<ComponentProps<typeof Button>, 'action'>) {
    return useAccess().can(action, { pointId, status }) ? <Button {...props} /> : null;
  }

  function ActionLink<A extends Action>({ action, pointId, status, ...props }: Props<A> & Omit<ComponentProps<typeof ButtonLink>, 'action'>) {
    return useAccess().can(action, { pointId, status }) ? <ButtonLink {...props} /> : null;
  }

  /** useMutation that refuses to send a request the person may not make. */
  function useActionMutation<A extends Action, Data, Variables = void>(
    action: A,
    context: ContextFor<T[A]>,
    options: Omit<UseMutationOptions<Data, Error, Variables>, 'mutationFn'> & { mutationFn: (variables: Variables) => Promise<Data> },
  ) {
    const { can } = useAccess();
    return useMutation({
      ...options,
      mutationFn: async (variables: Variables) => {
        if (!can(action, context)) throw new Error(`Not allowed: ${action}`);
        return options.mutationFn(variables);
      },
    });
  }

  return { AccessProvider, useAccess, Can, ActionButton, ActionLink, useActionMutation };
}
```
</details>

<details>
<summary><code>apps/staff/src/access/actions.ts</code></summary>

```ts
import type { ActionRule } from '@agri/access';

export const STAFF_ACTIONS = {
  'items.view': { id: 'A01', needs: 'ITEMS.VIEW' },
  'items.create': { id: 'A02', needs: 'ITEMS.CREATE' },
  'items.edit': { id: 'A03', needs: 'ITEMS.EDIT' },
  'items.uploadPhoto': { id: 'A04', needs: ['ITEMS.CREATE', 'ITEMS.EDIT'] },
  'sales.view': { id: 'A05, A06', needs: 'SALES.VIEW' },
  'sales.create': { id: 'A07', needs: 'SALES.CREATE' },
  'sales.edit': { id: 'A08', needs: 'SALES.EDIT', when: ['draft'] },
  'sales.delete': { id: 'A09', needs: 'SALES.EDIT', when: ['draft'] },
  'sales.publish': { id: 'A10', needs: 'SALES.PUBLISH', when: ['draft'] },
  'sales.setClosing': { id: 'A11', needs: 'SALES.SET_CLOSING', when: ['open'] },
  'orders.view': { id: 'A12, A13', needs: 'ORDERS.VIEW', when: ['open', 'closed', 'completed'] },
  'orders.sort': { id: 'A14', needs: 'ORDERS.VIEW', when: ['closed', 'completed'] },
  'orders.export': { id: 'A15', needs: 'ORDERS.EXPORT', when: ['open', 'closed', 'completed'] },
  'delivery.view': { id: 'A16, A17', needs: 'DELIVERY.VIEW', point: true },
  'delivery.arrive': { id: 'A18', needs: 'DELIVERY.ARRIVE', point: true, when: ['waiting_goods'] },
  'pickup.list': { id: 'A19', needs: 'DELIVERY.HANDOVER', point: true, when: ['ready_for_pickup'] },
  'pickup.scan': { id: 'A20', needs: 'DELIVERY.HANDOVER', point: true },
  'pickup.handover': { id: 'A21, A22', needs: 'DELIVERY.HANDOVER', point: true, when: ['ready_for_pickup'] },
  'pickup.finish': { id: 'A23, A24', needs: 'DELIVERY.HANDOVER', point: true, when: ['ready_for_pickup'] },
} as const satisfies Record<string, ActionRule>;
```
</details>

<details>
<summary><code>apps/buyer/src/access/actions.ts</code></summary>

```ts
import type { ActionRule } from '@agri/access';

export const BUYER_ACTIONS = {
  'session.start': { id: 'B01', needs: 'public' },
  'profile.edit': { id: 'B02', needs: 'signed-in' },
  'sales.view': { id: 'B03, B04', needs: 'signed-in' },
  'points.view': { id: 'B05', needs: 'signed-in' },
  'basket.edit': { id: 'on the phone only', needs: 'signed-in', when: ['open'] },
  'order.place': { id: 'B06', needs: 'signed-in' },
  'order.view': { id: 'B07, B08', needs: 'signed-in' },
  'order.pickupCode': { id: 'B09', needs: 'signed-in', when: ['partly_ready', 'ready_for_pickup'] },
} as const satisfies Record<string, ActionRule>;
```
</details>

Each app then has one file that its screens import from:

```ts
// apps/staff/src/access/index.ts
export const { AccessProvider, useAccess, Can, ActionButton, ActionLink, useActionMutation } = createAccess(STAFF_ACTIONS);
```

---

## 5. Wave 0: Foundation

For a lead or senior. Order: FND-1, then FND-2. After that, FND-3, FND-5 and FND-6 can run side by side. FND-4 needs FND-3. FND-7 needs FND-3 and FND-6. FND-8 and FND-9 can run side by side. FND-10 and FND-11 were added after two reviews.

### FND-1 · Move the demo into `apps/buyer` · S

- **Branch:** `fnd-1-move-demo`
- **Own:** repository root, `apps/buyer/**`
- **Needs:** nothing

**Build**

- Tag the current commit `demo-v2`, so anyone can look up the old screens.
- Add `pnpm-workspace.yaml` with `apps/*` and `packages/*`.
- Move `src`, `public`, `e2e` and the app's config files to `apps/buyer` with `git mv`.
- Keep `pnpm dev`, `build`, `lint`, `test` and `test:e2e` working from the root.
- Change nothing else in this branch.

**Done when**

- The old tests pass from the new folder, and `git log --follow` still shows each file's history.

### FND-2 · Packages, lint rules and checks · M

- **Branch:** `fnd-2-packages-and-checks`
- **Own:** `packages/*/package.json`, `tsconfig.base.json`, `eslint.config.mjs`, `.github/**`
- **Needs:** FND-1

**Build**

- Create the four packages, each with an `index.ts` that exports nothing yet.
- Add them to `transpilePackages` in each app, and an `@source` line for `packages/ui` and `packages/access` in each app's CSS. Without `@source`, Tailwind drops their styles.
- Lint rules that fail the build:
  - packages importing from apps, or one app importing from the other
  - `fetch` outside `packages/api`
  - `useMutation` outside `packages/access`
  - `Date.now()` outside `packages/shared`
  - hex colors in `apps/**/*.tsx`
- Run lint, type check, unit tests and Playwright for both apps on **every push to a branch**, not only on pull requests. The reviewer needs the result before creating the pull request.
- Add `.github/pull_request_template.md` with the lines of the hand-over message from section 1 and the definition of done from section 2.4.
- Protect `main` in the GitHub settings, if the plan allows it: changes only through a pull request, with passing checks.

**Done when**

- A test file that breaks each lint rule makes the build fail, and is then removed.

### FND-3 · `@agri/api`: types and client · M

- **Branch:** `fnd-3-api-client`
- **Own:** `packages/api/**`
- **Needs:** FND-2

**Build**

- Copy [Appendix A](#appendix-a-endpoint-types) into `src/contract.ts`. When the backend publishes its OpenAPI file, generated types replace this one.
- `ApiError` with `status`, `code`, `details` and `requestId`.
- `createClient({ getToken, getLocale, onForbidden, onSignedOut })`. It adds `Authorization` and `Accept-Language`, reads the error body, and passes the `X-Server-Time` header to the clock in `@agri/shared`.
- `staffApi(client)` and `buyerApi(client)`, with one typed function for each row of [Appendix B](#appendix-b-endpoints).
- `newKey()` for `Idempotency-Key`. Use `crypto.getRandomValues`, because `randomUUID` does not work on a phone over plain HTTP.
- A network failure becomes an `ApiError` with status `0`, so screens handle one kind of error.

**Done when**

- Every endpoint in Appendix B has a function, and a unit test checks its method and path.
- `placeOrder` and `handover` do not compile without a key.

### FND-4 · Mock API with a fixture for every endpoint · L

- **Branch:** `fnd-4-mock-api`
- **Own:** `apps/mock-api/**`
- **Needs:** FND-3

**Build**

- A small Node server on port 4000 that serves `/api/v1`. Suggested library: Hono.
- Split it so later tasks do not clash: `state.ts`, `fixtures.ts`, `clock.ts`, `auth.ts`, and one file for each area in `routes/`: `items`, `sales`, `buyer-orders`, `deliveries`, `pickup`, `exports`, `buyer`, `control`.
- **Every endpoint answers from day one**, with data from [Appendix C](#appendix-c-sample-data). Changes return a correct answer but do not need to change anything yet. That is wave 1's job.
- `auth.ts` checks each request with the same permission table as the SRS, and answers `401` and `403` correctly.
- Test people, chosen by token: `distributor`, `distributor-sen-sok`, `dropoff-sen-sok`, `dropoff-both`, `viewer`, and the buyer `dara`.
- Test controls under `/__mock`:
  - `POST /__mock/reset { scenario }` loads a scenario from Appendix C
  - `POST /__mock/next { status, code, details }` makes the next request fail that way
  - `POST /__mock/delay { ms }` slows every answer
- Keep separate data for each `mock-session` cookie, so tests that run together do not disturb each other. Without the cookie, everyone shares one set. An order placed in the buyer app then shows in the staff app.
- Send `X-Server-Time` with every answer.
- Both apps forward `/api/v1/*` and `/__mock/*` to `API_ORIGIN` with a Next.js rewrite. Leave out the `/__mock` rewrite in production.

**Done when**

- Each endpoint's fixture is checked against the types in `@agri/api`.
- `dropoff-sen-sok` gets `403 FORBIDDEN` on items, and `403 WRONG_POINT` on the Wat Phnom.
- A phone on the same network can open both apps.

### FND-5 · `@agri/shared`: format, clock, language, storage · M

- **Branch:** `fnd-5-shared-package`
- **Own:** `packages/shared/**`, `apps/buyer/src/locales/**`
- **Needs:** FND-2

**Build**

- Move `format.ts`, `clock.ts`, `storage.ts`, `safePath.ts` and `i18n.ts` from the buyer app, with their tests. `safePath` takes the list of allowed paths from each app.
- Add format functions that take the API's ISO strings.
- `now()` and `useNow()` use the phone's clock plus the difference from the last `X-Server-Time`.
- Split the language files by feature: `src/locales/km/<feature>.json` and `src/locales/en/<feature>.json`. Each file becomes one top-level key, so `t("basket.total")` keeps working.
- Shared words go in `packages/shared/locales`: days, months, kg, status names, errors, Back, Close, Try again, and the scan results from the table in STAFF-18 as `pickupResult.*`, because two screens use them.
- `setHaptics(fn)` and `haptic()`. The buyer app connects it to Telegram. The staff app leaves it empty.

**Done when**

- The old format and language tests pass in their new place.
- A test fails when a key is missing in one language, and names the file.

### FND-6 · `@agri/ui`: styles, layout and first components · L

- **Branch:** `fnd-6-ui-package`
- **Own:** `packages/ui/**`, `apps/buyer/src/components/**`, `apps/buyer/src/app/globals.css`
- **Needs:** FND-2. If FND-5 is not merged yet, import `t` from the buyer app until it is.

**Build**

- `styles/base.css`: move the tokens, touch rules, safe areas and animations out of `globals.css`. Both apps import it. Set `font-size: max(16px, 1em)` on `input`, `textarea` and `select` (G1).
- Move these without changing how they look: `Button`, `Card`, `ChoiceCard`, `Message`, `ProductPicture`, `RichText`, `Toast`, `icons`, `Sheet`, `Skeleton`, `TabBar`, `ScreenTransition`, `useSwipeBack`, `QueryState`, `Chip`.
- `TabBar` takes its tabs as a prop. `useSwipeBack` takes `ignoreEdge` as a prop instead of asking Telegram. `QueryState` takes its "not found" link as a prop.
- `ScreenLayout`: the plain part of today's `Screen`, with header, scroll area, bottom buttons, floating slot and tabs. Telegram, menu and demo parts stay in the buyer's `Screen`, which wraps it.
- `ProductPicture` takes a URL or nothing. With no photo, it shows the picture icon on the same tile. Use a plain `<img>` with a fixed size.
- **Create every wave 1 component as a stub** in its own file, with the props written in section 6.1 and a simple working body. Export them all from `index.ts` now, so nobody edits it later.
- A gallery page at `/dev/ui` in the staff app, one file for each component in `gallery/`. It is not built in production.

**Done when**

- The buyer app looks the same as before. Compare screenshots.
- Every component in section 6.1 can be imported from `@agri/ui`.

### FND-7 · `@agri/access`: the permission hook · M

- **Branch:** `fnd-7-access-hook`
- **Own:** `packages/access/**`
- **Needs:** FND-3, FND-6

**Build**

- Copy the code from [section 4.5](#45-the-code).
- Add `RequireAccess` to `createAccess`. It takes the same props as `Can` and shows a "You cannot open this page" message when the answer is no.
- Test `isAllowed` with every staff action and every test person from FND-4. Write the expected answers as a table, so the test reads like section 4.3.

**Done when**

- The table test covers all 19 staff actions and all 8 buyer actions.
- Leaving `pointId` out of `<ActionButton action="delivery.arrive">` does not compile. Keep this as a `@ts-expect-error` test.

### FND-8 · Staff app shell · L

- **Branch:** `fnd-8-staff-shell`
- **Own:** `apps/staff/**`
- **Needs:** FND-3 to FND-7

**Build**

- Create the app with the same Next.js, Tailwind and font setup as the buyer app.
- `src/access/`: the action list and `createAccess`, from section 4.5.
- `src/auth/`: one interface with `getToken`, `signIn` and `signOut`. The mock version keeps the chosen test person in session storage. Keycloak replaces it later (INT-2).
- `AppShell`: loads `/staff/me`, builds the grant, and shows the tabs the person can use: Sales, Items, Delivery, Account. The first allowed tab is the home screen.
- On `401`, go to `/sign-in` and come back afterwards. On `403`, load `/staff/me` again.
- **Create every route and stub in the table below**, each wrapped in `RequireAccess`.
- **Create empty hook files** in `src/queries/`, with the signatures from section 6.2 and a simple fetch.
- Create an empty `km` and `en` file for each feature: `account`, `arrive`, `auth`, `closing`, `deliveries`, `draftCheck`, `draftDetails`, `draftItems`, `draftMenu`, `finish`, `handover`, `itemForm`, `itemList`, `orders`, `pickup`, `progress`, `saleClosed`, `saleOpen`, `sales`, `scan`, `sorting`.
- `e2e/fixtures.ts`: sign in as a test person, load a scenario, and use a new `mock-session` for each test.

| Route | Stub | Task | `RequireAccess` |
|---|---|---|---|
| `/sign-in` | `auth/SignInScreen` | STAFF-1 | None |
| `/sales` | `sales/SalesScreen` | STAFF-2 | `sales.view` |
| `/sales/new` | `draft/ItemsStep` | STAFF-3 | `sales.create` and `items.view` |
| `/sales/new/details` | `draft/DetailsStep` | STAFF-4 | `sales.create` |
| `/sales/[number]/edit/items` | `draft/ItemsStep` | STAFF-3 | `sales.edit`, `sales.create` and `items.view` |
| `/sales/[number]/edit/details` | `draft/DetailsStep` | STAFF-4 | `sales.edit` and `sales.create` |
| `/sales/[number]/edit/check` | `draft/CheckStep` | STAFF-5 | `sales.edit` |
| All `/sales/[number]/edit/*`, in the header | `draft/DraftMenu` | STAFF-6 | `sales.delete` |
| `/sales/[number]`, sale open | `sale-open/OpenSale` | STAFF-7 | `sales.view` |
| `/sales/[number]`, sale open, sheet | `closing/ClosingTimeSheet` | STAFF-8 | `sales.setClosing` |
| `/sales/[number]`, closed or completed | `sale-closed/ClosedSale` | STAFF-9 | `sales.view` |
| `/sales/[number]/orders` | `orders/OrdersScreen` | STAFF-10 | `orders.view` |
| `/sales/[number]/sorting` | `sorting/SortingScreen` | STAFF-11 | `orders.sort` |
| `/items` | `items/ItemsScreen` | STAFF-12 | `items.view` |
| `/items/new`, `/items/[id]` | `items/ItemForm` | STAFF-13 | `items.create`, `items.edit` |
| `/deliveries` | `deliveries/DeliveriesScreen` | STAFF-14 | `delivery.view` |
| `/deliveries/[number]` | `progress/ProgressScreen` | STAFF-15 | `delivery.view` |
| `/deliveries/[number]/[pointId]`, waiting | `arrive/ArriveScreen` | STAFF-16 | `delivery.view` |
| `/deliveries/[number]/[pointId]`, ready | `pickup/PickupScreen` | STAFF-17 | `pickup.list` |
| `/deliveries/[number]/[pointId]`, finished | `progress/ProgressScreen` | STAFF-15 | `delivery.view` |
| Sheet, opened from two screens | `scan/ScanSheet` | STAFF-18 | `pickup.scan` |
| `/handover/[pointId]/[orderNumber]` | `handover/HandoverScreen` | STAFF-19 | `pickup.scan` |
| `/deliveries/[number]/[pointId]/finish` | `finish/FinishScreen` | STAFF-20 | `pickup.finish` |
| `/account` | `account/AccountScreen` | STAFF-21 | Signed in |

A route that depends on a status loads the sale or delivery first, then picks the stub. `/sales/[number]` sends a draft to `/sales/[number]/edit/items`.

**Done when**

- All routes open, for every test person, with either a stub or the "You cannot open this page" message.
- `viewer` sees the tabs but no buttons that change anything.

### FND-9 · Buyer app shell on the new endpoints · L

- **Branch:** `fnd-9-buyer-shell`
- **Own:** `apps/buyer/**`
- **Needs:** FND-3 to FND-7

**Build**

- Remove the V2 parts: `features/payment`, `orders/[number]/pay`, `SwitchSaleSheet`, `lib/api/mock.ts`, `lib/api/seed.ts` and their tests.
- Replace `lib/api` with `@agri/api`. Create hook files in `src/queries/`, with the signatures from section 6.2 and a simple fetch.
- `src/access/`: the action list and `createAccess`, from section 4.5. The grant is `{ signedIn, permissions: {}, pointIds: [] }`.
- Keep the session token in memory. Ask for a new one each time the app opens.
- Replace each screen below with a stub, so the app builds. The old code is in the tag `demo-v2`, and most of it can be reused.
- `BasketScreen` is finished here: it only places `BasketGoods` above `CheckoutForm`, or shows `EmptyBasket`.
- Split the old language files into the ones the buyer tasks own: `basketGoods`, `checkout`, `demo`, `order`, `ordersList`, `pickup`, `profile`, `sale`, `salesList`, `session`. Split the end-to-end tests the same way.

| Route | Stub | Task | `RequireAccess` |
|---|---|---|---|
| `/welcome` | `session/WelcomeScreen` | BUYER-1 | None |
| `/sales` | `sales/SalesScreen` | BUYER-2 | `sales.view` |
| `/sales/[number]` | `sale/SaleScreen` | BUYER-3 | `sales.view` |
| `/basket`, top | `basket/BasketGoods`, `basket/EmptyBasket` | BUYER-4 | `sales.view` |
| `/basket`, bottom | `checkout/CheckoutForm` | BUYER-5 | `sales.view` |
| `/orders/[number]` | `order/OrderScreen` | BUYER-6 | `order.view` |
| `/orders/[number]/pickup` | `pickup/PickupScreen` | BUYER-7 | `order.view` |
| `/orders` | `orders/OrdersScreen` | BUYER-8 | `order.view` |
| Header menu, `/profile` | `menu/AppMenu`, `profile/ProfileScreen` | BUYER-9 | `profile.edit` |
| `/demo/channel`, `/demo/bot` | `demo/*` | BUYER-10 | None |

**Done when**

- The app builds, every route opens, and nothing imports the old mock.
- A search for `pending_payment`, `holdExpiresAt` and `startPayment` finds nothing.

### FND-10 · Fixes from the first review · S

- **Branch:** `fnd-10-review-fixes`. Merged.
- A sheet closes even when a spinner inside it never stops. A change made offline fails at once and is never sent later. Ten smaller fixes.

### FND-11 · Fixes from the second review · M

- **Branch:** `fnd-11-review-fixes`
- **Own:** the files named below
- **Needs:** FND-8 to FND-10. Merge it before wave 1 starts.
- The fixes are built. Some differ a little from the table: `QueryState` remembers the last error, and the pages of the demo are named `page.demo.tsx`.

**Build**

| # | Where | Problem | Fix |
|---|---|---|---|
| 1 | `packages/ui/src/ScreenHeader.tsx` | Khmer titles lose the vowels below the line, such as ូ in ការដឹកជញ្ជូន | Add `pb-1.5 -mb-1.5` to the `<h1>` |
| 2 | `apps/staff/e2e/shell.spec.ts` | It depends on the look of the stubs, so STAFF-1 and STAFF-21 would both have to edit it | Put `signInOnPage(page, person)` and `signOut(page)` in `e2e/fixtures.ts`. They work with the stub and with the final screen |
| 3 | Both apps, test pages for DATA tasks | The place in the README crashes in the staff app, and gives 404 in the buyer app | Add the staff app's `pageExtensions` line to the buyer app. Name `src/app/(staff)/dev/data/` and `src/app/(buyer)/dev/data/` in the READMEs |
| 4 | `apps/staff/src/api/index.tsx` | A slow answer for the last person still acts after someone else signs in. A file with orders was downloaded in the wrong person's session | Ignore answers that belong to an earlier visit. Add a case to `connect.test.ts` |
| 5 | `packages/ui/src/QueryState.tsx` | Error and "not found" screens turn back into "Loading" each time the data refreshes | Show the skeleton only before the first error |
| 6 | `.env` in both apps | A normal production build shows the test people and the demo pages, and uses `localhost:4000` when `API_ORIGIN` is missing | Move both settings to `.env.development`, set them in each `playwright.config.ts`, and make a production build without `API_ORIGIN` fail |
| 7 | `apps/staff/src/shell/SaleRoute.tsx`, `sales/new/page.tsx` | "Loading" never ends when a role has one of two needed permissions | Ask for both permissions, as `ItemRoute` does |
| 8 | `apps/staff/src/shell/AppShell.tsx` | Signing in again while offline shows "Loading" without "Try again" | `if (me.isPending && !me.isPaused)`, and load the tab pages on `/sign-in` |
| 9 | `apps/staff/src/features/sale-closed/ClosedSale.tsx` | The link "Delivery progress" is not bound to a permission | Use `useAccess().can("delivery.view")` |
| 10 | Staff `AppShell.tsx`, buyer `RequireBuyer.tsx` | Signing in drops the part of the address after `?` | Add `window.location.search` to `next` |
| 11 | BUYER-10, buyer `e2e/routes.spec.ts` | With demo off, the `/demo` pages are still in the build. The route test also depends on the empty bot page | Add `src/app/demo/**` to the files BUYER-10 owns. Check only the title for that row |
| 12 | Buyer `SessionErrorScreen` | Outside Telegram with demo off, the buyer reads "Check your connection" | Treat an empty `initData` like `INVALID_TELEGRAM_DATA` |

**Done when**

- Each fix has a test that fails without it.
- All tests of both apps pass, and a production build without extra settings shows no test people and no demo pages.

---

## 6. Wave 1: Building blocks

All tasks here run side by side. Each needs only wave 0.

### 6.1 Shared components

Every component goes in `@agri/ui`, is used by both apps, and has a gallery page that shows all of its states. For each task, **Own** is `packages/ui/src/<Component>.tsx` and `packages/ui/gallery/<Component>.tsx`. Extra files are listed.

Applies to every component:
- It has no API calls, no permissions, and no text of its own except labels for screen readers.
- It is a real `<button>`, `<input>` or `<a>`, so keyboards and screen readers work.
- The gallery page is checked at 360 px, in Khmer, and with very long text.

#### UI-1 · Button states · S

- **Branch:** `ui-1-button`
- **Own:** `Button`
- **Needs:** FND-6

```ts
Button: { variant?: "primary" | "secondary"; loading?: boolean; icon?: ReactNode } & button props
```

**Build**

- `loading` shows a spinner beside the text, disables the button and sets `aria-busy`. The width does not jump.
- `icon` sits before the text. At least 48 px high. Text may wrap to two lines.

**Done when**

- Ten quick taps on a button that starts loading call `onClick` once.

#### UI-2 · Form fields · M

- **Branch:** `ui-2-form-fields`
- **Own:** `TextField`, `NumberField`, `SelectField`, `FieldError`
- **Needs:** FND-6

```ts
TextField:   { label; value; onChange(text: string); error?; help?; placeholder?; type?: "text" | "tel" }
NumberField: { label; value: number | null; onChange(n: number | null); error?; suffix?; max?; compact? }
SelectField: { label; value; onChange(value: string); options: { value; label }[]; error? }
```

**Build**

- `TextField` for text is a one-row `<textarea>` that ignores Enter, so Khmer vowels are not cut (G13). For `tel` it is an `<input>`.
- `NumberField` uses `inputMode="numeric"`, removes everything except digits, turns Khmer digits ០–៩ into 0–9, and selects its text on focus. While not focused, it shows `3,000`. An empty field is `null`, not `0`.
- `compact` is the small centred box used in lists, with the label for screen readers only.
- `SelectField` uses the phone's own picker, a native `<select>`.
- Errors show below the field with an icon, linked with `aria-describedby`.

**Done when**

- Tapping any field on an iPhone does not zoom.
- Pasting `3 000៛` into `NumberField` gives `3000`.
- ត្រកួន shows its lower vowel fully in Chrome on Android.

#### UI-3 · Item rows · S

- **Branch:** `ui-3-item-rows`
- **Own:** `ItemRow`, `CheckRow`
- **Needs:** FND-6

```ts
ItemRow:  { photoUrl; name; detail?: string; detail2?: string; end?: ReactNode; size?: "small" | "large" }
CheckRow: ItemRow props & { checked; onChange(checked: boolean) }
```

**Build**

- `ItemRow` is the product row used across both apps: photo, name, details, and a slot at the end.
- `CheckRow` puts a 24 px checkbox **in front**. Tapping the photo or name also ticks it. The `end` slot is outside the label, so tapping a number box does not tick the row.
- A ticked row is **not highlighted**. Only the checkbox changes.

**Done when**

- Tapping the `end` slot never changes the checkbox.

#### UI-4 · Search field · S

- **Branch:** `ui-4-search-field`
- **Own:** `SearchField`
- **Needs:** FND-6

```ts
SearchField: { label; value; onChange(text: string) }
matches(name: string, search: string): boolean
```

**Build**

- Search icon in front, and a clear button once there is text. `enterKeyHint="search"`, and Enter closes the keyboard.
- `matches` ignores capitals and extra spaces, and works with Khmer. Use `normalize("NFC")` on both sides.

**Done when**

- Typing in Khmer updates the list with no delay in a list of 100 rows.

#### UI-5 · Segmented tabs · S

- **Branch:** `ui-5-segmented-tabs`
- **Own:** `SegmentedTabs`
- **Needs:** FND-6

```ts
SegmentedTabs: { label; value; onChange(value: string); tabs: { value; label }[] }
```

**Build**

- Two or three equal parts, 44 px high, with the chosen one white.
- Use `role="tablist"`, with arrow keys moving between tabs.
- The screen keeps the choice in the address, such as `?tab=buyer`, so going back returns to the same tab. Export `useTabParam(name, values)` for this.

**Done when**

- Leaving a screen and coming back shows the same tab.

#### UI-6 · Sheet gestures and confirm sheet · M

- **Branch:** `ui-6-sheet-gestures`
- **Own:** `Sheet`, `ConfirmSheet`
- **Needs:** FND-6

```ts
Sheet:        today's props
ConfirmSheet: { open; title; onClose; confirm: ReactNode; cancelLabel: string; children }
```

**Build**

- Add swipe down to close to today's `Sheet`. The sheet follows the finger, and closes past 30% of its height or on a quick flick. Otherwise it slides back.
- The swipe only starts from the grip at the top, or when the content is scrolled to the top. Scrolling inside a long sheet must not close it.
- `ConfirmSheet` puts the buttons at the bottom. `confirm` is an `ActionButton` from the screen. It cannot be closed while that button is loading.
- The phone's back button or back gesture closes the sheet, not the screen.

**Done when**

- A long sheet scrolls up and down without closing by accident, on iPhone and Android.
- Focus goes into the sheet when it opens, and back to the button when it closes.

#### UI-7 · Status chip and progress bar · S

- **Branch:** `ui-7-status-chip`
- **Own:** `StatusChip`, `ProgressBar`
- **Needs:** FND-6

```ts
StatusChip:  { kind: "sale" | "delivery" | "order"; status: string }
ProgressBar: { value; max; label }
```

**Build**

- One table maps every status in Appendix A to a color and a shared text key. Nobody writes a status color anywhere else.
- For `delivery`, `waiting_goods` reads "Waiting for goods". For `sale`, `closed` reads "Closed".
- `ProgressBar` handles `max: 0` without an error, and has `role="progressbar"` with its label.

**Done when**

- TypeScript reports an error when a new status has no color.

#### UI-8 · Option buttons · S

- **Branch:** `ui-8-option-buttons`
- **Own:** `OptionButtons`
- **Needs:** FND-6

```ts
OptionButtons: { label; value: string | null; onChange(value: string); options: { value; label }[]; columns: 2 | 3 }
```

**Build**

- Large buttons where one can be chosen. Used for Cash or KHQR, and for closing times.
- They are radio buttons underneath, so arrow keys work. Nothing is chosen while `value` is `null`.
- The chosen one has a green border and light green background, at least 52 px high.

**Done when**

- A screen reader says the group name, the option, and whether it is chosen.

#### UI-9 · Notice and offline bar · S

- **Branch:** `ui-9-notice`
- **Own:** `Notice`, `OfflineBar`
- **Needs:** FND-6

```ts
Notice:     { tone: "info" | "warning"; title?: string; children }
OfflineBar: { }  // takes no props
```

**Build**

- `Notice` is the soft box with an icon. `warning` uses `role="alert"`.
- `OfflineBar` shows under the header while the phone is offline, and goes away by itself. It does not cover any button.

**Done when**

- Turning on flight mode shows the bar within a second. Turning it off refreshes the open queries.

#### UI-10 · Pull to refresh · M

- **Branch:** `ui-10-pull-to-refresh`
- **Own:** `PullToRefresh`
- **Needs:** FND-6

```ts
PullToRefresh: { onRefresh(): Promise<unknown>; children }
```

**Build**

- Works only when the scroll area is at the very top and one finger pulls down. Past 64 px it refreshes on release.
- Feels heavier the further it is pulled. The spinner stays until `onRefresh` ends, and for at least half a second.
- Does nothing when the finger moves sideways, so swipe back still works.
- The page also has a normal way to refresh for people who cannot swipe: the "Try again" button and automatic refresh.

**Done when**

- Scrolling a long list up quickly does not start a refresh by accident.

#### UI-11 · Photo picker · M

- **Branch:** `ui-11-photo-picker`
- **Own:** `PhotoPicker`
- **Needs:** FND-6

```ts
PhotoPicker: { photoUrl: string | null; onPick(file: Blob): Promise<void>; onBusy?(busy: boolean): void; disabled? }
```

**Build**

- Opens the phone's own choice of camera or photo library, with `<input type="file" accept="image/*">`.
- Before `onPick`, make the photo at most 1,200 px on its longest side and save it as JPEG. This also fixes photos that appear sideways.
- Empty is a wide dashed box with "Add a photo". With a photo it is a large picture with "Change photo", as in [Add an item][ItemAdd] and [Edit an item][ItemEdit].
- States: empty, uploading, done, failed with "Try again". The old photo stays until the new one is uploaded.

**Done when**

- A 12 MB phone photo becomes less than 1 MB and appears the right way up.

#### UI-12 · Keyboard and bottom buttons · M

- **Branch:** `ui-12-keyboard-layout`
- **Own:** `ScreenLayout`, `useKeyboard.ts`
- **Needs:** FND-6

```ts
useKeyboard(): { open: boolean; height: number }
```

**Build**

- Use `window.visualViewport` to find the keyboard's height. The bottom buttons move above it, and the tabs hide while it is open.
- When a field gets focus, scroll it into view above the bottom buttons.
- Keep the scroll position when the keyboard closes.
- Works in Safari, Chrome on Android, and inside Telegram on both.

**Done when**

- On a 390 × 844 screen with the keyboard open, the last field of a long form and the main button are both visible.

#### UI-13 · Code scanner · M

- **Branch:** `ui-13-qr-scanner`
- **Own:** `QrScanner`
- **Needs:** FND-6

```ts
QrScanner: { active: boolean; onCode(text: string): void; onProblem(problem: "denied" | "no-camera" | "insecure"): void }
```

**Build**

- Live camera picture from the back camera, with a frame in the middle.
- Use the library `qr`, which FND-10 installed. It read more damaged codes than `qr-scanner` in a test. `QrScanner.tsx` shows the import. Load it only when the camera starts. Do not depend only on the browser's own barcode reader, because some phones do not have one.
- Report each code once, then pause until `active` changes to false and back to true.
- Turn the camera off when the sheet closes, or the app goes to the background.

**Done when**

- The camera light goes off as soon as the scanner closes.
- Each problem is reported, not only written to the console.
- The gallery page can scan a code shown on another phone.

### 6.2 Data hooks

These hooks are the only way screens reach the API.

Applies to every hook:
- Queries take `enabled: can(...)`. Changes use `useActionMutation`.
- After a change, refresh every query it affects. Each task lists them.
- Lists refresh every 15 seconds in the staff app and every 10 seconds in the buyer app, only while visible.
- Do not retry an `ApiError` with a status from 400 to 499.
- Test each hook file with a small Playwright test on `/dev/data/<name>`, or with Vitest if there is logic.

#### DATA-1 · Staff: items · S

- **Branch:** `data-1-items`
- **Own:** `apps/staff/src/queries/items.ts`
- **Needs:** FND-8
- **Actions:** `items.view`, `items.create`, `items.edit`, `items.uploadPhoto`

```ts
useItems(options?: { includeHidden?: boolean })   // GET /staff/items
useItem(id: string)                               // from the list, no extra request
useCreateItem()                                   // POST
useSaveItem(id: string)                           // PATCH
useUploadPhoto()                                  // (file: Blob) => Promise<{ photoKey: string }>
```

**Build**

- `useUploadPhoto` asks for an upload link, sends the file there, and returns the `photoKey`.
- Refresh `items` after saving.

**Done when**

- A failed upload does not leave a half-saved item.

#### DATA-2 · Staff: sales · M

- **Branch:** `data-2-sales`
- **Own:** `apps/staff/src/queries/sales.ts`
- **Needs:** FND-8
- **Actions:** `sales.view`, `sales.create`, `sales.edit`, `sales.delete`, `sales.publish`, `sales.setClosing`

```ts
useSales(tab: "in_progress" | "completed") // GET /staff/sales?tab=, loads more at the end of the list
useSale(number: string)                   // GET /staff/sales/:number
useProvinces()                            // GET /staff/provinces
useCreateDraft()                          // POST
useSaveDraft(sale: SaleDetail)            // PATCH, after looking at the version
useDeleteDraft(sale: SaleDetail)          // DELETE
usePublishSale(sale: SaleDetail)          // POST .../publish, sends version
useSetClosingTime(sale: SaleDetail)       // PATCH .../closing-time
```

**Build**

- After any change, put the returned sale in the cache and refresh `sales`.
- On `409 CHANGED`, load the sale again and pass the error on, so the screen can explain it.

**Done when**

- Saving a draft with an old `version` gives the screen an `ApiError` with the code `CHANGED`.

#### DATA-3 · Staff: orders and exports · S

- **Branch:** `data-3-orders-exports`
- **Own:** `apps/staff/src/queries/orders.ts`
- **Needs:** FND-8
- **Actions:** `orders.view`, `orders.sort`, `orders.export`

```ts
useOrderTotals(sale: SaleSummary)                       // GET .../order-totals
useSaleOrders(sale: SaleSummary)                        // GET .../orders, loads more at the end
useSortingList(sale: SaleSummary)                       // GET .../sorting-list
useExport(sale: SaleSummary)                            // POST .../exports, then opens the file
```

**Build**

- `useExport` opens the download link after the server answers. Phones block windows that open late, so set `window.location.href` and do not use `window.open`.

**Done when**

- The download works in Safari on an iPhone.

#### DATA-4 · Staff: deliveries · S

- **Branch:** `data-4-deliveries`
- **Own:** `apps/staff/src/queries/deliveries.ts`
- **Needs:** FND-8
- **Actions:** `delivery.view`, `delivery.arrive`

```ts
useDeliveries()                                     // GET /staff/deliveries
useDelivery(saleNumber: string, pointId: string)    // GET /staff/deliveries/:saleNumber/:pointId
useArrive(delivery: DeliveryDetail)                 // POST .../arrive
```

**Build**

- Refresh `deliveries`, `delivery`, `sales` and the pickup list after arriving.
- After a network failure, load the delivery again before letting staff try again. It may already have worked.

**Done when**

- Calling `useArrive` on a delivery that is already ready does not show an error.

#### DATA-5 · Staff: pickup and payment · M

- **Branch:** `data-5-pickup-payment`
- **Own:** `apps/staff/src/queries/pickup.ts`
- **Needs:** FND-8
- **Actions:** `pickup.list`, `pickup.scan`, `pickup.handover`, `pickup.finish`

```ts
usePickupList(delivery: DeliverySummary)                    // GET .../orders
useScan(pointId: string)                                    // POST /staff/points/:pointId/scan
useHandover(pointId: string, orderNumber: string)           // GET .../handover
useTakePayment(pointId: string, handover: Handover)         // POST .../handover
usePickupSummary(delivery: DeliverySummary)                 // GET .../summary
useFinishPickup(delivery: DeliverySummary)                  // POST .../finish
```

**Build**

- `useTakePayment` makes one `Idempotency-Key` for each handover and keeps it until the server confirms. Trying again after a network failure uses the **same** key.
- On `409 AMOUNT_CHANGED`, load the handover again and make a new key.

**Done when**

- A test cuts the connection after sending, tries again, and the mock records one payment.

#### DATA-6 · Buyer: session, profile and points · M

- **Branch:** `data-6-buyer-session`
- **Own:** `apps/buyer/src/queries/session.ts`
- **Needs:** FND-9
- **Actions:** `session.start`, `profile.edit`, `points.view`

```ts
useSession()                    // { status: "loading" | "signed-out" | "signed-in"; buyer }
useStartSession()               // POST /buyer/session with Telegram's initData
useBuyer()                      // GET /buyer/me
useSaveBuyer()                  // PATCH /buyer/me
useDropoffPoints()              // GET /buyer/dropoff-points
```

**Build**

- Send `initData` exactly as Telegram gives it. Outside Telegram, the mock accepts the text `mock:dara`.
- On `401`, start one new session and repeat the request once. Requests that fail together share that one new session.
- Save the phone number and pickup point when the buyer leaves the field, not on every key press.

**Done when**

- Five requests that fail with `401` at the same time create one new session.

#### DATA-7 · Buyer: sales · S

- **Branch:** `data-7-buyer-sales`
- **Own:** `apps/buyer/src/queries/sales.ts`
- **Needs:** FND-9
- **Actions:** `sales.view`

```ts
useOpenSales()                       // GET /buyer/sales
useSale(number: string)              // GET /buyer/sales/:number
useSalesByNumber(numbers: string[])  // several sales at once, for the basket
```

**Build**

- Keep today's behaviour: show the sale from the list straight away while the newest version loads.
- `useSalesByNumber` returns one result: loading until all have loaded, and an error if any fails.

**Done when**

- Opening a sale from the list shows no empty screen first.

#### DATA-8 · Buyer: orders · S

- **Branch:** `data-8-buyer-orders`
- **Own:** `apps/buyer/src/queries/orders.ts`
- **Needs:** FND-9
- **Actions:** `order.place`, `order.view`, `order.pickupCode`

```ts
useOrders()                      // GET /buyer/orders
useOrder(number: string)         // GET /buyer/orders/:number
usePlaceOrder()                  // POST /buyer/orders
usePickupCode(order: BuyerOrder) // GET /buyer/orders/:number/pickup-code
```

**Build**

- `usePlaceOrder` keeps one `Idempotency-Key` until the order succeeds or the basket changes.
- After ordering, put the order in the cache and refresh `orders` and `sales`.
- Get the pickup code early and keep it, so it still shows if the phone loses signal at the counter.

**Done when**

- The pickup code still shows in flight mode after it was opened once.

#### DATA-9 · Buyer: basket for many sales · M

- **Branch:** `data-9-basket-store`
- **Own:** `apps/buyer/src/features/basket/store.ts`, `store.test.ts`
- **Needs:** FND-9
- **Actions:** none, this stays on the phone

```ts
type Basket = Record<string /* sale number */, Record<string /* sale item id */, Kg>>;

setKg(saleNumber, saleItemId, kg)       // 0 removes the item, and the sale when it is empty
removeSale(saleNumber)
applyChanges(changes: BasketChange[])   // from BASKET_CHANGED
clear()
basketGroups(basket, sales)             // lines, kg and amount for each sale, plus totals
toOrderInput(basket, dropoffPointId, phone): PlaceOrderInput
```

**Build**

- Save the basket on the phone under a new name, `agri-basket-v3`, so old baskets are ignored.
- Remember the last `BasketChange[]`, so the basket can explain what changed.
- Everything here is plain functions with no React, so it is easy to test.

**Done when**

- Tests cover: two sales, removing the last item of a sale, a closed sale, an item with less left, an item with none left, and all of them together.
- The sample basket gives 8 kg and 22,300 ៛.

### 6.3 Mock behaviour

Wave 0's mock answers with fixed data. These tasks make it behave like the real backend. Screens do **not** wait for them, because the fixed data is enough to build a screen.

Applies to all: **Own** is one file in `apps/mock-api/src/routes/` and its test. Follow the SRS section named in the task. Change data only through `state.ts`, and check status changes with its `move()` function.

#### MOCK-1 · Items · S

- **Branch:** `mock-1-items`
- **Own:** `routes/items.ts`
- **Needs:** FND-4

**Build:** create, edit, hide, and photo upload that stores the file in memory. New items get the next code, such as `VEG-007`.

**Done when:** a new item shows in the list, and a hidden one does not show with `hidden=false`.

#### MOCK-2 · Sales · M

- **Branch:** `mock-2-sales`
- **Own:** `routes/sales.ts`
- **Needs:** FND-4

**Build:** drafts with missing fields allowed, `version` checks, publish rules, closing time, and closing by the mock clock (SRS 7.1, 8.1, 8.3). Publishing needs a name, province, selling day, closing time in the future, and at least one item.

**Done when:** publishing an incomplete draft gives `400 INVALID_INPUT` with the missing fields in `details.fields`. A sale closes by itself and creates its deliveries.

#### MOCK-3 · Placing orders · M

- **Branch:** `mock-3-place-order`
- **Own:** `routes/buyer-orders.ts`
- **Needs:** FND-4

**Build:** SRS 8.2. Check every sale and item, then order all or nothing. The same key returns the same order.

**Done when:** two buyers ordering the last kg give one order and one `BASKET_CHANGED`. A basket with one closed sale and one sold-out item reports both.

#### MOCK-4 · Deliveries · M

- **Branch:** `mock-4-deliveries`
- **Own:** `routes/deliveries.ts`
- **Needs:** FND-4

**Build:** arrive and finish (SRS 7.2, 8.4, 8.6). Arriving records all four steps, makes the order parts ready and adds bot messages. Finishing marks the rest as not collected, and completes the sale when every point is finished.

**Done when:** arriving twice adds each message once.

#### MOCK-5 · Scan and payment · M

- **Branch:** `mock-5-scan-payment`
- **Own:** `routes/pickup.ts`
- **Needs:** FND-4

**Build:** pickup list, scan, handover and summary (SRS 8.5), with every scan result from the table there. The same key records one payment.

**Done when:** order 0147 can be paid in two steps when its sales arrive at different times.

#### MOCK-6 · Exports and Telegram pages · S

- **Branch:** `mock-6-exports-telegram`
- **Own:** `routes/exports.ts`, `routes/control.ts`
- **Needs:** FND-4

**Build:** exports return a small real Excel or PDF file. `GET /__mock/channel` and `GET /__mock/bot` return posts and messages for the demo pages. Controls for the demo panel: close a sale, sell out an item, make goods arrive, take payment.

**Done when:** the downloaded files open on a phone.

---

## 7. Wave 2: Staff screens

All tasks here run side by side. Each needs only waves 0 and 1.

Applies to every staff task:
- Paths under **Own** start in `apps/staff/`. `features/` is in `src/`, and a language file means both `src/locales/km/` and `src/locales/en/`.
- Test with the people named in the task.
- Use `ScreenLayout` for every page, and wrap lists in `PullToRefresh`.

#### STAFF-1 · Sign in · S

- **Branch:** `staff-1-sign-in`
- **Screen:** not drawn in V3. Layout below
- **Own:** `features/auth/`, `auth.json`, `e2e/auth.spec.ts`
- **Needs:** UI-1, UI-9
- **Actions:** none

**Build**

- App name, username, password, and one button: "Sign in". Text at the bottom: "Problem signing in? Contact IT staff."
- With the mock, the test people from FND-4 are below the form.
- Show a clear message for `ACCOUNT_NOT_SET_UP`: "Your account is not ready yet. Contact IT staff."

**Done when**

- Opening `/items` while signed out goes to sign in, then back to `/items`.

#### STAFF-2 · Sales list · M

- **Branch:** `staff-2-sales-list`
- **Screens:** [Sales in progress][SHome], [Completed][Done]
- **Own:** `features/sales/`, `sales.json`, `e2e/sales.spec.ts`
- **Needs:** UI-5, UI-7, UI-10, DATA-2, DATA-3
- **Actions:** `sales.view`, `sales.create`, `orders.export`

**Build**

- "Create a sale" at the top, then two tabs: In progress and Completed.
- Card for a sale in progress: name, status, number, dates and one key fact.

| Shown status | Key fact |
|---|---|
| Draft | "40 kg, not opened yet" |
| Open | "130 of 300 kg ordered, closes 15:00", with a progress bar |
| Closed to arrived | "212 kg, 52 buyers" |
| Ready for pickup | "31 of 41 orders collected", with a progress bar |

- Completed card: kg, orders, total, how many were not collected, and Excel and PDF.
- The whole card is one link. Excel and PDF are separate buttons outside the link.
- Load more when the end of the list comes into view.
- Empty: "No sales yet", with "Create a sale".

**Done when**

- As `viewer`, there is no "Create a sale" button and no Excel or PDF.
- Tapping Excel does not open the sale.

#### STAFF-3 · Create a sale, step 1: items · L

- **Branch:** `staff-3-create-items`
- **Screen:** [Choose items][Create1]
- **Own:** `features/draft/ItemsStep*`, `draftItems.json`, `e2e/draft-items.spec.ts`
- **Needs:** UI-2, UI-3, UI-4, DATA-1, DATA-2
- **Actions:** `items.view`, `items.create`, `sales.create`, `sales.edit`

**Build**

- A list with search. Each row is a `CheckRow` with a compact `NumberField` at the end.
- Quantity starts at the item's usual kg. The checkbox decides if it is included.
- A ticked row also has a price for this sale. It starts at the price of the item. The app sends it only when it is another one.
- Typing a number above 0 ticks the row. Typing 0 or clearing it unticks the row.
- Searching hides rows but keeps their ticks and numbers.
- The button counts live: "Continue, 5 items, 300 kg". With nothing ticked it reads "Choose at least 1 item" and is disabled.
- Continue on a new sale keeps the items with `changeNewSale({ items })` and opens `/sales/new/details`. On a draft it saves them and opens its step 2.
- Coming back to `/sales/new` shows the items that were chosen.
- "+" opens the new item form. Coming back keeps everything typed so far.
- Hidden items do not show, unless they are already in this draft.

**Done when**

- With the sample items, the button reads 5 items and 300 kg.
- Moving through ten number boxes with the keyboard open never hides the box being typed in.

#### STAFF-4 · Create a sale, step 2: details · M

- **Branch:** `staff-4-create-details`
- **Screen:** [Sale details][Create2]
- **Own:** `features/draft/DetailsStep*`, `draftDetails.json`, `e2e/draft-details.spec.ts`
- **Needs:** UI-1, UI-2, DATA-2
- **Actions:** `sales.create`, `sales.edit`

**Build**

- Fields: name buyers will see, province, selling day (today and the next 6 days), closing time.
- Pickup day is text, not a field. It is always the day after the selling day and changes with it.
- Closing time starts at 15:00, with choices from 10:00 to 18:00 on the hour.
- "Continue" and "Save as draft" both need every field, and show errors below the ones that are missing. "Continue" opens step 3, and "Save as draft" returns to the list.
- On a new sale both use `useCreateDraft()`, with the items from `useNewSale`. Then leave with `router.replace`.
- Going back to step 1 keeps what was typed. On a new sale, use `changeNewSale` for this.

**Done when**

- Choosing 29 December as the selling day shows 30 December as the pickup day.
- "Save as draft" with an empty name shows an error at the name, and saves nothing.
- Pressing it twice makes one draft.

#### STAFF-5 · Create a sale, step 3: check and open · M

- **Branch:** `staff-5-create-check`
- **Screen:** [Check and open][Check]
- **Own:** `features/draft/CheckStep*`, `draftCheck.json`, `e2e/draft-check.spec.ts`
- **Needs:** UI-1, UI-3, UI-6, UI-9, DATA-2
- **Actions:** `sales.publish`, `sales.edit`

**Build**

- Preview of the Telegram post, then a summary: items, kg, selling day, pickup day, closing time.
- Warning: the sale cannot be deleted after it opens. The sheet that asks says it too.
- "Open and post to Telegram" opens a `ConfirmSheet` first, because buyers see the sale at once.
- If the selling day is not today, replace the button with a notice: "You can open this sale on 29 December."
- Errors:

| Code | What to do |
|---|---|
| `INVALID_INPUT` | Say what is missing, with a link to that step |
| `CHANGED` | "Someone changed this sale. Check it again." Load the new version |
| `INVALID_STATUS` | It is already open. Go to the sale |

**Done when**

- Someone without `SALES.PUBLISH` sees the check screen but no open button.
- Tapping quickly opens the sale once.

#### STAFF-6 · Delete a draft · S

- **Branch:** `staff-6-delete-draft`
- **Screen:** not drawn. Layout below
- **Own:** `features/draft/DraftMenu*`, `draftMenu.json`, `e2e/draft-delete.spec.ts`
- **Needs:** UI-1, UI-6, DATA-2
- **Actions:** `sales.delete`

**Build**

- A "⋯" button at the top right of the three create steps. It opens a sheet with one choice: "Delete this draft".
- A `ConfirmSheet` then asks: "Delete this draft? It cannot be brought back."
- After deleting, go to the sales list and show "Draft deleted".
- On `/sales/new` and `/sales/new/details` nothing is saved yet, so the button does not show.

**Done when**

- The button is missing for `viewer`, and for a sale that is not a draft.

#### STAFF-7 · Open sale · M

- **Branch:** `staff-7-open-sale`
- **Screen:** [Open sale][Open]
- **Own:** `features/sale-open/`, `saleOpen.json`, `e2e/sale-open.spec.ts`
- **Needs:** UI-1, UI-7, UI-9, DATA-2
- **Actions:** `sales.view`, `orders.view`, `sales.setClosing`

**Build**

- Status, kg ordered against offered with a bar, closing time, number of buyers, total value with "paid on pickup", and buyers at each point.
- "See orders" and "Change time". The second one opens `ClosingTimeSheet`, which STAFF-8 builds. Its stub already opens and closes.
- `channelPost: "failed"` shows a warning: "The Telegram post did not go out. The system is trying again."
- When the closing time passes while the screen is open, load the sale again. The route then shows the closed screen by itself.

**Done when**

- With the sample data: 130 of 300 kg, 34 buyers, 399,000 ៛, 19 and 15 buyers.

#### STAFF-8 · Change the closing time · S

- **Branch:** `staff-8-closing-time`
- **Screen:** [Change closing time][CloseTime]
- **Own:** `features/closing/`, `closing.json`, `e2e/closing.spec.ts`
- **Needs:** UI-6, UI-8, DATA-2
- **Actions:** `sales.setClosing`

**Build**

- A sheet with six times, two rows of three. Times that have passed are not shown.
- The current time is chosen at first. The button reads "Save, closes 16:00" and is disabled until the time changes.
- Say that the Telegram post and buyer pages change too.
- On `INVALID_STATUS`, say the sale has just closed, and close the sheet.

**Done when**

- At 13:30, the sheet does not offer 12:00 or 13:00.

#### STAFF-9 · Closed and completed sale · M

- **Branch:** `staff-9-closed-sale`
- **Screen:** [Closed sale][Closed]. A completed sale uses the same screen, without the first card
- **Own:** `features/sale-closed/`, `saleClosed.json`, `e2e/sale-closed.spec.ts`
- **Needs:** UI-1, UI-3, UI-7, DATA-2, DATA-3
- **Actions:** `sales.view`, `orders.view`, `orders.sort`, `orders.export`

**Build**

- Card "Send the total to the province": kg for each item, the total, Excel and PDF. The files are of type `PROVINCE_TOTAL`.
- Card with the total value, "paid on pickup", and a link to "Sort by buyer".
- Card with each drop-off point: status, orders and packs. Tapping it opens `/deliveries/[number]`.
- Completed: replace the first card with kg, orders, orders not collected, and total.

**Done when**

- With the sample data: 212 kg, 652,500 ៛, 29 orders and 121 packs, 23 orders and 91 packs.

#### STAFF-10 · Orders by item and by buyer · M

- **Branch:** `staff-10-orders`
- **Screens:** [By item][OrdersItem], [By buyer][OrdersBuyer]
- **Own:** `features/orders/`, `orders.json`, `e2e/orders.spec.ts`
- **Needs:** UI-3, UI-5, UI-7, UI-10, DATA-2, DATA-3
- **Actions:** `orders.view`, `orders.export`

**Build**

- Two tabs, kept in the address.
- By item: photo, name, "38 of 60 kg", and a bar.
- By buyer: number and name, drop-off point and time ordered, kg. Load more at the end of the list.
- Excel and PDF at the bottom. The files are of type `ORDERS`. While the sale is open, say that the numbers are not final.
- Empty: "No orders yet".

**Done when**

- New orders appear without losing the scroll position.

#### STAFF-11 · Sort by buyer · S

- **Branch:** `staff-11-sorting-list`
- **Screen:** [Sort by buyer][SortList]
- **Own:** `features/sorting/`, `sorting.json`, `e2e/sorting.spec.ts`
- **Needs:** UI-1, UI-5, DATA-2, DATA-3
- **Actions:** `orders.sort`, `orders.export`

**Build**

- One tab for each drop-off point, with its number of orders.
- Each row: number and name, packs of each item, total packs.
- Excel and PDF for the chosen point. The files are of type `SORTING_LIST`.
- Keep the screen readable at arm's length: 16 px text, and item lines that wrap instead of being cut.

**Done when**

- The Excel file is for the tab that is open.

#### STAFF-12 · Item list · S

- **Branch:** `staff-12-item-list`
- **Screen:** [Items][Items]
- **Own:** `features/items/ItemsScreen*`, `itemList.json`, `e2e/items-list.spec.ts`
- **Needs:** UI-3, UI-4, UI-10, DATA-1
- **Actions:** `items.view`, `items.create`, `items.edit`

**Build**

- Search and "+" at the top. Rows with photo, name, price, usual kg and an arrow.
- Hidden items come last, with a "Hidden" chip.
- Without `items.edit`, rows are plain text with no arrow and no link.
- Two empty states: "No items yet" with "Add an item", and "No items match your search".

**Done when**

- Going into an item and back keeps the search text and scroll position.

#### STAFF-13 · Add and edit an item · M

- **Branch:** `staff-13-item-form`
- **Screens:** [Add item][ItemAdd], [Edit item][ItemEdit]
- **Own:** `features/items/ItemForm*`, `itemForm.json`, `e2e/item-form.spec.ts`
- **Needs:** UI-1, UI-2, UI-6, UI-9, UI-11, DATA-1
- **Actions:** `items.create`, `items.edit`, `items.uploadPhoto`

**Build**

- Photo, name, price per kg, usual kg, item code. The code is shown but cannot be changed. On a new item it reads "Created automatically".
- Editing also has "Show in list", and a note that a new price does not change open sales.
- The photo is optional. Name, price and usual kg are required, and numbers must be above 0.
- "Save and add another" clears the form and moves to the name field.
- Leaving with unsaved changes asks first, with a `ConfirmSheet`.
- If the address has `?return=`, go back there after saving, so STAFF-3 can use this form. Check it with `safePath`.

**Done when**

- Saving with an empty form shows every error and moves to the first one.
- Saving while the photo is still uploading waits for it.

#### STAFF-14 · Delivery tab · M

- **Branch:** `staff-14-delivery-tab`
- **Screens:** [Distributor][Delivery], [Drop-off staff][DropHome]
- **Own:** `features/deliveries/`, `deliveries.json`, `e2e/deliveries.spec.ts`
- **Needs:** UI-1, UI-7, UI-9, UI-10, DATA-4
- **Actions:** `delivery.view`, `delivery.arrive`, `pickup.scan`, `pickup.list`

**Build**

- One screen for both roles. **Decide by permission, never by role.**
- For each point where `can("pickup.scan", { pointId })` is true, show a section titled with the point's name:
  - "Scan buyer code", which opens `ScanSheet` for that point. STAFF-18 builds it.
  - A card for each sale, with packs and orders. The button is "Receive goods" while waiting, or "Continue handing over" when ready.
- For all other points, show one card for each sale with a line for each point. Tapping it opens `/deliveries/[number]`.
- Someone with no point of their own sees a note that they can only look.
- Finished deliveries from today go last. Older ones do not show.
- Empty: "No deliveries today".

**Done when**

- `distributor` sees only progress, `dropoff-sen-sok` sees only Sen Sok, `dropoff-both` sees two sections, and `distributor-sen-sok` sees both kinds.

#### STAFF-15 · Delivery progress · S

- **Branch:** `staff-15-delivery-progress`
- **Screen:** [Progress][Progress]
- **Own:** `features/progress/`, `progress.json`, `e2e/progress.spec.ts`
- **Needs:** UI-1, UI-7, DATA-2, DATA-4
- **Actions:** `delivery.view`, `orders.sort`

**Build**

- A card for each point the person can see: status, packs received against expected, arrival time, who confirmed, and orders collected with a bar.
- Before arrival, show only packs expected and orders.
- When packs received are different from expected, show the difference in words: "2 packs short".
- "Sort by buyer" shows only with `orders.sort`.

**Done when**

- Drop-off staff see only their own point, with no "Sort by buyer".

#### STAFF-16 · Count packs and press Arrived · M

- **Branch:** `staff-16-arrived`
- **Screens:** [Count packs][Arrive], [Confirm][ArriveOk]
- **Own:** `features/arrive/`, `arrive.json`, `e2e/arrive.spec.ts`
- **Needs:** UI-2, UI-3, UI-6, UI-9, DATA-4
- **Actions:** `delivery.view`, `delivery.arrive`

**Build**

- A number box that starts **empty**, with "121 packs expected" beside it, so staff really count. The canvas shows it already filled in.
- A different number shows a warning with the difference: "2 packs short" or "3 packs extra". Staff can still continue.
- The list of items expected, and a note to sort packs by buyer first.
- "Arrived" is disabled until there is a number above 0. With 0, buyers would be told that their goods are here. It opens a `ConfirmSheet` with packs, the number of buyers who will get a message, and a warning that messages cannot be taken back.
- After confirming, open the pickup list and show "29 buyers were messaged".
- If someone else already did it, open the pickup list with "Already confirmed by Sophea".

**Done when**

- Closing the sheet sends nothing.
- Losing the connection while sending shows "Not saved yet" and a safe way to try again.

#### STAFF-17 · Pickup list · M

- **Branch:** `staff-17-pickup-list`
- **Screen:** [Pickup list][Pickup]
- **Own:** `features/pickup/`, `pickup.json`, `e2e/pickup.spec.ts`
- **Needs:** UI-1, UI-4, UI-7, UI-9, UI-10, DATA-5
- **Actions:** `pickup.list`, `pickup.scan`, `pickup.handover`, `pickup.finish`

**Build**

- "12 of 29 collected", a search field, and "Scan", which opens `ScanSheet`.
- Rows: number and name, packs, amount. "Hand over" opens the handover screen. Paid orders show a chip and the method instead.
- Orders still to collect come first, then paid ones, newest first.
- Search by number or name. `147` finds `0147`.
- A row with `messageFailed` shows "Message not delivered" and a "Call" link (`tel:`).
- "Finish pickup" at the bottom.

**Done when**

- After a handover, the list is up to date without pulling to refresh.

#### STAFF-18 · Scan a buyer's code · M

- **Branch:** `staff-18-scan-code`
- **Screen:** not drawn. Layout and text below
- **Own:** `features/scan/`, `scan.json`, `e2e/scan.spec.ts`
- **Needs:** UI-1, UI-2, UI-6, UI-9, UI-13, DATA-5
- **Actions:** `pickup.scan`

```ts
ScanSheet: { open: boolean; pointId: string; onClose(): void }   // the props are fixed in FND-8
```

**Build**

- A tall sheet with the camera, and a field below it: "Or type the order number". Typing `147` and pressing Enter opens the handover screen for `0147`.
- A good code opens the handover screen straight away.
- Other results show in the sheet, with "Scan again". The text is already in the shared language files as `pickupResult.*`:

| Result | English | Khmer |
|---|---|---|
| `WRONG_POINT` | This order is for {{point}} | ការបញ្ជាទិញនេះសម្រាប់ {{point}} |
| `NOT_READY` | The goods have not arrived yet | ទំនិញមិនទាន់មកដល់ទេ |
| `ALREADY_PAID` | Already paid and collected at {{time}} | បានបង់ប្រាក់ និងមកយករួចហើយ នៅម៉ោង {{time}} |
| `PICKUP_FINISHED` | Pickup has finished for this order | ការប្រគល់ទំនិញនេះបានបញ្ចប់ហើយ |
| `CODE_NOT_FOUND` | Code not recognised. Try the order number | រកកូដនេះមិនឃើញ។ សូមសាកលេខបញ្ជាទិញ |
| Camera not allowed | Allow the camera in your browser settings, or type the order number | សូមអនុញ្ញាតកាមេរ៉ា ឬវាយលេខបញ្ជាទិញ |

- To test without a camera, `?scan=<token>` acts like a scan. It works only with the mock.

**Done when**

- All six results have been seen and have a test.
- The camera is off after the sheet closes.

#### STAFF-19 · Take payment and hand over · L

- **Branch:** `staff-19-handover`
- **Screens:** [Choose payment][Handover], [KHQR chosen][HandoverKhqr]
- **Own:** `features/handover/`, `handover.json`, `e2e/handover.spec.ts`
- **Needs:** UI-1, UI-3, UI-7, UI-8, UI-9, DATA-5
- **Actions:** `pickup.scan`, `pickup.handover`

**Build**

- Order number and name, then the amount to collect in large text, then packs.
- Cash or KHQR with `OptionButtons`. Nothing is chosen at first, and the button reads "Choose how they paid".
- KHQR shows a note: check that the money has arrived first.
- Goods grouped by sale, with an amount for each. Goods in `laterParts` go below, in grey, with "Not here yet. Paid for later."
- The button reads "Received cash and handed over". It sends the method, the ready parts and the amount shown.
- After success, go back to the pickup list with "0147 paid, 22,300 ៛".
- "Scan another code" opens `ScanSheet`.
- Errors:

| Code | What to do |
|---|---|
| `AMOUNT_CHANGED` | Load again, highlight the new amount, clear the chosen method |
| `ALREADY_PAID` | Show the time and staff name, with a way back to the list |
| `NOT_READY`, `WRONG_POINT`, `PICKUP_FINISHED`, `NOT_FOUND` | The shared `pickupResult.*` text, with a way back to the list |
| No connection | "Not saved yet. Do not hand over the goods." with "Try again" |

**Done when**

- Sample order 0147 shows 22,300 ៛, 8 packs and two sales.
- Trying again after losing the connection records one payment.
- Going back and opening the order again does not keep the old method.

#### STAFF-20 · Finish pickup · M

- **Branch:** `staff-20-finish-pickup`
- **Screen:** [Finish pickup][Finish]
- **Own:** `features/finish/`, `finish.json`, `e2e/finish.spec.ts`
- **Needs:** UI-1, UI-6, UI-7, UI-9, DATA-5
- **Actions:** `pickup.finish`

**Build**

- Orders collected with a bar, packs handed over, then cash, KHQR and the total.
- Orders left: number, name, packs, amount and a "Call" link (`tel:`).
- "Finish pickup" opens a `ConfirmSheet`. If orders are left, it says how many will be saved as not collected.
- After success, go to the Delivery tab with "Pickup finished".

**Done when**

- With the sample data: 28 of 29, 214,000 ៛ cash, 147,500 ៛ KHQR, 361,500 ៛ in total.
- With no orders left, the list and its warning do not show.

#### STAFF-21 · Account · S

- **Branch:** `staff-21-account`
- **Screens:** [Distributor][Account], [Drop-off staff][DropAccount]
- **Own:** `features/account/`, `account.json`, `e2e/account.spec.ts`
- **Needs:** UI-1, UI-6, UI-9
- **Actions:** none

**Build**

- Name, role name, drop-off points or "None set", username, and the note to contact IT staff.
- Language: Khmer or English, with `OptionButtons`. The app remembers the choice. The canvas does not show it.
- "Sign out" asks first, then clears the token and all saved queries.
- Never show permission names.

**Done when**

- After signing out and in as someone else, nothing from the first person shows, not even for a moment.
- Changing the language changes every screen, and it stays after a reload.

---

## 8. Wave 2: Buyer screens

All tasks here run side by side. Each needs only waves 0 and 1.

Applies to every buyer task:
- Paths under **Own** start in `apps/buyer/`. `features/` is in `src/`, and a language file means both `src/locales/km/` and `src/locales/en/`.
- Start from the old code in the tag `demo-v2`. Keep its look and animations, and change only what the task says.
- Use the buyer's `Screen`, which adds the menu and Telegram's back button to `ScreenLayout`.
- Check your screen in [Telegram full screen][BInTelegram] too, where the title sits between Telegram's own buttons.

#### BUYER-1 · Sign in and opening from a post · M

- **Branch:** `buyer-1-sign-in`
- **Screen:** [Sign in][BSignIn]
- **Own:** `features/session/`, `session.json`, `e2e/session.spec.ts`
- **Needs:** UI-1, UI-9, DATA-6
- **Actions:** `session.start`

**Build**

- Inside Telegram, start the session with `initData`. Show the welcome screen only the first time.
- "Continue" asks Telegram for permission to send messages, then saves the answer with `canMessage`. The buyer can go on after refusing.
- A link with `startapp=SO-0031` opens that sale after signing in. Check the value with a pattern before using it.
- Signed-out buyers who open a page go to the welcome screen, then back to that page.
- `INVALID_TELEGRAM_DATA` shows "Please open the app again from Telegram".

**Done when**

- Opening from a post lands on the right sale, both the first time and later.

#### BUYER-2 · Open sales · M

- **Branch:** `buyer-2-open-sales`
- **Screens:** [Open sales][BSales], [With a basket][BSalesBasket], [No sales][BNoSales]
- **Own:** `features/sales/`, `features/basket/FloatingBasket.tsx`, `salesList.json`, `e2e/sales-list.spec.ts`
- **Needs:** UI-1, UI-10, DATA-7, DATA-9
- **Actions:** `sales.view`

**Build**

- Cards with name, province, closing time, time left, pickup day, kg left and small photos. Soonest closing first.
- The floating basket shows once there are goods. Its number counts products from **all** sales.
- It must not cover the last card. Leave space at the bottom of the list.
- A sale that closes while the list is open goes away at the next refresh.

**Done when**

- Items from two sales show the right number on the basket.

#### BUYER-3 · Choose goods · M

- **Branch:** `buyer-3-choose-goods`
- **Screens:** [Choose goods][BShop], [Second sale][BShop2], [Sold out][BSoldOut], [Closed][BClosed]
- **Own:** `features/sale/`, `sale.json`, `e2e/sale.spec.ts`
- **Needs:** UI-1, UI-7, DATA-7, DATA-9
- **Actions:** `sales.view`, `basket.edit`

**Build**

- Keep the grid and the "+" that opens to "− 1 +". Buyers cannot type a number.
- Choices stay on this screen until the buyer presses "Add to basket, 5 kg, 15,500 ៛". Goods from other sales in the basket stay there.
- Coming back shows what is already in the basket for this sale. The button then reads "Update basket".
- Taking everything out changes the button to "Remove from basket".
- If the kg left drops below the choice, lower it and say so.
- A closed sale shows the message and other open sales.

**Done when**

- Adding goods from a second sale keeps the first sale's goods. There is no question about starting a new basket.

#### BUYER-4 · Basket: goods from many sales · M

- **Branch:** `buyer-4-basket-goods`
- **Screens:** [Basket][BBasket], [Change quantity][BQuantity], [Remove][BRemove], [Empty][BEmpty]
- **Own:** `features/basket/BasketGoods*`, `features/basket/EmptyBasket*`, `basketGoods.json`, `e2e/basket-goods.spec.ts`
- **Needs:** UI-3, UI-6, DATA-7, DATA-9
- **Actions:** `basket.edit`

```ts
BasketGoods: { groups: BasketGroup[]; locked: boolean }   // the props are fixed in FND-9
```

**Build**

- One card for each sale: name, province, pickup day, closing time, then its goods. The total for everything comes last.
- Tapping a quantity opens "− 2 +" in place. Opening another one closes the first.
- Going to 0 asks before removing.
- `locked` stops all changes while the order is being sent.
- When a sale's closing time passes, mark its card as closed and leave it out of the total.

**Done when**

- The sample basket shows two cards, 8 kg and 22,300 ៛.

#### BUYER-5 · Basket: pickup point, phone and order · L

- **Branch:** `buyer-5-checkout`
- **Screens:** [Basket][BBasket], [Missing details][BErrors], [Goods ran out][BRanOut], [A sale closed][BSaleShut]
- **Own:** `features/checkout/`, `checkout.json`, `e2e/checkout.spec.ts`
- **Needs:** UI-1, UI-2, UI-9, DATA-6, DATA-8, DATA-9
- **Actions:** `points.view`, `profile.edit`, `order.place`

```ts
CheckoutForm: { groups: BasketGroup[]; onSending(sending: boolean): void }   // the props are fixed in FND-9
```

**Build**

- Choose a pickup point and enter a phone number, both filled in from the profile. Then "Pay on pickup, cash or KHQR".
- One button: "Order 22,300 ៛". No payment happens here.
- Missing details: show the errors, and scroll and move to the first one.
- On `BASKET_CHANGED`: update the basket with `applyChanges`, show what changed at the top, and scroll there. **Wait for the buyer to press Order again. Never send it again by itself.**
- After success, clear the basket and open the order with `?placed=1`, without letting Back return to the basket.
- On `TOO_MANY_REQUESTS`, ask the buyer to wait a moment.

**Done when**

- Tests cover: sold out, less left, one sale closed, and all of them together.
- Losing the connection and pressing Order again makes one order.

#### BUYER-6 · Order details · L

- **Branch:** `buyer-6-order-details`
- **Screens:** [Order placed][BPlaced], [Partly ready][BPart], [Ready][BReady], [Paid][BDone]
- **Own:** `features/order/`, `order.json`, `e2e/order.spec.ts`
- **Needs:** UI-1, UI-7, DATA-8
- **Actions:** `order.view`, `order.pickupCode`

**Build**

- `?placed=1` adds the "Order placed" heading, with a close button instead of back.
- Always: number, kg and total, pickup point with a map link, three steps (Ordered, Ready for pickup, Paid) with times, then one card for each sale with its own status.
- Partly ready: show "Ready now: 3 kg, 6,800 ៛", and say the rest can be collected later.
- "Show pickup code" shows only when a part is ready.
- A part that was not collected shows "Not collected". When every part is final, the order is a past order. This state is not drawn, so use the Paid screen with a grey chip.
- Buyers cannot cancel. Do not add a button for it.

**Done when**

- Every value of `OrderStatus` has a test.

#### BUYER-7 · Pickup code · S

- **Branch:** `buyer-7-pickup-code`
- **Screens:** [Pickup code][BCode], [Not ready yet][BNotReady]
- **Own:** `features/pickup/`, `pickup.json`, `e2e/pickup.spec.ts`
- **Needs:** UI-1, DATA-8
- **Actions:** `order.pickupCode`

**Build**

- Large order number, QR code, amount to pay now with "Cash or KHQR", pickup point, map link, and goods by sale.
- The amount is only for goods that are ready.
- The QR code holds only the token. Black on white, at least 200 px, with a white edge, so it scans easily.
- Keep the phone's screen on while it is open, if the phone supports it.
- When the order becomes paid, change to "Paid" by itself.

**Done when**

- The staff app's scanner reads the code from another phone.
- The screen still works in flight mode after it was opened once.

#### BUYER-8 · My orders · S

- **Branch:** `buyer-8-my-orders`
- **Screen:** [My orders][BOrders]
- **Own:** `features/orders/`, `ordersList.json`, `e2e/orders-list.spec.ts`
- **Needs:** UI-1, UI-7, UI-10, DATA-8
- **Actions:** `order.view`

**Build**

- Two groups: Current and Past. `paid` and `past` go in Past.
- Card: names of the sales, status, number, pickup point, pickup day, kg and "Pay on pickup 22,300 ៛".
- Two pickup days show as "29 and 30 December".
- Empty: "No orders yet", with a link to the sales.

**Done when**

- An order from two sales shows both names, and long names wrap.

#### BUYER-9 · Menu and profile · S

- **Branch:** `buyer-9-menu-profile`
- **Screens:** [Menu][BMenu], [Profile][BProfile]
- **Own:** `features/menu/`, `features/profile/`, `profile.json`, `e2e/profile.spec.ts`
- **Needs:** UI-2, UI-6, DATA-6
- **Actions:** `profile.edit`, `points.view`

**Build**

- Keep today's menu and profile. Save the phone, usual pickup point and language on the server as well as on the phone.
- Changing the language redraws every screen and keeps the basket.
- If saving fails, keep the old value and say so.
- If messages are not allowed, add a row: "Turn on messages", which asks Telegram again.

**Done when**

- The phone number typed in the profile is filled in at checkout.

#### BUYER-10 · Demo channel, bot and panel · M

- **Branch:** `buyer-10-demo-pages`
- **Screens:** [Channel][BChannel], [Ready message][BBot], [Paid message][BBotPaid]
- **Own:** `features/demo/`, `src/app/demo/**` (its pages are named `page.demo.tsx`), `demo.json`, `e2e/demo.spec.ts`
- **Needs:** UI-1, UI-6, UI-7
- **Actions:** none

**Build**

- Show posts from `GET /__mock/channel` and messages from `GET /__mock/bot`.
- Two kinds of message: Ready for pickup, and Paid. There is no message when the order is placed.
- Demo panel, opened with a long press on the title: load a scenario, close a sale, sell out an item, make goods arrive, take payment, reset.
- All of it is left out of the production build.

**Done when**

- A demo can run from post to Paid on one phone, using the panel for the staff steps.
- The production build contains no `/demo` pages.

---

## 9. Wave 3: Whole-app checks

All tasks here run side by side, after wave 2. Fix the problems you find in the same branch, with one commit for each. If a fix is large, tell the reviewer first.

#### QA-1 · Every button follows its permission · M

- **Branch:** `qa-1-permissions`
- **Own:** `apps/staff/e2e/permissions.spec.ts`
- **Needs:** all STAFF tasks

- Open every staff route as each of the five staff test people. Compare the visible buttons with a table built from section 4.3.
- Remove one permission at a time in the mock, and check that its buttons disappear.

**Done when:** each of the 19 actions has been seen both allowed and refused.

#### QA-2 · Full cycle in both apps · L

- **Branch:** `qa-2-full-cycle`
- **Own:** `e2e/full-cycle.spec.ts` at the root
- **Needs:** all STAFF, BUYER and MOCK tasks

- One test drives both apps against the same mock data:
  1. The distributor creates and opens two sales.
  2. The buyer orders from both.
  3. The sales close, and one arrives.
  4. The buyer collects and pays cash for that part.
  5. The other arrives, and the buyer pays by KHQR.
  6. Both points finish, and the sales are completed.

**Done when:** it passes 20 times in a row.

#### QA-3 · Touch and gestures on real phones · M

- **Branch:** `qa-3-device-check`
- **Own:** `docs/device-check.md`
- **Needs:** all STAFF and BUYER tasks

- Check every screen against rules G1 to G13 on an iPhone with Safari, an Android phone with Chrome, and Telegram on both.
- Look for: zoom on fields, buttons behind the keyboard, page movement behind a sheet, swipes that clash, and cut Khmer letters.

**Done when:** a table lists every screen and phone, with each problem fixed or linked to an issue.

#### QA-4 · Slow and lost connections · M

- **Branch:** `qa-4-connection`
- **Own:** `apps/*/e2e/connection.spec.ts`
- **Needs:** all STAFF and BUYER tasks

- With a 3-second delay, no screen looks frozen and no button can be pressed twice.
- Cut the connection during: order, arrive, payment, finish, publish. Trying again never does it twice.

**Done when:** each of the five has a test.

#### QA-5 · Accessibility and Khmer · M

- **Branch:** `qa-5-accessibility`
- **Own:** `apps/*/e2e/accessibility.spec.ts`
- **Needs:** all STAFF and BUYER tasks

- Run an automatic check on every route, and fix serious problems.
- Do one order and one handover with VoiceOver or TalkBack.
- Set the phone's text to its largest size. Nothing may be cut or unreachable.
- Have a native speaker read all Khmer text, and save their changes.

**Done when:** no serious problems are left, and the Khmer check has a name and date.

#### QA-6 · Speed · S

- **Branch:** `qa-6-speed`
- **Own:** `docs/performance.md`
- **Needs:** all STAFF and BUYER tasks

- Test on a mid-range Android phone. Suggested targets: the first screen in under 3 seconds on 4G, and smooth scrolling with 100 rows.
- Check that the camera library loads only when the scanner opens.

**Done when:** results are written down for both apps, with the largest problems fixed.

---

## 10. Waiting on others

These depend on people outside the frontend team. Nothing in waves 0 to 3 waits for them.

| ID | Task | Waiting for | Work once it arrives |
|---|---|---|---|
| INT-1 | Connect the real backend | **Built.** Still to do with a test account: run `pnpm check-backend --sign-in` | After wave 2, run QA-2 against it |
| INT-2 | Keycloak sign-in | A decision: the real API has its own username and password, so this may not be needed (SRS decision T2) | Replace the form of STAFF-1 |
| INT-3 | Real Telegram | Test bot, channel and public HTTPS address (SRS T4, T5) | Check signing in, opening from a post, and message permission |
| INT-4 | Two apps in one deployment setup | Whoever runs deployments (SRS T3) | Set up a build for each app |

**Before anyone starts:** share the [V3 canvas](https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM) with the team. It is private, so the design links do not open for anyone else yet.

**Choices made here that the design does not show.** Tell the team if any of them is wrong:

| Task | Choice |
|---|---|
| STAFF-1, 6, 18 | Layout and text for sign in, deleting a draft and scan results |
| STAFF-4 | Selling day is within 7 days, and closing time is on the hour from 10:00 to 18:00 |
| STAFF-5 | A sale can only be opened on its selling day (PRD question 6) |
| STAFF-16 | The pack count starts empty, not filled in, so staff really count |
| STAFF-19 | Goods that have not arrived show in grey below the ready ones |
| BUYER-6 | How "Not collected" looks (PRD question 4) |

### The backend must add this

| What | Where | Rule |
|---|---|---|
| **`pricePerKg`, optional** | `SaleItemInputDto`, so in `POST /staff/sales` and `PATCH /staff/sales/{number}` | Whole riel, at least 1. It counts for this sale only. Without it the draft follows the price of the item, as now. With it, a new price of the item does not change the draft, and opening the sale keeps it |
| **Excel and PDF in Khmer** | `POST /staff/sales/{number}/exports`, all three types | Always, also when the app is in English. The app sends `Accept-Language: km` with it. A PDF needs a Khmer font inside, and letters that are put together the right way (SRS 10.4). The mock's files show how it should look |
| **`photoUrl`** of each item | `items` of a delivery, and `lines` of a handover (`GET /staff/deliveries/{number}/{pointId}`, `GET /staff/points/{pointId}/orders/{orderNumber}/handover`) | Like in a sale. Until then these rows show the grey picture |
| The payment that was already saved | `details` of `NOT_READY`, as in `ALREADY_PAID` | Only for an order that was partly paid. Without it, after a lost answer and a reload the screen says "not arrived yet" and not what was paid. No money is taken twice |

Until `pricePerKg` is there, a sale with its own price cannot be saved correctly on the real API. Everything else works, because the app leaves the field out when the price is the usual one. `pnpm check-backend` shows this difference until it is there.

### Questions for the backend team

The real API answered most of the first questions. These are left. The mock had to choose an answer for each, so tell us if the real one is different.

| # | Question | What the mock does |
|---|---|---|
| 1 | Can changing or deleting a draft (A08, A09) take a `version`, like opening does? | No. The app looks first, but a change in that moment is lost |
| 2 | **Which error codes does each endpoint give, and with which `details`?** The documentation has none. The apps need `fields` for `INVALID_INPUT` and `changes` for `BASKET_CHANGED` | The codes of SRS 9.1. `BASKET_CHANGED` has `{ changes: [{ reason, saleNumber, saleItemId, wantedKg, leftKg }] }` |
| 3 | Which code does a wrong password give? | `401 NOT_SIGNED_IN` |
| 4 | A staff session lasts 12 hours. Can it be renewed? | The app asks to sign in again when it ends |
| 5 | What does `GET /staff/items` give without `hidden`? | All items, also hidden ones. `hidden=true` gives only the hidden ones |
| 6 | Does `finished` of `GET /staff/deliveries` look at each drop-off point, or at the whole sale? | At each point. The app works with both |
| 7 | What does `search` look at in items and in the pickup list? | Both names and the code, or the number and the name |
| 8 | What is the largest `limit`? | 100 |
| 9 | The same `Idempotency-Key` with another method or amount: payment (A22) | Returns the first payment. With other goods it gives `400 INVALID_INPUT` |
| 10 | An order that is partly paid, with the rest still to come: what does a scan say? | `NOT_READY` |
| 11 | Is a sale refused when it is opened on another day than its selling day? | Yes, `400` with `sellingDate` |
| 12 | Can the sorting list be exported while the sale is open? | Yes, but it cannot be viewed yet |
| 13 | Does repeating an order that was already placed count towards the limit? Is there one? | Yes, 10 a minute |
| 14 | Which `details` do `WRONG_POINT`, `ALREADY_PAID` and `AMOUNT_CHANGED` have? | `{ point: { id, name } }`, `{ paidAt, paidBy }`, `{ amount }` |
| 15 | Can the server send the time in every answer, with parts of a second? | `X-Server-Time`. Without it the apps use the ordinary `Date` header |

---

## 11. Task board

Tick a task when its pull request is merged. **Create PR** works once the branch has been pushed. Before that, GitHub says there is nothing to compare.

### Wave 0: Foundation

| Done | Task | Name | Size | Needs | Branch | Pull request |
|:-:|---|---|:-:|---|---|---|
| ☑ | FND-1 | Move the demo into `apps/buyer` | S | nothing | `fnd-1-move-demo` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...fnd-1-move-demo?quick_pull=1&title=FND-1%3A%20Move%20the%20demo%20into%20apps%2Fbuyer) |
| ☑ | FND-2 | Packages, lint rules and checks | M | FND-1 | `fnd-2-packages-and-checks` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...fnd-2-packages-and-checks?quick_pull=1&title=FND-2%3A%20Packages%2C%20lint%20rules%20and%20checks) |
| ☑ | FND-3 | `@agri/api`: types and client | M | FND-2 | `fnd-3-api-client` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...fnd-3-api-client?quick_pull=1&title=FND-3%3A%20%40agri%2Fapi%3A%20types%20and%20client) |
| ☑ | FND-4 | Mock API with a fixture for every endpoint | L | FND-3 | `fnd-4-mock-api` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...fnd-4-mock-api?quick_pull=1&title=FND-4%3A%20Mock%20API%20with%20a%20fixture%20for%20every%20endpoint) |
| ☑ | FND-5 | `@agri/shared`: format, clock, language, storage | M | FND-2 | `fnd-5-shared-package` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...fnd-5-shared-package?quick_pull=1&title=FND-5%3A%20%40agri%2Fshared%3A%20format%2C%20clock%2C%20language%2C%20storage) |
| ☑ | FND-6 | `@agri/ui`: styles, layout and first components | L | FND-2 | `fnd-6-ui-package` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...fnd-6-ui-package?quick_pull=1&title=FND-6%3A%20%40agri%2Fui%3A%20styles%2C%20layout%20and%20first%20components) |
| ☑ | FND-7 | `@agri/access`: the permission hook | M | FND-3, FND-6 | `fnd-7-access-hook` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...fnd-7-access-hook?quick_pull=1&title=FND-7%3A%20%40agri%2Faccess%3A%20the%20permission%20hook) |
| ☑ | FND-8 | Staff app shell | L | FND-3 to FND-7 | `fnd-8-staff-shell` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...fnd-8-staff-shell?quick_pull=1&title=FND-8%3A%20Staff%20app%20shell) |
| ☑ | FND-9 | Buyer app shell on the new endpoints | L | FND-3 to FND-7 | `fnd-9-buyer-shell` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...fnd-9-buyer-shell?quick_pull=1&title=FND-9%3A%20Buyer%20app%20shell%20on%20the%20new%20endpoints) |
| ☑ | FND-10 | Fixes from the review of FND-1 to FND-7. Merge it before FND-8 | S | FND-7 | `fnd-10-review-fixes` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...fnd-10-review-fixes?quick_pull=1&title=FND-10%3A%20Review%20fixes) |
| ☑ | FND-11 | Fixes from the second review | M | FND-8 to FND-10 | `fnd-11-review-fixes` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...fnd-11-review-fixes?quick_pull=1&title=FND-11%3A%20Fixes%20from%20the%20second%20review) |

### Wave 1: Building blocks

| Done | Task | Name | Size | Needs | Branch | Pull request |
|:-:|---|---|:-:|---|---|---|
| ☑ | UI-1 | Button states | S | FND-6 | `ui-1-button` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...ui-1-button?quick_pull=1&title=UI-1%3A%20Button%20states) |
| ☑ | UI-2 | Form fields | M | FND-6 | `ui-2-form-fields` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...ui-2-form-fields?quick_pull=1&title=UI-2%3A%20Form%20fields) |
| ☑ | UI-3 | Item rows | S | FND-6 | `ui-3-item-rows` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...ui-3-item-rows?quick_pull=1&title=UI-3%3A%20Item%20rows) |
| ☑ | UI-4 | Search field | S | FND-6 | `ui-4-search-field` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...ui-4-search-field?quick_pull=1&title=UI-4%3A%20Search%20field) |
| ☑ | UI-5 | Segmented tabs | S | FND-6 | `ui-5-segmented-tabs` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...ui-5-segmented-tabs?quick_pull=1&title=UI-5%3A%20Segmented%20tabs) |
| ☑ | UI-6 | Sheet gestures and confirm sheet | M | FND-6 | `ui-6-sheet-gestures` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...ui-6-sheet-gestures?quick_pull=1&title=UI-6%3A%20Sheet%20gestures%20and%20confirm%20sheet) |
| ☑ | UI-7 | Status chip and progress bar | S | FND-6 | `ui-7-status-chip` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...ui-7-status-chip?quick_pull=1&title=UI-7%3A%20Status%20chip%20and%20progress%20bar) |
| ☑ | UI-8 | Option buttons | S | FND-6 | `ui-8-option-buttons` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...ui-8-option-buttons?quick_pull=1&title=UI-8%3A%20Option%20buttons) |
| ☑ | UI-9 | Notice and offline bar | S | FND-6 | `ui-9-notice` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...ui-9-notice?quick_pull=1&title=UI-9%3A%20Notice%20and%20offline%20bar) |
| ☑ | UI-10 | Pull to refresh | M | FND-6 | `ui-10-pull-to-refresh` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...ui-10-pull-to-refresh?quick_pull=1&title=UI-10%3A%20Pull%20to%20refresh) |
| ☑ | UI-11 | Photo picker | M | FND-6 | `ui-11-photo-picker` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...ui-11-photo-picker?quick_pull=1&title=UI-11%3A%20Photo%20picker) |
| ☑ | UI-12 | Keyboard and bottom buttons | M | FND-6 | `ui-12-keyboard-layout` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...ui-12-keyboard-layout?quick_pull=1&title=UI-12%3A%20Keyboard%20and%20bottom%20buttons) |
| ☑ | UI-13 | Code scanner | M | FND-6 | `ui-13-qr-scanner` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...ui-13-qr-scanner?quick_pull=1&title=UI-13%3A%20Code%20scanner) |
| ☑ | DATA-1 | Staff: items | S | FND-8 | `data-1-items` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...data-1-items?quick_pull=1&title=DATA-1%3A%20Staff%3A%20items) |
| ☑ | DATA-2 | Staff: sales | M | FND-8 | `data-2-sales` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...data-2-sales?quick_pull=1&title=DATA-2%3A%20Staff%3A%20sales) |
| ☑ | DATA-3 | Staff: orders and exports | S | FND-8 | `data-3-orders-exports` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...data-3-orders-exports?quick_pull=1&title=DATA-3%3A%20Staff%3A%20orders%20and%20exports) |
| ☑ | DATA-4 | Staff: deliveries | S | FND-8 | `data-4-deliveries` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...data-4-deliveries?quick_pull=1&title=DATA-4%3A%20Staff%3A%20deliveries) |
| ☑ | DATA-5 | Staff: pickup and payment | M | FND-8 | `data-5-pickup-payment` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...data-5-pickup-payment?quick_pull=1&title=DATA-5%3A%20Staff%3A%20pickup%20and%20payment) |
| ☑ | DATA-6 | Buyer: session, profile and points | M | FND-9 | `data-6-buyer-session` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...data-6-buyer-session?quick_pull=1&title=DATA-6%3A%20Buyer%3A%20session%2C%20profile%20and%20points) |
| ☑ | DATA-7 | Buyer: sales | S | FND-9 | `data-7-buyer-sales` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...data-7-buyer-sales?quick_pull=1&title=DATA-7%3A%20Buyer%3A%20sales) |
| ☑ | DATA-8 | Buyer: orders | S | FND-9 | `data-8-buyer-orders` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...data-8-buyer-orders?quick_pull=1&title=DATA-8%3A%20Buyer%3A%20orders) |
| ☑ | DATA-9 | Buyer: basket for many sales | M | FND-9 | `data-9-basket-store` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...data-9-basket-store?quick_pull=1&title=DATA-9%3A%20Buyer%3A%20basket%20for%20many%20sales) |
| ☑ | MOCK-1 | Items | S | FND-4 | `mock-1-items` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...mock-1-items?quick_pull=1&title=MOCK-1%3A%20Items) |
| ☑ | MOCK-2 | Sales | M | FND-4 | `mock-2-sales` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...mock-2-sales?quick_pull=1&title=MOCK-2%3A%20Sales) |
| ☑ | MOCK-3 | Placing orders | M | FND-4 | `mock-3-place-order` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...mock-3-place-order?quick_pull=1&title=MOCK-3%3A%20Placing%20orders) |
| ☑ | MOCK-4 | Deliveries | M | FND-4 | `mock-4-deliveries` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...mock-4-deliveries?quick_pull=1&title=MOCK-4%3A%20Deliveries) |
| ☑ | MOCK-5 | Scan and payment | M | FND-4 | `mock-5-scan-payment` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...mock-5-scan-payment?quick_pull=1&title=MOCK-5%3A%20Scan%20and%20payment) |
| ☑ | MOCK-6 | Exports and Telegram pages | S | FND-4 | `mock-6-exports-telegram` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...mock-6-exports-telegram?quick_pull=1&title=MOCK-6%3A%20Exports%20and%20Telegram%20pages) |
| ☑ | W1-END | Limits of the mock, toasts, this board and the notes for wave 2. **Merge it last** | S | All of wave 1 | `wave-1-finish` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...wave-1-finish?quick_pull=1&title=Wave%201%3A%20Finish) |

### Connecting the real backend

| Done | Task | Name | Size | Needs | Branch | Pull request |
|:-:|---|---|:-:|---|---|---|
| ☑ | INT-1 | Match the real API. **Merge it before wave 2 starts** | L | Wave 1 | `int-1-real-backend` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...int-1-real-backend?quick_pull=1&title=INT-1%3A%20Match%20the%20real%20API) |
| ☑ | INT-1 | A draft needs every field. **Merge it before STAFF-3 and STAFF-4** | S | INT-1 | `int-1-drafts` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...int-1-drafts?quick_pull=1&title=INT-1%3A%20A%20draft%20needs%20every%20field) |

### Wave 2: Screens

| Done | Task | Name | Size | Needs | Branch | Pull request |
|:-:|---|---|:-:|---|---|---|
| ☑ | Wave 2 | Second drop-off point is Wat Phnom, and screens keep their scroll position. **Merge it first** | S | INT-1 | `wave-2-start` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...wave-2-start?quick_pull=1&title=Wave%202%3A%20Start) |
| ☑ | STAFF-1 | Sign in. Built as part of INT-1 | S | UI-1, UI-9 | `int-1-real-backend` | See INT-1 |
| ☑ | STAFF-2 | Sales list | M | UI-5, UI-7, UI-10, DATA-2, DATA-3 | `staff-2-sales-list` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...staff-2-sales-list?quick_pull=1&title=STAFF-2%3A%20Sales%20list) |
| ☑ | STAFF-3 | Create a sale, step 1: items | L | UI-2, UI-3, UI-4, DATA-1, DATA-2 | `staff-3-create-items` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...staff-3-create-items?quick_pull=1&title=STAFF-3%3A%20Create%20a%20sale%2C%20step%201%3A%20items) |
| ☑ | STAFF-4 | Create a sale, step 2: details | M | UI-1, UI-2, DATA-2 | `staff-4-create-details` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...staff-4-create-details?quick_pull=1&title=STAFF-4%3A%20Create%20a%20sale%2C%20step%202%3A%20details) |
| ☑ | STAFF-5 | Create a sale, step 3: check and open | M | UI-1, UI-3, UI-6, UI-9, DATA-2 | `staff-5-create-check` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...staff-5-create-check?quick_pull=1&title=STAFF-5%3A%20Create%20a%20sale%2C%20step%203%3A%20check%20and%20open) |
| ☑ | STAFF-6 | Delete a draft | S | UI-1, UI-6, DATA-2 | `staff-6-delete-draft` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...staff-6-delete-draft?quick_pull=1&title=STAFF-6%3A%20Delete%20a%20draft) |
| ☑ | STAFF-7 | Open sale | M | UI-1, UI-7, UI-9, DATA-2 | `staff-7-open-sale` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...staff-7-open-sale?quick_pull=1&title=STAFF-7%3A%20Open%20sale) |
| ☑ | STAFF-8 | Change the closing time | S | UI-6, UI-8, DATA-2 | `staff-8-closing-time` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...staff-8-closing-time?quick_pull=1&title=STAFF-8%3A%20Change%20the%20closing%20time) |
| ☑ | STAFF-9 | Closed and completed sale | M | UI-1, UI-3, UI-7, DATA-2, DATA-3 | `staff-9-closed-sale` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...staff-9-closed-sale?quick_pull=1&title=STAFF-9%3A%20Closed%20and%20completed%20sale) |
| ☑ | STAFF-10 | Orders by item and by buyer | M | UI-3, UI-5, UI-7, UI-10, DATA-2, DATA-3 | `staff-10-orders` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...staff-10-orders?quick_pull=1&title=STAFF-10%3A%20Orders%20by%20item%20and%20by%20buyer) |
| ☑ | STAFF-11 | Sort by buyer | S | UI-1, UI-5, DATA-2, DATA-3 | `staff-11-sorting-list` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...staff-11-sorting-list?quick_pull=1&title=STAFF-11%3A%20Sort%20by%20buyer) |
| ☑ | STAFF-12 | Item list | S | UI-3, UI-4, UI-10, DATA-1 | `staff-12-item-list` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...staff-12-item-list?quick_pull=1&title=STAFF-12%3A%20Item%20list) |
| ☑ | STAFF-13 | Add and edit an item | M | UI-1, UI-2, UI-6, UI-9, UI-11, DATA-1 | `staff-13-item-form` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...staff-13-item-form?quick_pull=1&title=STAFF-13%3A%20Add%20and%20edit%20an%20item) |
| ☑ | STAFF-14 | Delivery tab | M | UI-1, UI-7, UI-9, UI-10, DATA-4 | `staff-14-delivery-tab` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...staff-14-delivery-tab?quick_pull=1&title=STAFF-14%3A%20Delivery%20tab) |
| ☑ | STAFF-15 | Delivery progress | S | UI-1, UI-7, DATA-2, DATA-4 | `staff-15-delivery-progress` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...staff-15-delivery-progress?quick_pull=1&title=STAFF-15%3A%20Delivery%20progress) |
| ☑ | STAFF-16 | Count packs and press Arrived | M | UI-2, UI-3, UI-6, UI-9, DATA-4 | `staff-16-arrived` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...staff-16-arrived?quick_pull=1&title=STAFF-16%3A%20Count%20packs%20and%20press%20Arrived) |
| ☑ | STAFF-17 | Pickup list | M | UI-1, UI-4, UI-7, UI-9, UI-10, DATA-5 | `staff-17-pickup-list` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...staff-17-pickup-list?quick_pull=1&title=STAFF-17%3A%20Pickup%20list) |
| ☑ | STAFF-18 | Scan a buyer's code | M | UI-1, UI-2, UI-6, UI-9, UI-13, DATA-5 | `staff-18-scan-code` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...staff-18-scan-code?quick_pull=1&title=STAFF-18%3A%20Scan%20a%20buyer%27s%20code) |
| ☑ | STAFF-19 | Take payment and hand over | L | UI-1, UI-3, UI-7, UI-8, UI-9, DATA-5 | `staff-19-handover` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...staff-19-handover?quick_pull=1&title=STAFF-19%3A%20Take%20payment%20and%20hand%20over) |
| ☑ | STAFF-20 | Finish pickup | M | UI-1, UI-6, UI-7, UI-9, DATA-5 | `staff-20-finish-pickup` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...staff-20-finish-pickup?quick_pull=1&title=STAFF-20%3A%20Finish%20pickup) |
| ☑ | STAFF-21 | Account | S | UI-1, UI-6, UI-9 | `staff-21-account` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...staff-21-account?quick_pull=1&title=STAFF-21%3A%20Account) |
| ☑ | Wave 2 | Shared parts of the sale screens, the phone's back button, and `khmer-to-do.md`. It has the 13 branches above in it. **Merge it last** | S | STAFF-2 to 13, 21 | `wave-2-preview` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...wave-2-preview?quick_pull=1&title=Wave%202%3A%20Shared%20parts%20of%20the%20sale%20screens) |
| ☑ | Wave 2 | STAFF-14 to 20 together, with their shared parts, clearer wording and a test of a whole pickup day. **Merge it after `wave-2-preview`** | M | STAFF-14 to 20 | `wave-2-pickup` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...wave-2-pickup?quick_pull=1&title=Wave%202%3A%20Pickup) |
| ☑ | BUYER-1 | Sign in and opening from a post | M | UI-1, UI-9, DATA-6 | `buyer-1-sign-in` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...buyer-1-sign-in?quick_pull=1&title=BUYER-1%3A%20Sign%20in%20and%20opening%20from%20a%20post) |
| ☑ | BUYER-2 | Open sales | M | UI-1, UI-10, DATA-7, DATA-9 | `buyer-2-open-sales` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...buyer-2-open-sales?quick_pull=1&title=BUYER-2%3A%20Open%20sales) |
| ☑ | BUYER-3 | Choose goods | M | UI-1, UI-7, DATA-7, DATA-9 | `buyer-3-choose-goods` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...buyer-3-choose-goods?quick_pull=1&title=BUYER-3%3A%20Choose%20goods) |
| ☑ | BUYER-4 | Basket: goods from many sales | M | UI-3, UI-6, DATA-7, DATA-9 | `buyer-4-basket-goods` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...buyer-4-basket-goods?quick_pull=1&title=BUYER-4%3A%20Basket%3A%20goods%20from%20many%20sales) |
| ☑ | BUYER-5 | Basket: pickup point, phone and order | L | UI-1, UI-2, UI-9, DATA-6, DATA-8, DATA-9 | `buyer-5-checkout` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...buyer-5-checkout?quick_pull=1&title=BUYER-5%3A%20Basket%3A%20pickup%20point%2C%20phone%20and%20order) |
| ☑ | Buyer app | BUYER-1 to 5 together, pictures that fill their box, and a test of one whole purchase. **Merge it after `wave-2-pickup`** | S | BUYER-1 to 5 | `wave-2-buyer` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...wave-2-buyer?quick_pull=1&title=Buyer%3A%20Basket%20and%20order) |
| ☑ | BUYER-6 | Order details | L | UI-1, UI-7, DATA-8 | `buyer-6-order-details` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...buyer-6-order-details?quick_pull=1&title=BUYER-6%3A%20Order%20details) |
| ☑ | Buyer app | BUYER-6. The pickup code with its QR (BUYER-7) waits, as decided on 30 December. Until then staff find an order by its number | S | BUYER-6 | `wave-2-buyer` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...wave-2-buyer?quick_pull=1&title=Buyer%3A%20Order%20page) |
| ☑ | BUYER-7 | Pickup code | S | UI-1, DATA-8 | `buyer-7-pickup-code` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...buyer-7-pickup-code?quick_pull=1&title=BUYER-7%3A%20Pickup%20code) |
| ☑ | BUYER-8 | My orders | S | UI-1, UI-7, UI-10, DATA-8 | `buyer-8-my-orders` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...buyer-8-my-orders?quick_pull=1&title=BUYER-8%3A%20My%20orders) |
| ☑ | BUYER-9 | Menu and profile | S | UI-2, UI-6, DATA-6 | `buyer-9-menu-profile` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...buyer-9-menu-profile?quick_pull=1&title=BUYER-9%3A%20Menu%20and%20profile) |
| ☑ | Buyer app | BUYER-8 and 9 together. A short name for a pickup point, as on the canvas, needs a field from the backend | S | BUYER-8, 9 | `wave-2-buyer` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...wave-2-buyer?quick_pull=1&title=Buyer%3A%20My%20orders%2C%20menu%20and%20profile) |
| ☐ | BUYER-10 | Demo channel, bot and panel | M | UI-1, UI-6, UI-7 | `buyer-10-demo-pages` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...buyer-10-demo-pages?quick_pull=1&title=BUYER-10%3A%20Demo%20channel%2C%20bot%20and%20panel) |

### Wave 3: Whole-app checks

| Done | Task | Name | Size | Needs | Branch | Pull request |
|:-:|---|---|:-:|---|---|---|
| ☑ | QA-1 | Every button follows its permission | M | Wave 2 | `wave-3-checks` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...wave-3-checks?quick_pull=1&title=QA-1%3A%20Every%20button%20follows%20its%20permission) |
| ☐ | QA-2 | Full cycle in both apps. Moves to pay first (V4) | L | Wave 2 | `qa-2-full-cycle` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...qa-2-full-cycle?quick_pull=1&title=QA-2%3A%20Full%20cycle%20in%20both%20apps) |
| ☐ | QA-3 | Touch and gestures on real phones. The list to fill in is `device-check.md` | M | Wave 2 | `qa-3-device-check` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...qa-3-device-check?quick_pull=1&title=QA-3%3A%20Touch%20and%20gestures%20on%20real%20phones) |
| ☑ | QA-4 | Slow and lost connections | M | Wave 2 | `wave-3-checks` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...wave-3-checks?quick_pull=1&title=QA-4%3A%20Slow%20and%20lost%20connections) |
| ☐ | QA-5 | Accessibility and Khmer. The automatic check, the largest text and a Khmer draft are done. Left: VoiceOver, TalkBack and a native speaker | M | Wave 2 | `wave-3-checks` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...wave-3-checks?quick_pull=1&title=QA-5%3A%20Accessibility%20and%20Khmer) |
| ☐ | QA-6 | Speed. Measured by a computer in `performance.md`. Left: a real phone | S | Wave 2 | `wave-3-checks` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/main...wave-3-checks?quick_pull=1&title=QA-6%3A%20Speed) |

---

## Appendix A: endpoint types

They are in [`packages/api/src/contract.ts`](../packages/api/src/contract.ts), with the name of each type in the [API documentation](https://api.vengteu.dev/docs). `pnpm check-backend` compares every one of them with the running server.

## Appendix B: endpoints

All paths start with `/api/v1`.

| ID | Method and path | Sends | Returns |
|---|---|---|---|
| — | `POST /staff/session` | `SignInInput` | `StaffSession` |
| — | `GET /staff/me` | — | `StaffMe` |
| A01 | `GET /staff/items?search=&hidden=`, pages | — | `ItemPage` |
| A02 | `POST /staff/items` | `ItemInput` | `Item` |
| A03 | `PATCH /staff/items/:id` | `ItemChange` | `Item` |
| A04 | `POST /staff/uploads` | A form with `file` | `Photo` |
| A05 | `GET /staff/sales?tab=in_progress\|completed`, pages | — | `SalePage` |
| A06 | `GET /staff/sales/:number` | — | `SaleDetail` |
| A07 | `POST /staff/sales` | `DraftInput` | `SaleDetail` |
| A08 | `PATCH /staff/sales/:number` | `DraftChange` | `SaleDetail` |
| A09 | `DELETE /staff/sales/:number` | — | Nothing |
| A10 | `POST /staff/sales/:number/publish` | `{ version }` | `SaleDetail` |
| A11 | `PATCH /staff/sales/:number/closing-time` | `{ closingTime: "16:00" }` | `SaleDetail` |
| A12 | `GET /staff/sales/:number/order-totals` | — | `OrderTotals` |
| A13 | `GET /staff/sales/:number/orders`, pages | — | `SaleOrderPage` |
| A14 | `GET /staff/sales/:number/sorting-list?pointId=` | — | `SortingList` |
| A15 | `POST /staff/sales/:number/exports` | `ExportInput` | `ExportLink` |
| A16 | `GET /staff/deliveries?finished=`, pages | — | `DeliveryPage` |
| A17 | `GET /staff/deliveries/:saleNumber/:pointId` | — | `DeliveryDetail` |
| A18 | `POST /staff/deliveries/:saleNumber/:pointId/arrive` | `ArriveInput` | `ArriveResult` |
| A19 | `GET /staff/deliveries/:saleNumber/:pointId/orders?search=`, pages | — | `PickupPage` |
| A20 | `POST /staff/points/:pointId/scan` | `{ token }` | `Handover` |
| A21 | `GET /staff/points/:pointId/orders/:orderNumber/handover` | — | `Handover` |
| A22 | `POST /staff/points/:pointId/orders/:orderNumber/handover` | `HandoverInput`, key | `HandoverResult` |
| A23 | `GET /staff/deliveries/:saleNumber/:pointId/summary` | — | `PickupSummary` |
| A24 | `POST /staff/deliveries/:saleNumber/:pointId/finish` | — | `FinishResult` |
| — | `GET /staff/provinces` | — | `Ref[]` |
| — | `GET /staff/sales/:number/post-preview` | — | `PostPreview` |
| — | `GET /staff/exports/:token` | — | The file. Opened by the link of A15, without signing in |
| B01 | `POST /buyer/session` | `{ initData }` | `Session` |
| B02 | `GET /buyer/me`, `PATCH /buyer/me` | `BuyerMeInput` | `BuyerMe` |
| B03 | `GET /buyer/sales` | — | `BuyerSales` |
| B04 | `GET /buyer/sales/:number` | — | `BuyerSale` |
| B05 | `GET /buyer/dropoff-points` | — | `DropoffPoints` |
| B06 | `POST /buyer/orders` | `PlaceOrderInput`, key | `BuyerOrder` |
| B07 | `GET /buyer/orders`, pages | — | `BuyerOrderPage` |
| B08 | `GET /buyer/orders/:number` | — | `BuyerOrder` |
| B09 | `GET /buyer/orders/:number/pickup-code` | — | `PickupCode` |

"Pages" means `?cursor=&limit=`, and a `nextCursor` in the answer. "Key" means the `Idempotency-Key` header is required.

## Appendix C: sample data

The mock uses the same numbers as the canvas, so you can compare your screen with the design. Dates move with today, and the examples use 28 December 2026.

**Test people**

| Token | Role | Points | Use it to check |
|---|---|---|---|
| `distributor` | Distributor | None | Sales and items. Deliveries are view only |
| `distributor-sen-sok` | Distributor | Sen Sok | A person who does both jobs |
| `dropoff-sen-sok` | Drop-off staff | Sen Sok | Only the Delivery and Account tabs |
| `dropoff-both` | Drop-off staff | Both | Two sections in the Delivery tab |
| `viewer` | Test only | None | Only the four `VIEW` permissions. Nothing can be changed |

**Items**

| Code | Name | Khmer | ៛ per kg | Usual kg |
|---|---|---|---|---|
| VEG-001 | Morning glory | ត្រកួន | 3,000 | 60 |
| VEG-002 | Long beans | សណ្ដែកកួរ | 4,500 | 40 |
| VEG-003 | Cucumber | ត្រសក់ | 2,500 | 80 |
| VEG-004 | Eggplant | ត្រប់ | 3,500 | 50 |
| VEG-005 | Pumpkin | ល្ពៅ | 2,000 | 70 |
| VEG-006 | Tomato, no photo | ប៉េងប៉ោះ | 4,000 | 45 |

**Scenarios**

| Scenario | Mock time | What it holds |
|---|---|---|
| `day1` (default) | 28 Dec, 11:40 | SO-0031 Mixed vegetables, Kampong Thom, open: 130 of 300 kg, 34 buyers, 399,000 ៛, closes 15:00. SO-0032 Cucumber and pumpkin, Battambang, open: 90 of 160 kg, closes 16:00. SO-0030 ready: 31 of 41 collected. SO-0033 Long beans, draft, 40 kg. SO-0029 and SO-0027 completed |
| `day1-closed` | 28 Dec, 16:05 | SO-0031 closed: 212 kg, 52 buyers, 652,500 ៛. Sen Sok 29 orders and 121 packs. Wat Phnom 23 orders and 91 packs |
| `day2` | 29 Dec, 12:30 | SO-0032 ready at both points: 19 of 22, and 15 of 18. SO-0031 still waiting at both. Dara's order 0147 is partly ready |
| `day2-pickup` | 29 Dec, 13:40 | SO-0031 ready at Sen Sok, 12 of 29 collected. Order 0147 is fully ready: 8 packs, 22,300 ៛ |
| `day2-finish` | 29 Dec, 17:30 | SO-0031 at Sen Sok: 28 of 29 collected, 214,000 ៛ cash, 147,500 ៛ KHQR. Order 0136 Mealea is left: 4 packs, 10,000 ៛ |
| `empty` | 28 Dec, 08:00 | No items, sales or orders |

**Order 0147, Dara, Sen Sok**

| Sale | Goods | Amount |
|---|---|---|
| SO-0031 | Morning glory 2 kg, long beans 1 kg, cucumber 2 kg | 15,500 ៛ |
| SO-0032, with its own prices | Cucumber 1 kg at 2,600 ៛, pumpkin 2 kg at 2,100 ៛ | 6,800 ៛ |
| **Total** | **8 kg** | **22,300 ៛** |

[SHome]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-SHome
[Done]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-Done
[Create1]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-Create1
[Create2]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-Create2
[Check]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-Check
[Open]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-Open
[CloseTime]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-CloseTime
[Closed]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-Closed
[OrdersItem]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-OrdersItem
[OrdersBuyer]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-OrdersBuyer
[SortList]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-SortList
[Items]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-Items
[ItemAdd]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-ItemAdd
[ItemEdit]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-ItemEdit
[Delivery]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-Delivery
[DropHome]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-DropHome
[Progress]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-Progress
[Arrive]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-Arrive
[ArriveOk]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-ArriveOk
[Pickup]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-Pickup
[Handover]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-Handover
[HandoverKhqr]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-HandoverKhqr
[Finish]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-Finish
[Account]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-Account
[DropAccount]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-DropAccount
[BSignIn]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BSignIn
[BSales]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BSales
[BSalesBasket]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BSalesBasket
[BNoSales]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BNoSales
[BShop]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BShop
[BShop2]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BShop2
[BSoldOut]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BSoldOut
[BClosed]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BClosed
[BBasket]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BBasket
[BQuantity]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BQuantity
[BRemove]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BRemove
[BEmpty]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BEmpty
[BErrors]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BErrors
[BRanOut]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BRanOut
[BSaleShut]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BSaleShut
[BPlaced]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BPlaced
[BPart]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BPart
[BReady]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BReady
[BDone]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BDone
[BCode]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BCode
[BNotReady]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BNotReady
[BOrders]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BOrders
[BMenu]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BMenu
[BProfile]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BProfile
[BChannel]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BChannel
[BBot]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BBot
[BBotPaid]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BBotPaid
[BInTelegram]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BInTelegram
