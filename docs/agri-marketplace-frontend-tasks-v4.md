# Frontend tasks V4: pay first

| | |
|---|---|
| **Date** | 31 December 2026 |
| **For** | Frontend developers, including juniors |
| **Based on** | `agri-marketplace-prd-v4.md`, `agri-marketplace-srs-v4.md`, `agri-marketplace-backend-changes-v4.md`, the [canvas](https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM) and the current code |
| **Total** | 17 tasks. 1 more waits for the backend |

This list has **only the work for V4**. The rules for every task, the mobile rules, permissions, and how to hand over a branch are in `agri-marketplace-frontend-tasks.md`, sections 1 to 4. They have not changed.

**Contents:** [1 What changes](#1-what-changes) · [2 How to work](#2-how-to-work) · [3 Step 1](#3-step-1-the-base) · [4 Step 2, buyer](#4-step-2-buyer-app) · [5 Step 2, staff](#5-step-2-staff-app) · [6 Step 3](#6-step-3-whole-app-checks) · [7 Waiting](#7-waiting-on-others) · [8 Task board](#8-task-board)

---

## 1. What changes

| Built for V3 | V4 |
|---|---|
| BUYER-4, 5: basket with "Order 22,300 ៛" and "Pay on pickup" | One button: "Pay 22,300 ៛ by KHQR". The basket stays until the money has arrived |
| — | New screens: Pay by KHQR, and Payment time over |
| BUYER-6: Ordered, Ready for pickup, Paid | Paid, Ready for pickup, Collected |
| BUYER-8: "pay on pickup 22,300 ៛" | "paid 22,300 ៛" |
| BUYER-7, 10: not built yet | Built here for the first time, with the new texts |
| STAFF-7, 9, 10: value of the orders | Money that was paid, and "not final yet" |
| STAFF-17, 18: amounts, "Already paid" | Packs only, and a red "This code was already used" |
| STAFF-19: cash or KHQR | Count packs, one button |
| STAFF-20: money by cash and KHQR | Packs and orders only |

Not touched: items, creating a sale, delivery, Arrived, sorting, accounts, menu and profile.

> **Careful with the word `paid`.** In the V3 code it means "finished": paid and collected. In V4 it is the first status. Search for `"paid"` in every file you own, and decide for each one if it should now be `"collected"`.

## 2. How to work

- **All V4 work goes to the branch `v4`, not to `main`.** `main` keeps working with V3 and with the real API of today. When everything is done and the backend is ready, `v4` goes to `main` in one pull request.
- Start each task from the newest `v4`. Hand over with the link from the task board, which already compares with `v4`.
- **Step 1 first, in order, by one person.** After V4-3 some screens and their tests are red. That is expected, and step 2 repairs them.
- **Step 2 can run side by side.** No two tasks own the same file.
- English first. Use the Khmer from the canvas where this list gives it. Everything else goes on `khmer-to-do.md`.

```bash
git switch v4 && git pull
git switch -c v4-7-pay-screen
# work
git fetch origin && git merge origin/v4
pnpm lint && pnpm typecheck && pnpm test
git push -u origin v4-7-pay-screen
```

---

## 3. Step 1: the base

#### V4-1 · New contract · M

- **Branch:** `v4-1-contract`
- **Own:** `packages/api/src/`
- **Needs:** nothing

**Build**

- Change `contract.ts` to the types of `agri-marketplace-backend-changes-v4.md`. Remove `PaymentMethod`, `Money`, `AMOUNT_CHANGED` and `ALREADY_PAID`.
- `staff.handover(pointId, orderNumber, { partIds }, key)`.
- `check-backend` will report many differences with the real API until the backend is ready. Print them under a heading "Waiting for V4", so that a new difference is still seen.

**Done when:** `packages/api` has no type errors and its tests pass. The apps have errors now. That is the list of what step 1 and 2 must repair.

#### V4-2 · Statuses, words and actions · S

- **Branch:** `v4-2-statuses`
- **Own:** `packages/ui/src/StatusChip.tsx`, the `status.*` and `pickupResult.*` texts in `packages/shared`, `apps/*/src/access/actions.ts`, `packages/access/src/*.test.ts`
- **Needs:** V4-1

**Build**

| Status | English | Khmer | Colour |
|---|---|---|---|
| `awaiting_payment` | Waiting for payment | រង់ចាំបង់ប្រាក់ | Yellow |
| `expired` | Payment time over | អស់ពេលបង់ប្រាក់ | Grey |
| `paid` | Paid | បានបង់ប្រាក់ | Blue |
| `partly_ready` | Partly ready | as today | Green |
| `ready_for_pickup` | Ready for pickup | អាចមកយកបាន | Green |
| `collected`, for buyers | Collected | បានទទួលទំនិញ | Grey |
| `collected`, for staff | Handed over | បានប្រគល់ | Green |

- `pickupResult.ALREADY_COLLECTED`: "This code was already used", «កូដនេះប្រើរួចហើយ».
- Buyer action `order.pay`: signed in, order `awaiting_payment`. `order.place` stays and means the pay button in the basket. `pickup.handover` stays, without cash and KHQR.

**Done when:** the gallery shows every status, and a missing one is a type error.

#### V4-3 · Mock server: paying · L

- **Branch:** `v4-3-mock-paying`
- **Own:** `apps/mock-api/src/state.ts`, `fixtures.ts`, `fixtureOrders.ts`, `routes/buyer-orders.ts`, `routes/control.ts`, `views/buyer.ts` and their tests
- **Needs:** V4-1

**Build**, as in SRS 8.2 and 8.2a

- `POST /buyer/orders` holds the kg and answers `awaiting_payment` with `payment`. One waiting order for each buyer. `ORDER_PAID` when the earlier one was paid.
- After 10 minutes on the mock's clock: one last check, then `expired`, and the kg are free again.
- `qr` is a text that **no bank can read as a payment**: `TEST-KHQR-0147-22300`. The screen says that it is a test code.
- `deepLink` opens a small page of the mock, "Test bank", with the amount and one button "Pay". So a whole purchase can be tried on one phone.
- New controls:

| Control | Does |
|---|---|
| `POST /__mock/pay { "orderNumber": "0147" }` | The payment arrives |
| `POST /__mock/pay { "orderNumber": "0147", "case": "twice" }` | It arrives a second time |
| `POST /__mock/expire { "orderNumber": "0147" }` | The 10 minutes are over. `pay` after this is a late payment |

- Every scenario has its orders in the new statuses: `day1` paid, `day2-pickup` paid and collected. New scenario `paying`: order 0147 waits for payment.

**Done when**

- Two buyers cannot hold the same kg, and an expired hold gives it back.
- Paid late works with goods left, and gives `needs_help` in the state without.
- The same key twice gives one order.

#### V4-4 · Mock server: staff side · M

- **Branch:** `v4-4-mock-staff`
- **Own:** `apps/mock-api/src/routes/{pickup,deliveries,sales,exports}.ts`, `views/{pickup,deliveries,sales}.ts`, `exports/table.ts` and their tests
- **Needs:** V4-3

**Build**, as in SRS 8.3 and 8.5

- Only paid orders in every list, total and file.
- `final` on a sale. Deliveries appear when it is true. `/__mock/close-sale` keeps waiting orders alive for the rest of their time.
- Handover with `partIds`. `PARTS_CHANGED`, and `ALREADY_COLLECTED` with time, name and packs.
- No money in the pickup list, the summary and finish.

**Done when:** order 0147 can be collected in two steps when its sales arrive at different times, with one payment.

#### V4-5 · Data hooks · M

- **Branch:** `v4-5-data-hooks`
- **Own:** `apps/buyer/src/queries/orders.ts`, `placeOrder.ts` and `live.ts`, `apps/staff/src/queries/pickup.ts`, and their tests, `apps/*/src/shell/pageAccess.test.ts`
- **Needs:** V4-1, V4-3, V4-4

**Build**

- `useOrder(number)` asks every 3 seconds while the status is `awaiting_payment`, and at once when the app comes back to the front. After that every 15 seconds, as today.
- `usePlaceOrder()` keeps one key for one press. The same press again after a lost answer sends the same key. After `expired`, the next press gets a new key.
- `useHandover()` sends `partIds`. The rule for unanswered payments goes away together with the amount, but the key stays the same until there is an answer.

**Done when:** tests cover a lost answer, coming back from another app, and stopping the 3-second refresh once the order is paid or expired.

---

## 4. Step 2: buyer app

#### V4-6 · Basket: pay instead of order · M

- **Branch:** `v4-6-basket`
- **Screens:** [Basket][BBasket], [Change quantity][BQuantity], [Missing details][BErrors], [Goods ran out][BRanOut], [A sale closed][BSaleShut]
- **Own:** `features/basket/`, `features/checkout/`, `basketGoods.json`, `checkout.json`, `e2e/basket-goods.spec.ts`, `e2e/checkout.spec.ts`
- **Actions:** `order.place`

**Build**

- Remove the card "Pay on pickup, cash or KHQR" and the two notes below the phone number. The owner took them off the canvas. An error below a field stays.
- Button: "Pay 22,300 ៛ by KHQR", «បង់ប្រាក់ 22,300 ៛ តាមរយៈ KHQR».
- After success, open `/orders/0147/pay`. **Do not empty the basket.** Task V4-7 does that when the order is paid.
- Back from the pay screen shows the basket as it was. A new press pays for what is in the basket now.
- `ORDER_PAID`: the earlier order was paid after all. Empty the basket and open that order.
- `PAYMENT_UNAVAILABLE`: "We cannot make a KHQR code right now. Nothing was ordered. Try again in a moment."
- `BASKET_CHANGED` as today. **Never send again by itself.** The text says "pay again", not "order again".

**Done when**

- Losing the connection and pressing the button again holds the goods once.
- All cases of BUYER-5 still have a test.

#### V4-7 · Pay by KHQR, and time over · L

- **Branch:** `v4-7-pay-screen`
- **Screens:** [Pay by KHQR][BPay], [Payment time over][BExpired]
- **Own:** `features/pay/`, `app/(buyer)/orders/[number]/pay/page.tsx`, `pay.json` (add it to `locales/*/index.ts`), `e2e/pay.spec.ts`
- **Actions:** `order.pay`

| Text | English | Khmer |
|---|---|---|
| Title | Pay by KHQR | បង់ប្រាក់តាម KHQR |
| Above the amount | Amount to pay | ប្រាក់ត្រូវបង់ |
| Hold | We keep your goods for 10 minutes. | យើងរក្សាទុកទំនិញរយៈពេល 10 នាទី។ |
| Waiting | Waiting for your payment. This page changes by itself after you pay. | កំពុងរង់ចាំការបង់ប្រាក់។ ទំព័រនេះប្ដូរដោយខ្លួនឯង បន្ទាប់ពីអ្នកបង់រួច។ |
| Button | Open banking app | បើកកម្មវិធីធនាគារ |
| Time over | Payment time is over | អស់ពេលបង់ប្រាក់ហើយ |
| Time over, text | We did not receive a payment, so the goods are on sale again. The goods you chose are still in your basket. | យើងមិនបានទទួលការបង់ប្រាក់ទេ ដូច្នេះទំនិញត្រូវបានដាក់លក់វិញ។ ទំនិញដែលអ្នកបានជ្រើស នៅក្នុងកន្ត្រកដដែល។ |
| Buttons | Back to basket, See all sales | ត្រឡប់ទៅកន្ត្រក, មើលការលក់ទាំងអស់ |

**Build**

- Large amount, the KHQR code, "0147, 8 kg", and the time left as `9:59`. Black on white, at least 240 px, with a white edge.
- The status decides what shows: `awaiting_payment` the code, `expired` the time-over screen, `paid` goes to the order with `?paid=1` without letting Back return here.
- When the order becomes paid, empty the basket. Only take out what this order holds, because the buyer may have added goods in the meantime.
- The time comes from `expiresAt` and `useNow()`. At `0:00` show "Checking your payment..." until the server says `paid` or `expired`. Never show time over on the phone's own decision.
- "Open banking app" uses `deepLink` through Telegram's `openLink`. No link, no button. There is no button to save the picture.
- With the mock, a red line says: "Test code. Do not pay." «QR សាកល្បង សូមកុំបង់ប្រាក់». Never show it with the real API.
- A lost connection shows the offline bar and keeps the code on screen, because the buyer can still pay.

**Done when**

- Tests cover: paid while the page is open, paid while the app is in the background, time over, paid in the last second, reload in the middle, and opening the page of a finished order.
- "Paid" never shows before the server says so.
- A screenshot of the code can be decoded, and it is exactly the text in `payment.qr`.

#### V4-8 · Order page: paid, ready, collected · M

- **Branch:** `v4-8-order-page`
- **Screens:** [Paid][BPlaced], [Partly ready][BPart], [Ready][BReady], [Collected][BDone]
- **Own:** `features/order/`, `order.json`, `e2e/order.spec.ts`
- **Actions:** `order.view`, `order.pickupCode`

**Build**

- Steps: Paid with the time and "by KHQR", Ready for pickup, Collected with "Show your code at pickup" until it is done.
- `?paid=1` shows the heading "Payment received", «បានទទួលប្រាក់», with "Paid 22,300 ៛".
- Partly ready: "Ready now: 3 of 8 kg". The note says that the buyer can collect that part first, or wait for all of it.
- `awaiting_payment` and `expired` go to the pay screen.
- Remove the texts of "You already placed this order at". The pay screen makes them unnecessary.

**Done when:** one test for each value of `OrderStatus`, and for each mix of parts in SRS 7.3.

#### V4-9 · Pickup code · S

- **Branch:** `v4-9-pickup-code`
- **Screens:** [Pickup code][BCode], [Not ready yet][BNotReady]
- **Own:** `features/pickup/`, `pickup.json`, `e2e/pickup.spec.ts`
- **Actions:** `order.pickupCode`

**Build**, as BUYER-7 of the old list, with these changes

- Instead of the amount to pay: "Already paid", "Nothing more to pay", and the amount. «បានបង់ប្រាក់រួចហើយ», «មិនបាច់បង់ទៀតទេ».
- Changes to "Collected" by itself when staff hand over.
- Below the code: "Show this code to staff". It must not look like the KHQR screen.

**Done when**

- The staff app's scanner reads the code from another phone.
- The screen still works in flight mode after it was opened once.

#### V4-10 · My orders · S

- **Branch:** `v4-10-my-orders`
- **Screen:** [My orders][BOrders]
- **Own:** `features/orders/`, `ordersList.json`, `e2e/orders-list.spec.ts`
- **Actions:** `order.view`

**Build**

- "8 kg, paid 22,300 ៛" for current orders. `collected` and `past` are under Past. **`paid` moves to Current.**
- An order that waits for payment stands first, with the time left, and opens the pay screen. This is not drawn on the canvas.

**Done when:** a waiting order goes away from the list by itself when its time is over.

#### V4-11 · Small edits from the canvas · S

- **Branch:** `v4-11-canvas-edits`
- **Screens:** [Sign in][BSignIn], [Open sales][BSales], [Closed sale][BClosed]
- **Own:** `features/session/`, `features/sales/`, `session.json`, `salesList.json`, `e2e/session.spec.ts`, `e2e/sales-list.spec.ts`

**Build**, as the owner changed them on 31 December

- Sign in, Khmer: heading «បន្លែធម្មជាតិពីសហគមន៍», and the two lines below it as on the canvas. English: "Natural vegetables from the community".
- The pickup day on a sale card is written `29/12/2026`, in both languages. Only on this card. Other screens keep "Tuesday 29 December".

**Done when:** both screens match the canvas side by side at 390 px.

#### V4-12 · Demo channel, bot and panel · M

- **Branch:** `v4-12-demo`
- **Screens:** [Channel][BChannel], [Paid message][BBotPaid], [Ready message][BBot]
- **Own:** `features/demo/`, `src/app/demo/**`, `demo.json`, `e2e/demo.spec.ts`

**Build**, as BUYER-10 of the old list, with these changes

- Two messages: Paid, right after the payment, and Ready for pickup. None at the handover.
- The panel has: payment arrives, time is over, close a sale, sell out an item, goods arrive, hand over, load a scenario, reset.

**Done when:** a demo runs from the post to Collected on one phone, and the production build has no `/demo` pages.

---

## 5. Step 2: staff app

#### V4-13 · Sale screens: paid and final · M

- **Branch:** `v4-13-sale-screens`
- **Screens:** [Open sale][Open], [Change closing time][CloseTime], [Closed sale][Closed], [By buyer][OrdersBuyer]
- **Own:** `features/sale-open/`, `features/sale-closed/`, `features/closing/`, `features/orders/`, their language files and e2e tests
- **Actions:** as today

**Build**

- Below the money: "Paid by KHQR", «បានបង់តាម KHQR». On a closed sale: "Buyers have already paid by KHQR."
- By buyer: "Sen Sok, paid at 11:40".
- **Not final yet:** while a closed sale has `final: false`, show a note above the totals: "Some buyers are still paying. The total is final in a few minutes." The files can be downloaded and say the same inside. The note goes away by itself. Not drawn on the canvas.
- "Sort by buyer" and the drop-off points show when `final` is true.

**Done when:** a sale that closes while a buyer is paying goes from "not final" to final without a reload, with the right kg.

#### V4-14 · Pickup list and used codes · M

- **Branch:** `v4-14-pickup-list`
- **Screens:** [Pickup list][Pickup], [Code already used][HandoverUsed]
- **Own:** `features/pickup/`, `features/scan/`, `pickup.json`, `scan.json`, `e2e/pickup.spec.ts`, `e2e/scan.spec.ts`
- **Actions:** `pickup.list`, `pickup.scan`

**Build**

- Rows show "5 packs", without amounts. Done ones have the chip "Handed over".
- **A used code is a screen of its own, not a line in the sheet**, because it stops goods from being given twice. Red bar "This code was already used" with number and name. Then the time, who handed over, and the packs. Then "Do not hand over the goods again."
- Buttons: "Scan another code" first, "Back to the list" second.

**Done when:** scanning the same code twice shows the red screen the second time, also on another staff phone.

#### V4-15 · Count and hand over · M

- **Branch:** `v4-15-handover`
- **Screen:** [Count and hand over][Handover]
- **Own:** `features/handover/`, `handover.json`, `e2e/handover.spec.ts`
- **Actions:** `pickup.scan`, `pickup.handover`

**Build**

- Large: "8 packs", with "Packs to hand over" above and "From 2 sales, already paid" below. Then the goods by sale, with the packs of each sale.
- Remove cash, KHQR, the amounts and the disabled button. One button: "Handed over", «ប្រគល់រួច».
- Above it: "Count all packs before you press «Handed over»."
- Goods that have not arrived stay below in grey: "Not here yet. Already paid."
- After success, back to the list with "0147 handed over, 8 packs".

| Code | What to do |
|---|---|
| `PARTS_CHANGED` | Load again, highlight the new number of packs, and ask staff to count again |
| `ALREADY_COLLECTED` | The red screen of V4-14 |
| No connection | "Not saved yet. Do not hand over the goods." with "Try again" |

**Done when**

- Sample order 0147 shows 8 packs from two sales.
- Trying again after losing the connection records one handover.

#### V4-16 · Finish pickup · S

- **Branch:** `v4-16-finish`
- **Screen:** [Finish pickup][Finish]
- **Own:** `features/finish/`, `finish.json`, `e2e/finish.spec.ts`
- **Actions:** `pickup.finish`

**Build**

- Remove the money card. Orders left show "4 packs, already paid" with the call button.
- The warning stays: orders left are saved as "Not collected". What happens with their money is PRD open question 1. Do not promise anything in the text.

**Done when:** no amount and no payment method is left anywhere in the drop-off screens.

---

## 6. Step 3: whole-app checks

#### V4-17 · Full cycle in both apps · L

- **Branch:** `v4-17-full-cycle`
- **Own:** `e2e/full-cycle.spec.ts` at the root, `apps/staff/e2e/pickup-day.spec.ts`, `apps/buyer/e2e/full-buy.spec.ts`

This is QA-2 with the new flow. One test drives both apps against the same mock:

1. The distributor creates and opens two sales.
2. One buyer orders from both and pays. Another one never pays.
3. The sales close. The total waits for the last hold, then becomes final without the unpaid order.
4. One sale arrives. The buyer collects that part.
5. The other arrives. The buyer collects the rest.
6. Staff scan the same code again and see the red screen.
7. Both points finish, and the sales are completed.

**Done when:** it passes 20 times in a row.

**QA-1, 3, 4, 5 and 6** stay as in the old list. In QA-4, test the lost connection for: starting to pay, waiting for the payment, arrive, handover, finish and publish.

---

## 7. Waiting on others

| Task | Waiting for | Work once it arrives |
|---|---|---|
| V4-18 · Connect the real payment | The backend's V4 endpoints and test access to the payment system | Run `pnpm check-backend`, pay 100 ៛ from two bank apps on two phones, and try the button "Open banking app" inside Telegram. Then QA-3 again |
| `v4` to `main` | V4-18, and the answers to PRD questions 1 to 5 | One pull request, released on the same day as the backend |

**Choices made here that the canvas does not show.** Tell the team if any of them is wrong:

| Task | Choice |
|---|---|
| V4-7 | "Checking your payment..." at 0:00, before the time-over screen |
| V4-10 | An unpaid order stands first in My orders until its time is over |
| V4-13 | The note "Some buyers are still paying" on a closed sale |
| V4-15 | How goods that have not arrived look on the handover screen |

---

## 8. Task board

Sambat ticks a task after merging it into `v4`.

| Done | Task | Name | Size | Needs | Branch | Pull request |
|:-:|---|---|:-:|---|---|---|
| ☐ | V4-1 | New contract | M | — | `v4-1-contract` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/v4...v4-1-contract?quick_pull=1&title=V4-1%3A%20New%20contract) |
| ☐ | V4-2 | Statuses, words and actions | S | V4-1 | `v4-2-statuses` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/v4...v4-2-statuses?quick_pull=1&title=V4-2%3A%20Statuses%2C%20words%20and%20actions) |
| ☐ | V4-3 | Mock server: paying | L | V4-1 | `v4-3-mock-paying` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/v4...v4-3-mock-paying?quick_pull=1&title=V4-3%3A%20Mock%20server%3A%20paying) |
| ☐ | V4-4 | Mock server: staff side | M | V4-3 | `v4-4-mock-staff` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/v4...v4-4-mock-staff?quick_pull=1&title=V4-4%3A%20Mock%20server%3A%20staff%20side) |
| ☐ | V4-5 | Data hooks | M | V4-1, V4-3, V4-4 | `v4-5-data-hooks` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/v4...v4-5-data-hooks?quick_pull=1&title=V4-5%3A%20Data%20hooks) |
| ☐ | V4-6 | Basket: pay instead of order | M | Step 1 | `v4-6-basket` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/v4...v4-6-basket?quick_pull=1&title=V4-6%3A%20Basket%3A%20pay%20instead%20of%20order) |
| ☐ | V4-7 | Pay by KHQR, and time over | L | Step 1 | `v4-7-pay-screen` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/v4...v4-7-pay-screen?quick_pull=1&title=V4-7%3A%20Pay%20by%20KHQR%2C%20and%20time%20over) |
| ☐ | V4-8 | Order page: paid, ready, collected | M | Step 1 | `v4-8-order-page` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/v4...v4-8-order-page?quick_pull=1&title=V4-8%3A%20Order%20page%3A%20paid%2C%20ready%2C%20collected) |
| ☐ | V4-9 | Pickup code | S | Step 1 | `v4-9-pickup-code` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/v4...v4-9-pickup-code?quick_pull=1&title=V4-9%3A%20Pickup%20code) |
| ☐ | V4-10 | My orders | S | Step 1 | `v4-10-my-orders` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/v4...v4-10-my-orders?quick_pull=1&title=V4-10%3A%20My%20orders) |
| ☐ | V4-11 | Small edits from the canvas | S | Step 1 | `v4-11-canvas-edits` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/v4...v4-11-canvas-edits?quick_pull=1&title=V4-11%3A%20Small%20edits%20from%20the%20canvas) |
| ☐ | V4-12 | Demo channel, bot and panel | M | Step 1 | `v4-12-demo` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/v4...v4-12-demo?quick_pull=1&title=V4-12%3A%20Demo%20channel%2C%20bot%20and%20panel) |
| ☐ | V4-13 | Sale screens: paid and final | M | Step 1 | `v4-13-sale-screens` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/v4...v4-13-sale-screens?quick_pull=1&title=V4-13%3A%20Sale%20screens%3A%20paid%20and%20final) |
| ☐ | V4-14 | Pickup list and used codes | M | Step 1 | `v4-14-pickup-list` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/v4...v4-14-pickup-list?quick_pull=1&title=V4-14%3A%20Pickup%20list%20and%20used%20codes) |
| ☐ | V4-15 | Count and hand over | M | Step 1 | `v4-15-handover` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/v4...v4-15-handover?quick_pull=1&title=V4-15%3A%20Count%20and%20hand%20over) |
| ☐ | V4-16 | Finish pickup | S | Step 1 | `v4-16-finish` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/v4...v4-16-finish?quick_pull=1&title=V4-16%3A%20Finish%20pickup) |
| ☐ | V4-17 | Full cycle in both apps | L | Step 2 | `v4-17-full-cycle` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/v4...v4-17-full-cycle?quick_pull=1&title=V4-17%3A%20Full%20cycle%20in%20both%20apps) |
| ☐ | V4-18 | Connect the real payment | M | Backend | `v4-18-real-payment` | [Create PR](https://github.com/Ratanaksambat19/agri-market/compare/v4...v4-18-real-payment?quick_pull=1&title=V4-18%3A%20Connect%20the%20real%20payment) |

[BBasket]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BBasket
[BBot]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BBot
[BBotPaid]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BBotPaid
[BChannel]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BChannel
[BClosed]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BClosed
[BCode]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BCode
[BDone]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BDone
[BErrors]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BErrors
[BExpired]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BExpired
[BNotReady]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BNotReady
[BOrders]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BOrders
[BPart]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BPart
[BPay]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BPay
[BPlaced]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BPlaced
[BQuantity]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BQuantity
[BRanOut]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BRanOut
[BReady]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BReady
[BSaleShut]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BSaleShut
[BSales]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BSales
[BSignIn]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BSignIn
[CloseTime]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-CloseTime
[Closed]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-Closed
[Finish]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-Finish
[Handover]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-Handover
[HandoverUsed]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-HandoverUsed
[Open]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-Open
[OrdersBuyer]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-OrdersBuyer
[Pickup]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-Pickup
