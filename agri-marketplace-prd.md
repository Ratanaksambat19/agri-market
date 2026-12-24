# PRD: Agri marketplace (V2, sell orders)

| | |
|---|---|
| **Status** | Draft for team review |
| **Date** | 23 December 2026 |
| **Design source** | [Agri marketplace V2: sell orders](https://claude.ai/artifact/8tKRaNeERJYrvjfNRrFMWv) (private canvas, open to the owner until shared) |
| **Process source** | ដំណើការសង្ខេប.pdf (community vegetable ordering, 2-day cycle) |
| **Owner** | [Name] |

## How to read this document

Every requirement has an ID, such as `SO-3`, so tasks can point back to it. Each one also has a tag that says how settled it is:

| Tag | Meaning |
|---|---|
| **[C]** Confirmed | Stated directly by the product owner, or in the process source |
| **[D]** Design | Drawn in V2 but not separately confirmed |
| **[P]** Proposed | Not in the design. Added here because the build needs a rule. Agree it before building |

Open questions are in [section 15](#15-open-questions). Each has a suggested default, so work can start before every answer is in.

---

## 1. Summary

Province branches collect goods from community farmers and sell them to buyers in Phnom Penh. The province creates a **sell order**, a Phnom Penh reviewer opens it, and it posts to a Telegram channel. Buyers order and pay by KHQR in a Telegram mini service, then collect their goods from a drop-off point the next day.

Each sell order runs for two days. Many can run at the same time, from different provinces.

There are two products to build:

1. **Staff app** (mobile): used by province and Phnom Penh staff. One app, with tabs that depend on each person's permissions.
2. **Buyer mini service** (Telegram): used by buyers to browse, order, pay and show a pickup code. A Telegram channel and a bot support it.

## 2. Goals and non-goals

### Goals

- Let a province sell any mix of community goods without building a new process each time.
- Give the province a clear paid total, by product and by buyer, so the community harvests the right amount.
- Stop overselling: buyers can never pay for more than is available.
- Give every package one buyer, one order number and one drop-off point from payment to pickup.
- Tell each buyer personally when their order is ready.
- Support more provinces, staff and sell orders without changing the design.

### Non-goals

| Not included | Reason |
|---|---|
| Refunds and compensation | Handled outside the platform **[C]** |
| Cancelling a sell order after a buyer has paid | Not allowed **[C]** |
| Per-product approval status | The branches talk outside the platform **[C]** |
| Screens for creating staff accounts | IT staff create accounts **[C]** |
| An app for farmers | The province enters community goods **[D]** |
| Home delivery | Buyers pick up themselves **[C]** |
| One basket across several sell orders | One sell order at a time **[C]** |

### Success measures

No targets have been set. Suggested measures to agree with the team **[P]**:

- Share of offered kg that is sold
- Share of paid orders collected
- Difference between ordered kg and received kg (GRN)
- Time from "Send for review" to "Open"
- Share of ready messages delivered

## 3. Users and roles

Roles describe what people do. The system stores **permissions**, not roles, and one person can hold several (section 5).

| Role | Where | Main job |
|---|---|---|
| Community farmer | Outside the app | Sends a goods list, harvests, brings goods to the province |
| Province staff | Staff app | Manages products, creates sell orders, receives, packs and sends |
| Phnom Penh reviewer | Staff app | Reviews assigned sell orders, sets closing time, opens them |
| Drop-off point staff | Staff app | Confirms arrival, marks goods ready, hands orders over |
| Buyer | Telegram | Orders, pays and picks up |
| IT staff | Outside the app | Creates accounts and sets permissions |

## 4. Core concepts and wording

Use these words in the interface, in code comments and in tasks.

| Term | Meaning |
|---|---|
| **Sell order** | A province's offer of one or more products, with its own number, reviewer and 2-day schedule. Buyers see it as a "sale" |
| **Order** | One buyer's paid purchase from one sell order |
| **Package** | The packed goods for one order. One order has one package **[D]** |
| **Selling day** | Day 1, when buyers order |
| **Pickup day** | Day 2, always the day after the selling day **[D]** |
| **Drop-off point** | A place in Phnom Penh where buyers collect. There are two today **[C]** |
| **GRN** | Goods received note: what actually arrived from each community |
| **Delivery Note** | What the province sends to Phnom Penh, by drop-off point |
| **Mini service** | The buyer web app opened inside Telegram |

### Schedule of one sell order

| Time | What happens | Enforced by the system? |
|---|---|---|
| Day 1, 07:00 | Community sends its goods list | No |
| Day 1, morning | Province creates the sell order, reviewer opens it | No |
| Day 1, from opening to 15:00 | Buyers order and pay | **Yes.** 15:00 is the default and can be adjusted **[C]**, by the reviewer **[D]** |
| Day 1, after closing | Province shares the total, community harvests and packs in 1 kg bags | No |
| Day 2, by 10:00 | Community brings goods to the province | No |
| Day 2, 10:00 to 11:00 | Province records the GRN and packs | Only that receiving starts after closing **[D]** |
| Day 2, 11:00 | Province sends goods to Phnom Penh | No |
| Day 2, on arrival | Drop-off staff confirm, mark ready and hand over | Steps must happen in this order **[C]** |

---

## 5. Accounts and permissions

### AUTH-1 Staff accounts **[C]**
IT staff create each account. Every staff member, including each Phnom Penh staff member, has their own account.

Screens: [Province sign-in](https://claude.ai/artifact/8tKRaNeERJYrvjfNRrFMWv#artboard-StaffSignIn), [Phnom Penh sign-in](https://claude.ai/artifact/8tKRaNeERJYrvjfNRrFMWv#artboard-RSignIn)

- Staff sign in with a username and password.
- There is no self-registration in the app.
- The sign-in screen tells people to contact IT staff if they cannot sign in.

### AUTH-2 Permission list **[C]** (names and keys **[P]**)
Each account holds an array of permissions. Each permission applies to a scope.

| Permission | Suggested key | Allows | Scope | Tab shown |
|---|---|---|---|---|
| Manage products | `product.manage` | Add products, change price and usual quantity | One province | Products |
| Create sell orders | `sell_order.create` | Choose goods, assign a reviewer, send for review | One province | Sell orders |
| View and export orders | `order.view` | See orders by product and by buyer, export | One province | Sell orders |
| Receive and pack | `sell_order.fulfil` | Record the GRN, pack, send with a Delivery Note | One province | Sell orders |
| Review sell orders | `sell_order.review` | Set closing time, confirm and open, pass to a colleague | Sell orders assigned to them | To review, Opened |
| Confirm arrival and ready | `dropoff.receive` | Count packages, mark ready for pickup | One or more drop-off points | Drop-off |
| Hand over orders | `dropoff.collect` | Scan pickup codes, mark collected, finish pickup | One or more drop-off points | Drop-off |

Suggested shape:

```json
{
  "permissions": [
    { "key": "sell_order.review" },
    { "key": "dropoff.receive", "dropoffPointIds": ["dp_1", "dp_2"] },
    { "key": "dropoff.collect", "dropoffPointIds": ["dp_1", "dp_2"] }
  ]
}
```

**Acceptance criteria**
- The server checks permission and scope on every request. Hiding a tab is not enough.
- The app shows only the tabs the person needs, plus Account.
- A person with several permissions sees all their tabs in one app.
- A person with several drop-off points can switch between them.
- A province staff member never sees another province's sell orders, orders or buyers.

### AUTH-3 Account screen **[D]**
Screens: [Province](https://claude.ai/artifact/8tKRaNeERJYrvjfNRrFMWv#artboard-PAccount), [Reviewer](https://claude.ai/artifact/8tKRaNeERJYrvjfNRrFMWv#artboard-RAccount), [Drop-off point](https://claude.ai/artifact/8tKRaNeERJYrvjfNRrFMWv#artboard-DAccount), [Several permissions](https://claude.ai/artifact/8tKRaNeERJYrvjfNRrFMWv#artboard-MAccount)

Shows name, branch, username, a "What you can do" list with each scope, and Sign out.

### AUTH-4 Action history **[D]**
The account screen promises that every action is saved under the person's name. Record who, what, when, and the old and new values for:

- every status change
- quantity, availability, price and closing-time changes
- reviewer changes
- GRN values, package counts and collection marks, including undo

---

## 6. Status model

Design: [Sell order flow](https://claude.ai/artifact/8tKRaNeERJYrvjfNRrFMWv#artboard-Main), [Statuses and wording](https://claude.ai/artifact/8tKRaNeERJYrvjfNRrFMWv#artboard-Statuses)

### 6.1 Sell order statuses

| # | Status | Suggested value | Meaning | Who moves it on | Button |
|---|---|---|---|---|---|
| 1 | Draft | `draft` | The province is preparing it | Province staff | Send for review |
| 2 | Waiting for review | `waiting_review` | The assigned reviewer checks it | Reviewer | Confirm and open order |
| 3 | Open | `open` | Buyers can order and pay | System, at closing time | None |
| 4 | Closed | `closed` | No more orders, the total is final | Province staff | Receive from community (GRN) |
| 5 | Packing | `packing` | Goods are in and being packed | Province staff | Send to Phnom Penh |
| 6 | On the way | `on_the_way` | Packages have left the province | Drop-off staff | Confirm arrival |
| 7 | Arrived | `arrived` | Packages are counted at the point | Drop-off staff | Mark ready for pickup |
| 8 | Ready for pickup | `ready_for_pickup` | Buyers at that point have been messaged | Drop-off staff | Mark collected, then Finish pickup |
| 9 | Completed | `completed` | Every drop-off point has finished | System | None |

### 6.2 Transition rules

| From → to | Conditions | What the system does |
|---|---|---|
| Draft → Waiting for review | At least one product with quantity above 0, a name, a selling day and a reviewer | Notifies the reviewer **[P]** |
| Waiting for review → Open | Done by the assigned reviewer. Closing time is in the future | Locks products, prices and quantities. Posts to Telegram. Opens the sale in the mini service |
| Open → Closed | Closing time is reached | Stops new orders. The total is final once the last payment holds end (EC-5) |
| Closed → Packing | GRN is confirmed | Saves the GRN. Creates the packing list |
| Packing → On the way | Delivery Note is sent | Shows the Delivery Note to both drop-off points |
| On the way → Arrived | Drop-off staff confirm the package count | Saves the count. **Does not message buyers** **[C]** |
| Arrived → Ready for pickup | Drop-off staff mark the whole point ready | Messages every buyer at that point, one by one **[C]** |
| Ready for pickup → Completed | All drop-off points have finished pickup | Moves the sell order to Completed |

- Statuses only move forward. There is no cancel action anywhere in the design.
- A sell order cannot be cancelled once any buyer has paid **[C]**.

### 6.3 Status per drop-off point

On the way, Arrived, Ready for pickup and Finished are tracked **separately for each drop-off point** **[D]**. Point 1 can be ready while point 2 is still waiting.

Rules for the sell order's overall status **[P]**:
- It shows the status of the point that is furthest behind.
- A point with no packages is skipped.

### 6.4 Buyer order statuses

| Buyer sees | Suggested value | When |
|---|---|---|
| (Payment screen) | `pending_payment` | Order created, goods held |
| (Not shown) | `expired` | Not paid in time, goods released **[P]** |
| Paid | `paid` | Payment confirmed, until packing starts |
| Being packed | `packing` | Sell order is Packing |
| On the way | `on_the_way` | Sell order is On the way, or the point is Arrived |
| Ready for pickup | `ready_for_pickup` | The buyer's point is marked ready |
| Collected | `collected` | Staff mark it collected |
| Not collected | `not_collected` | Still uncollected when the point finishes pickup |

---

## 7. Staff app: province

### PROD-1 Product list **[D]**
Screen: [Products](https://claude.ai/artifact/8tKRaNeERJYrvjfNRrFMWv#artboard-PProducts)

- Shows photo, name, price per kg, usual quantity, product code and community.
- Search filters the list by product name as the person types.
- An empty search result shows "No products match your search."
- The "+" button opens New product. Tapping a product opens it for editing.

### PROD-2 Add or edit a product **[C]** (community field **[D]**)
Screen: [Add product](https://claude.ai/artifact/8tKRaNeERJYrvjfNRrFMWv#artboard-PAdd)

| Field | Rule |
|---|---|
| Photo | Image upload. Limits to agree |
| Product name | Required |
| Community | Required |
| Usual quantity (kg) | Whole number. Pre-fills new sell orders |
| Price per kg (៛) | Whole riel, above 0 |
| Product code | Created automatically, such as `VEG-001`. Cannot be edited |

- "Save and add another" saves and opens an empty form.
- Changing a product later does not change sell orders already sent or opened **[P]**.

### SO-1 Sell order list **[D]**
Screens: [Sell orders](https://claude.ai/artifact/8tKRaNeERJYrvjfNRrFMWv#artboard-PList), [none yet](https://claude.ai/artifact/8tKRaNeERJYrvjfNRrFMWv#artboard-PEmpty)

- Lists the province's active sell orders with name, number, dates, status and one key fact.
- An open sell order shows kg ordered against kg offered, and its closing time.
- The history button at the top right opens completed sell orders **[C]**.
- With no sell orders, the screen offers "Create sell order" and "Add products first".

### SO-2 Create sell order, step 1: goods **[C]**
Screen: [Goods and quantity](https://claude.ai/artifact/8tKRaNeERJYrvjfNRrFMWv#artboard-PCreate1)

- Products appear as a **list with a search bar**, not a grid.
- Tapping a product selects it. Selection shows as a **highlighted border**, with no checkbox.
- Quantity is **typed as a number only**. There are no plus or minus buttons.
- Quantity starts at the product's usual quantity.
- Typing a quantity above 0 selects the product. Clearing it, or typing 0, deselects it **[D]**.
- The button shows a live count, such as "Next, 5 products, 300 kg".
- A sell order can mix products from several communities.
- Next is disabled until at least one product is selected **[P]**.

### SO-3 Create sell order, step 2: details **[C]**
Screen: [Details and reviewer](https://claude.ai/artifact/8tKRaNeERJYrvjfNRrFMWv#artboard-PCreate2)

- Fields: name buyers will see, selling day, reviewer.
- Pickup day is worked out as the next day and cannot be edited **[D]**.
- Only staff with `sell_order.review` are listed, with how many sell orders each has waiting **[D]**.
- One reviewer is required.
- Actions: "Send for review" and "Save as draft".
- The sell order gets a number, such as `SO-0024`.

### SO-4 Edit while waiting for review **[C]**
Screen: [Waiting for review](https://claude.ai/artifact/8tKRaNeERJYrvjfNRrFMWv#artboard-PWaiting)

- The province can change quantity and availability until the reviewer opens the sell order.
- The province can change the reviewer **[D]**.
- An unavailable product is left out when the sell order opens **[P]**.
- Once open, products, prices and quantities are locked **[P]**.
- If the province saves a change while the reviewer is looking at an older version, the reviewer must see the new version before confirming **[P]**.

### SO-5 Open sell order overview **[D]**
Screen: [Sell order open](https://claude.ai/artifact/8tKRaNeERJYrvjfNRrFMWv#artboard-POpen)

Shows status, closing time, kg ordered against offered, number of buyers, amount paid, buyers per drop-off point and the next steps.

### ORD-1 View orders **[C]**
Screens: [By product](https://claude.ai/artifact/8tKRaNeERJYrvjfNRrFMWv#artboard-POrders), [By buyer](https://claude.ai/artifact/8tKRaNeERJYrvjfNRrFMWv#artboard-PBuyers), [Closed](https://claude.ai/artifact/8tKRaNeERJYrvjfNRrFMWv#artboard-PClosed)

- **By product:** kg ordered against kg offered, for each product.
- **By buyer:** order number, buyer name, drop-off point, time paid and total kg.
- Paid orders reach the province directly, as they happen **[C]**.
- Only paid orders count towards the totals **[P]**.

### ORD-2 Export **[C]** (contents **[P]**)
Export Excel and Export PDF sit at the bottom of both tabs, and on each completed sell order.

- **Summary:** sell order number, name, dates, and kg and amount per product, grouped by community.
- **Orders:** order number, buyer, drop-off point, items, kg, amount and time paid.
- The file states whether the sell order was still open when exported.

### FUL-1 Receive from community (GRN) **[C]**
Screen: [Receive from community](https://claude.ai/artifact/8tKRaNeERJYrvjfNRrFMWv#artboard-PReceive)

- The button is locked until orders close, and says when it unlocks **[D]**.
- Goods are grouped by community, and each community shows "Received" or "Not yet" **[D]**.
- For each product, staff see kg ordered and enter kg received.
- One optional note covers short or damaged goods.
- "Confirm received and create GRN" saves the GRN and moves the sell order to Packing.
- Confirming needs a value for every product that has orders. 0 is allowed **[P]**.
- If any product is short, the app warns before confirming **[P]**. What happens to affected orders is open question 5.

### FUL-2 Pack orders **[C]**
Screen: [Pack orders](https://claude.ai/artifact/8tKRaNeERJYrvjfNRrFMWv#artboard-PPack)

- Orders are grouped by the drop-off point each buyer chose, with a tab for each point.
- Each row shows order number, buyer, and items with kg. Staff tick it when packed.
- Progress shows as "18 of 29 packed".
- "Print package labels" prints one label per order. Suggested content: order number, buyer name, drop-off point, items, sell order number and a scannable code **[P]**.
- Packing progress is saved on the server, so two people can pack together **[P]**.

### FUL-3 Send to Phnom Penh **[D]**
Screen: [Send to Phnom Penh](https://claude.ai/artifact/8tKRaNeERJYrvjfNRrFMWv#artboard-PSend)

- The Delivery Note shows packages and kg for each drop-off point, kg per product, and the total.
- Staff add the driver's name and phone.
- "Send to Phnom Penh" moves the sell order to On the way and shows the note to staff at both points.
- The Delivery Note can be printed.
- Sending is blocked until every order is packed, or staff confirm which ones are missing **[P]**.

### SO-6 Completed sell orders **[C]**
Screen: [Completed](https://claude.ai/artifact/8tKRaNeERJYrvjfNRrFMWv#artboard-PHistory)

Shows name, number, dates, kg, orders, amount, collected and not-collected counts, and both exports.

---

## 8. Staff app: Phnom Penh reviewer

### REV-1 To review **[C]**
Screen: [Assigned to me](https://claude.ai/artifact/8tKRaNeERJYrvjfNRrFMWv#artboard-RList)

Lists only the sell orders assigned to this person that are waiting for review. Shows province, number of products, kg, sender and time sent.

### REV-2 Review and open **[C]**
Screen: [Review sell order](https://claude.ai/artifact/8tKRaNeERJYrvjfNRrFMWv#artboard-RReview)

- Shows products grouped by community, with price, kg and the total.
- Shows selling day and pickup day.
- **Orders close at** starts at 15:00 and can be changed.
- The button reads "**Confirm and open order**".
- There is no reject button. The reviewer contacts the province, which edits the list.
- The screen warns that the sell order cannot be cancelled once a buyer has paid.
- Confirming opens the sell order and posts it to Telegram.
- If the Telegram post fails, the sell order still opens, and the system retries and shows the failure to the reviewer **[P]**.

### REV-3 Pass to another reviewer **[D]**
Screen: [Pass to a colleague](https://claude.ai/artifact/8tKRaNeERJYrvjfNRrFMWv#artboard-RPass)

- Only possible while the sell order is waiting for review.
- Only staff with `sell_order.review` are listed.
- The province sender and the new reviewer are both told.
- The first reviewer can no longer open the sell order **[P]**.

### REV-4 Opened sell orders **[D]**
Screens: [Opened by me](https://claude.ai/artifact/8tKRaNeERJYrvjfNRrFMWv#artboard-ROpened), [Sell order open](https://claude.ai/artifact/8tKRaNeERJYrvjfNRrFMWv#artboard-ROpen)

- Lists sell orders this person opened, at any later status.
- An open one shows kg ordered, buyers, amount paid, and buyers per drop-off point.

### REV-5 Change closing time **[C]** (by the reviewer **[D]**, limits **[P]**)
- The reviewer can change the closing time while the sell order is open.
- The new time must be later than now, and on the selling day.
- A closed sell order cannot be reopened.
- The mini service shows the new time straight away. The Telegram post is updated too.

---

## 9. Staff app: drop-off point

### DROP-1 Sell orders at my point **[C]**
Screens: [At my point](https://claude.ai/artifact/8tKRaNeERJYrvjfNRrFMWv#artboard-DHome), [Staff for both points](https://claude.ai/artifact/8tKRaNeERJYrvjfNRrFMWv#artboard-MDrop)

- Staff see only packages for their own point or points.
- Each sell order shows its status **at this point**, packages, kg and time sent.
- A sell order appears here once it is On the way.
- "Scan pickup code" works across every sell order at the point.

### DROP-2 Confirm arrival **[C]**
Screen: [Confirm arrival](https://claude.ai/artifact/8tKRaNeERJYrvjfNRrFMWv#artboard-DArrive)

- Shows packages sent, kg, province and driver.
- Staff enter the number received, or scan package labels.
- Confirming sets this point to Arrived. **Buyers are not messaged.**
- If the count is different from the number sent, staff must add a note before confirming **[P]**.

### DROP-3 Mark ready for pickup **[C]**
Screen: [Mark ready](https://claude.ai/artifact/8tKRaNeERJYrvjfNRrFMWv#artboard-DReady)

- Applies to the **whole drop-off point at once**, for one sell order.
- The screen says how many buyers will be messaged.
- Confirming sends each buyer at this point their own Telegram message.
- Orders cannot be marked collected before this step.
- Pressing the button twice never sends two messages **[P]**.

### DROP-4 Hand over orders **[C]**
Screen: [Mark collected](https://claude.ai/artifact/8tKRaNeERJYrvjfNRrFMWv#artboard-DCollect)

- Staff find an order by scanning the pickup code, or by order number or name.
- "Mark collected" records the time and the staff member.
- Tapping again undoes it, until pickup is finished **[D]**.
- Scanning a code shows a clear message when the order is **[P]**:
  - for another drop-off point
  - not ready yet
  - already collected
  - not recognised

### DROP-5 Finish pickup **[D]**
Screen: [Finish pickup](https://claude.ai/artifact/8tKRaNeERJYrvjfNRrFMWv#artboard-DDone)

- Shows collected and remaining orders, with a Call button for each remaining buyer.
- Finishing saves the remaining orders as **Not collected**.
- The sell order completes when every drop-off point has finished.

---

## 10. Buyer mini service and Telegram

### TG-1 Channel post **[C]**
Screen: [Channel](https://claude.ai/artifact/8tKRaNeERJYrvjfNRrFMWv#artboard-BChannel)

- Each sell order gets **its own post** when it opens.
- The post shows the sale name, province, products with price and quantity, closing time and pickup day.
- "Order from this sale" opens that sell order. "See all open sales" opens the full list.
- Quantities in the post are those offered at opening. Live quantities are in the mini service **[P]**.
- When the sell order closes, the post is edited to say so **[P]**.

### BUY-1 Sign in **[C]**
Screen: [Sign in](https://claude.ai/artifact/8tKRaNeERJYrvjfNRrFMWv#artboard-BSignIn)

- Buyers sign in with their Telegram account. There is no password.
- The screen explains that the name and username are used, and that the bot will send messages.
- After signing in from a post, the buyer lands on that sell order, not the full list **[P]**.

### BUY-2 All open sales **[C]**
Screen: [Open sales](https://claude.ai/artifact/8tKRaNeERJYrvjfNRrFMWv#artboard-BSales)

Shows every open sell order from every province, with closing time, pickup day and kg still available.

### BUY-3 Choose goods **[C]**
Screen: [Choose goods](https://claude.ai/artifact/8tKRaNeERJYrvjfNRrFMWv#artboard-BShop)

- Goods from one sell order appear in a grid with price and kg left.
- Each product has a floating "**+**" at the top right. Tapping it shows "**− 1 +**".
- Going back to 0 returns it to "+".
- Buyers **cannot type a quantity**.
- Quantity moves in steps of 1 kg, and cannot go above kg left.
- One button adds everything, with live kg and total, such as "Add to basket, 5 kg, 15,500 ៛".

### BUY-4 One basket, one sale **[C]**
Screen: [Start a new basket](https://claude.ai/artifact/8tKRaNeERJYrvjfNRrFMWv#artboard-BSwitch)

- A basket holds goods from one sell order only.
- Opening another sale with goods in the basket offers two choices: finish this basket first, or empty it and open the other sale.
- A buyer can place more than one order, in the same sale or in different ones **[D]**.

### BUY-5 Basket and pickup point **[C]** (phone number **[D]**)
Screen: [Basket](https://claude.ai/artifact/8tKRaNeERJYrvjfNRrFMWv#artboard-BBasket)

- Shows items, amounts and the total.
- The buyer chooses one drop-off point, shown with address and opening hours.
- The buyer enters a phone number, used only if a message cannot reach them.
- Availability is checked again when the buyer presses Pay. If something has sold out, the basket says what changed **[P]**.

### BUY-6 Pay with KHQR **[C]** (hold time **[D]**)
Screen: [Pay](https://claude.ai/artifact/8tKRaNeERJYrvjfNRrFMWv#artboard-BPay)

- Shows the exact total, a KHQR code and the order number.
- "Open banking app" and "Save KHQR image" help buyers who are on the same phone.
- Goods are held for **10 minutes** while the buyer pays.
- The page updates by itself when payment is confirmed.
- Payment is confirmed by the server with the payment provider, never by the buyer's device **[P]**.
- If the hold ends without payment, the order expires and the goods go back on sale **[P]**.

### BUY-7 Order confirmed **[D]**
Screen: [Order confirmed](https://claude.ai/artifact/8tKRaNeERJYrvjfNRrFMWv#artboard-BPaid)

Shows the order number, amount, drop-off point, pickup day and the four steps: Paid, Being packed, On the way, Ready for pickup. The bot also sends a confirmation.

### BUY-8 My orders **[D]**
Screen: [My orders](https://claude.ai/artifact/8tKRaNeERJYrvjfNRrFMWv#artboard-BOrders)

Lists current and past orders across all sell orders, each with its status, drop-off point, pickup day and total.

### BUY-9 Ready message **[C]**
Screen: [Bot message](https://claude.ai/artifact/8tKRaNeERJYrvjfNRrFMWv#artboard-BBot)

- Sent to each buyer separately when their drop-off point is marked ready.
- Contains buyer name, order number, sale name, drop-off point, address, opening hours and items.
- Buttons: "Show pickup code" and "Open in maps".

### BUY-10 Pickup code **[D]**
Screen: [Pickup code](https://claude.ai/artifact/8tKRaNeERJYrvjfNRrFMWv#artboard-BCode)

- Shows a large order number, a QR code, the drop-off point and the items.
- The QR code holds a random token, not the order number, so it cannot be guessed **[P]**.

### BUY-11 Closed sale **[D]**
Screen: [Sale closed](https://claude.ai/artifact/8tKRaNeERJYrvjfNRrFMWv#artboard-BClosed)

An old link to a closed sale explains that it is closed and shows other open sales.

---

## 11. Notifications

| ID | Trigger | Who is told | Channel | Tag |
|---|---|---|---|---|
| NOT-1 | Sell order sent for review | Assigned reviewer | To agree | **[P]** |
| NOT-2 | Reviewer changed | New reviewer and province sender | To agree | **[D]** |
| NOT-3 | Sell order opened | Buyers in the channel | Telegram channel | **[C]** |
| NOT-4 | Payment confirmed | Buyer | Telegram bot | **[D]** |
| NOT-5 | Drop-off point marked ready | Every buyer at that point | Telegram bot | **[C]** |
| NOT-6 | Delivery Note sent | Staff at both drop-off points | In the app | **[D]** |

Rules for bot messages **[P]**:
- Send through a queue that respects Telegram's rate limits.
- Store the result for each buyer: sent, failed or retrying.
- Show failed messages to drop-off staff, with the buyer's phone number. **This screen is not designed yet.**

---

## 12. Data model (suggested) **[P]**

A starting point for the database design. Every table also needs an ID and created and updated times.

| Entity | Main fields | Notes |
|---|---|---|
| `Province` | name | |
| `Community` | name, province | Products and the GRN are grouped by it |
| `DropoffPoint` | name, address, map link, opening hours, active | Stored as records, so a third point needs no code change |
| `Staff` | name, username, branch, active | Linked to the sign-in system |
| `StaffPermission` | staff, key, province or drop-off point | One row per permission and scope |
| `Product` | code, name, photo, price per kg, usual quantity, community, province, active | |
| `SellOrder` | number, name, province, status, selling day, pickup day, closes at, created by, reviewer, opened by, opened at, version | `version` guards against editing during review |
| `SellOrderItem` | sell order, product, name, price, community, quantity offered, available, quantity held, quantity sold | Name and price are copied, so later product edits do not change it |
| `Buyer` | Telegram user ID, name, username, phone | |
| `Order` | number, sell order, buyer, drop-off point, status, total, phone, pickup token, hold expires at, paid at | |
| `OrderItem` | order, sell order item, kg, price, amount | |
| `Payment` | order, amount, provider reference, status, paid at, raw response | The provider reference is unique |
| `GoodsReceipt` | number, sell order, note, confirmed by, confirmed at | The GRN |
| `GoodsReceiptItem` | receipt, sell order item, kg ordered, kg received | |
| `Package` | order, packed by, packed at, received at, collected by, collected at | |
| `DeliveryNote` | number, sell order, driver name, driver phone, sent by, sent at | |
| `SellOrderDropoff` | sell order, drop-off point, status, packages sent, packages received, note, ready at, finished at | Holds the status for each point |
| `BotMessage` | buyer, order, type, status, attempts, error | |
| `AuditLog` | staff, action, entity, before, after, time | |

**Data rules**
- Money is whole riel. Quantity is whole kg.
- Times are stored in UTC and shown in Cambodia time (`Asia/Phnom_Penh`).
- For each sell order item: sold + held must never be more than offered.

## 13. System behaviour

### 13.1 Background jobs **[P]**

| Job | When | Does |
|---|---|---|
| Close sell orders | At each closing time | Moves Open to Closed, edits the Telegram post |
| Release unpaid holds | When a hold ends | Expires the order, returns the kg |
| Check payments | While orders are pending | Confirms payment if the provider's callback was missed |
| Send bot messages | On demand | Sends, retries and records results |

The server also refuses new orders after the closing time, even if the closing job is late.

### 13.2 Edge cases to build and test **[P]**

| ID | Case | Expected behaviour |
|---|---|---|
| EC-1 | Two buyers take the last kg together | Only one hold succeeds. The other sees what is left |
| EC-2 | The provider reports the same payment twice | Recorded once, with one confirmation message |
| EC-3 | Payment arrives after the hold ended, goods still available | Order is restored and marked Paid |
| EC-4 | Payment arrives after the hold ended, goods gone | Payment is flagged for staff, and handled outside the platform |
| EC-5 | Sell order closes while a buyer is paying | An order created before closing can finish within its hold. The total is final once those holds end |
| EC-6 | Province edits while the reviewer confirms | Reviewer is asked to look at the new version first |
| EC-7 | Two staff mark the same order collected | The first is saved, the second sees "already collected" |
| EC-8 | Buyer has blocked the bot | Message is marked failed, staff see the phone number |
| EC-9 | One drop-off point has no orders | That point is skipped and does not block completion |
| EC-10 | Closing time passes before review | Reviewer must set a later time before opening |
| EC-11 | Staff lose connection while packing or handing over | The app shows what was not saved and lets them retry |

### 13.3 Telegram points to check early **[P]**

- Check the signed Telegram login data on the server before trusting any buyer identity.
- A bot can only message people who have started it or given permission to be messaged. Ask for this at sign-in, or ready messages will fail.
- The post's buttons need a link that opens the mini service on a specific sell order.
- The bot must be an admin of the channel to post and edit.

### 13.4 Quality requirements **[P]**

| Area | Requirement |
|---|---|
| Security | Permission and scope are checked on the server for every action |
| Privacy | Phone numbers are visible only to staff who need them, and never in the Telegram channel |
| Reliability | Payment, ready messages and status changes are safe to retry |
| Accessibility | Touch targets of at least 44 px, readable contrast, no meaning shown by colour alone |
| Language | V2 is in English. Khmer support is open question 9 |
| Scale | Provinces, communities, drop-off points and reviewers are data, not code. Long lists load in pages |
| Monitoring | Alerts for failed payments, a failed closing job, failed channel posts and failed messages |

---

## 14. Suggested build plan

### 14.1 Epics

| Epic | Covers | Depends on |
|---|---|---|
| **E1** Accounts and permissions | AUTH-1 to AUTH-4 | None |
| **E2** Setup data | Provinces, communities, drop-off points | E1 |
| **E3** Products | PROD-1, PROD-2 | E1, E2 |
| **E4** Sell order creation | SO-1 to SO-4, NOT-1 | E3 |
| **E5** Review and opening | REV-1 to REV-5, NOT-2, EC-6, EC-10 | E4 |
| **E6** Telegram channel and sign-in | TG-1, BUY-1, NOT-3 | E5 |
| **E7** Browse and basket | BUY-2 to BUY-5, BUY-11 | E5, E6 |
| **E8** KHQR payment and stock holds | BUY-6, BUY-7, NOT-4, EC-1 to EC-5 | E7 |
| **E9** Orders and export | SO-5, ORD-1, ORD-2, closing job | E8 |
| **E10** Receive, pack and send | FUL-1 to FUL-3, NOT-6, EC-11 | E9 |
| **E11** Arrival, ready and messages | DROP-1 to DROP-3, BUY-9, NOT-5, EC-8 | E10 |
| **E12** Pickup and completion | DROP-4, DROP-5, BUY-8, BUY-10, SO-6, EC-7, EC-9, EC-11 | E11 |

### 14.2 Milestones

1. **Sell order ready to open** (E1 to E5): a province creates a sell order and a reviewer opens it.
2. **First paid order** (E6 to E9): a buyer orders from Telegram and pays, and the province sees it.
3. **First full cycle** (E10 to E12): one sell order runs from draft to completed.

Start two pieces of research early, because other work depends on them: **KHQR payment confirmation** (E8) and **Telegram messaging permission** (E6, E11).

### 14.3 Turning this into tasks

- Make one task per requirement ID, split into backend, frontend and integration where needed.
- Copy the bullets as acceptance criteria.
- Agree any **[P]** rule before starting its task.
- Link the screen in the task.

### 14.4 Definition of done **[P]**

- Acceptance criteria pass, including the matching edge cases.
- Permission checks are tested with an account that should be refused.
- Status changes appear in the action history.
- Wording matches sections 4 and 6.

---

## 15. Open questions

| # | Question | Blocks | Suggested default |
|---|---|---|---|
| 1 | If a reviewer confirms **before** the selling day, does the sell order open at once or wait? V2 lets the province create one for a later day | E4, E5 | Opens at once only on the selling day. Otherwise it waits until that morning |
| 2 | Which account receives the KHQR money: one central account, or one per province? | E8 | None. Needs a decision |
| 3 | How is KHQR payment confirmed: a callback, a status check, or both? | E8 | Both, with the check as a backup |
| 4 | Can the province withdraw a sell order that is still waiting for review? | E4 | Yes, back to Draft. It was never open to buyers |
| 5 | When goods arrive short, who decides which orders are reduced, and how are buyers told? Refunds are outside the platform, but the package still changes | E10 | Staff adjust the affected orders and add a note |
| 6 | What happens to a sell order that closes with no paid orders? | E9 | It moves straight to Completed |
| 7 | What happens to goods that are not collected? | E12 | Handled outside the platform, status only |
| 8 | What are the drop-off points' addresses and opening hours, and who updates them? | E2 | IT staff update them. No screen in V2 |
| 9 | Is the interface in Khmer, English or both? | All screens | Both, with Khmer first for buyers |
| 10 | Which UI style applies: A, B or C from the style exploration, or V2's current look? | All screens | Settle before frontend work on E3 |
| 11 | Can a buyer cancel a paid order? | E8 | No, to match the sell order rule |
| 12 | Is the phone number required? | E7 | Yes, as it is the only backup if a message fails |
| 13 | How do reviewers learn that a sell order is waiting: push, Telegram or only in the app? | E5 | Telegram message to staff |
| 14 | Which existing systems should this use for staff sign-in, payment and the mini service? | E1, E6, E8 | Reuse what the organisation already runs |
| 15 | How long are buyer details and order records kept? | E8 | Follow the organisation's policy |

## 16. Design gaps

These are needed by the requirements but not drawn in V2:

- Edit product screen, and how to stop using a product
- Failed bot messages for drop-off staff
- Payment expired and payment problem screens for buyers
- Basket message when goods sell out before payment
- Warning when goods arrive short, and how to adjust affected orders
- Scan results: wrong point, not ready, already collected, not recognised
- Arrival count that does not match the number sent
- Loading, offline and error states

## 17. Screen index

| Page | Screens |
|---|---|
| [Flow and statuses](https://claude.ai/artifact/8tKRaNeERJYrvjfNRrFMWv#page-flow) | Sell order flow, statuses and wording, permissions |
| [Province](https://claude.ai/artifact/8tKRaNeERJYrvjfNRrFMWv#page-province) | 17 screens |
| [Phnom Penh](https://claude.ai/artifact/8tKRaNeERJYrvjfNRrFMWv#page-phnompenh) | 15 screens: reviewer, drop-off point, several permissions |
| [Buyer](https://claude.ai/artifact/8tKRaNeERJYrvjfNRrFMWv#page-buyer) | 12 screens |
| [One full sell order](https://claude.ai/artifact/8tKRaNeERJYrvjfNRrFMWv#page-cycle) | 22 screens in order, for walkthroughs and end-to-end testing |

Names, provinces, prices and quantities in the screens are samples. Do not use them as seed data for real environments.
