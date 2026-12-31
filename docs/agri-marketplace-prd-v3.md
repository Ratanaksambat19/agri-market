# PRD: Agri marketplace V3

> **Replaced on 31 December 2026** by `agri-marketplace-prd-v4.md`: buyers now pay first. Kept to look things up.

| | |
|---|---|
| **Status** | Draft for team review |
| **Date** | 28 December 2026 |
| **Replaces** | PRD V2 (sell orders, 23 December 2026) |
| **Design source** | [Agri marketplace V3][canvas] (private canvas, open to the owner until shared) |
| **Technical document** | `agri-marketplace-srs-v3.md` |
| **Owner** | [Name] |

## How to read this document

Every requirement has an ID, such as `SALE-3`, so tasks and the SRS can point back to it. Each one has a tag that says how settled it is:

| Tag | Meaning |
|---|---|
| **[C]** Confirmed | Stated or approved by the product owner |
| **[D]** Design | Drawn in V3 but not separately confirmed |
| **[P]** Proposed | A rule the build needs that nobody has decided yet. Agree it before building |

Open questions are in [section 13](#13-open-questions). Each has a suggested default, so work can start before every answer is in.

---

## 1. Summary

Community farmers sell vegetables to buyers in Phnom Penh. The Phnom Penh team runs the platform: it uploads the goods, opens each sale, and hands the goods to buyers. Each sale is posted to a Telegram channel. Buyers order in a Telegram mini service, then collect and pay the next day at a drop-off point.

The province still collects goods from the community, checks quality and sends them to Phnom Penh. It does this **outside the platform**.

There are two products to build:

1. **Staff app** (phone only): for distributors and drop-off staff. One app, where each person sees only what their role allows.
2. **Buyer mini service** (Telegram): for buyers to browse, order and show a pickup code. A Telegram channel and a bot support it.

## 2. What changed from V2

| Area | V2 | V3 | Tag |
|---|---|---|---|
| Province | Used the app: created sell orders, received and packed goods | Outside the platform. Collects, checks quality and sends to Phnom Penh | **[C]** |
| Community | Dealt with the province | Same. Only ever talks to the province | **[C]** |
| Who creates a sale | Province, then a Phnom Penh reviewer opened it | A Phnom Penh distributor creates and opens it | **[C]** |
| Review step | "Waiting for review" and an assigned reviewer | Removed | **[C]** |
| Access | A list of permissions on each account | Permissions grouped into **roles** | **[C]** |
| Delivery steps for staff | Receive, pack, send, arrive, mark ready | One button: **Arrived**. The other steps are recorded automatically | **[C]** |
| Basket | One sale at a time | Goods from many sales in one basket, one checkout | **[C]** |
| Payment | KHQR before the order was confirmed | On pickup only, by cash or KHQR | **[C]** |
| Buyer statuses | Paid, Being packed, On the way, Ready for pickup | Ordered, Ready for pickup, Paid | **[C]** |
| Buyer messages | Payment confirmed, Ready | Ready for pickup, Paid | **[C]** |
| Packaging | 1 kg bags in the process, not enforced | All goods are packed in 1 kg packs | **[C]** |

## 3. Goals and non-goals

### Goals

- Let the Phnom Penh team run many sales at once, from any province.
- Give the province one clear total to harvest and send after each sale closes.
- Stop overselling: buyers can never order more than is offered.
- Keep staff work to a few taps. Nobody has to understand permissions or internal statuses.
- Tell each buyer personally when their goods are ready, and when their payment is recorded.
- Add roles, drop-off points and delivery steps later without redesigning the system.

### Non-goals

| Not included | Reason |
|---|---|
| Province or community accounts | Both work outside the platform **[C]** |
| Paying in the mini service | Payment happens at the drop-off point **[C]** |
| Reducing a paid or placed order when goods are short | Staff resolve it outside the system **[C]** |
| Rules for buyers who do not collect | Left to staff **[C]** |
| Refunds | Outside the platform **[C]** |
| Screens for managing accounts and roles | IT staff do this **[C]** |
| Home delivery | Buyers collect their goods **[C]** |
| Desktop layout | Phone only **[C]** |

### Success measures

No targets have been set. Suggested measures to agree with the team **[P]**:

- Share of offered kg that is ordered
- Share of orders collected and paid
- Orders not collected, because buyers no longer pay up front
- Difference between packs expected and packs counted on arrival
- Share of Telegram messages delivered

---

## 4. Everyone involved

| Who | Khmer name | Uses the platform? | How they get in | Main job |
|---|---|---|---|---|
| Community | សហគមន៍ | No | None | Lists goods, harvests, cleans, packs in 1 kg packs |
| Province | ខេត្ត | No | None | Collects from the community, checks quality, sends to Phnom Penh |
| **Distributor** | តំណាងចែកចាយ | Staff app | Account from IT staff | Runs items, sales and orders. Sorts goods for the drop-off points |
| **Drop-off staff** | បុគ្គលិកចំណុចទទួល | Staff app | Account from IT staff | Confirms arrival, takes payment, hands over goods |
| **Buyer** | អ្នកទិញ | Telegram mini service | Their Telegram account | Orders, collects and pays |
| **IT admin** | បុគ្គលិក IT | No app screens | The organisation's admin tools | Creates accounts, gives roles and drop-off points |
| **System** | ប្រព័ន្ធ | Automatic | None | Posts to Telegram, closes sales, records statuses, sends messages |

## 5. Roles and permissions

### 5.1 How it works **[C]**

```
Permission   one action, such as SALES.PUBLISH
    ↓  grouped into
Role         a named set of permissions, such as Distributor
    ↓  given to
Person       one staff account, with one role and its drop-off points
```

- The system checks **permissions**. It never checks a role by name, so roles can be added or split later without changing screens.
- IT staff make two choices for each person: **one role** and **which drop-off points** they work at.
- If someone needs something different, IT staff create a new role. Permissions are not added to one person **[P]**.
- Staff never see the word "permission". They see fewer tabs and buttons.

### 5.2 What each person can do

✅ yes  📍 only at their own drop-off points  👤 only their own data  — no

| Action | Distributor | Drop-off staff | Buyer | IT admin |
|---|:-:|:-:|:-:|:-:|
| See the item list | ✅ | — | — | — |
| Add, edit or hide an item | ✅ | — | — | — |
| See all sales, including drafts and completed | ✅ | — | — | — |
| Create or edit a draft sale | ✅ | — | — | — |
| Open a sale and post it to Telegram | ✅ | — | — | — |
| Change the closing time of an open sale | ✅ | — | — | — |
| See orders by item and by buyer | ✅ | — | — | — |
| Download totals and orders (Excel, PDF) | ✅ | — | — | — |
| See the sorting list | ✅ | — | — | — |
| See delivery progress | ✅ all points | 📍 | — | — |
| Count packs and press Arrived | 📍 | 📍 | — | — |
| Take payment and hand over goods | 📍 | 📍 | — | — |
| Finish pickup | 📍 | 📍 | — | — |
| See open sales | — | — | ✅ | — |
| Order goods | — | — | 👤 | — |
| See an order and its pickup code | — | — | 👤 | — |
| Change phone number, pickup point and language | — | — | 👤 | — |
| Create accounts, set roles and drop-off points | — | — | — | ✅ |

A distributor with no drop-off point can **see** deliveries but cannot press Arrived or hand over goods. The community and province have no access at all.

### 5.3 Permission list **[C]**

There are 17 permissions in four groups. 13 are in use and 4 are kept for later.

| Permission | Allows | Allowed when | Distributor | Drop-off staff |
|---|---|---|:-:|:-:|
| `ITEMS.VIEW` | See the item list | Always | ✅ | — |
| `ITEMS.CREATE` | Add an item | Always | ✅ | — |
| `ITEMS.EDIT` | Change or hide an item | Always. Sales already open do not change | ✅ | — |
| `SALES.VIEW` | See all sales | Always | ✅ | — |
| `SALES.CREATE` | Create a draft sale | Always | ✅ | — |
| `SALES.EDIT` | Change or delete a draft | Draft | ✅ | — |
| `SALES.PUBLISH` | Open the sale and post it to Telegram | Draft | ✅ | — |
| `SALES.SET_CLOSING` | Change the closing time | Open | ✅ | — |
| `ORDERS.VIEW` | See totals, buyers and the sorting list | From Open | ✅ | — |
| `ORDERS.EXPORT` | Download totals and orders | From Open. Final after Closed | ✅ | — |
| `DELIVERY.VIEW` | See deliveries and packs | From Closed | ✅ all points | 📍 |
| `DELIVERY.ARRIVE` | Count packs and press Arrived | Closed, goods not yet arrived at this point | 📍 | 📍 |
| `DELIVERY.HANDOVER` | Check a code, take payment, hand over, finish pickup | Ready for pickup | 📍 | 📍 |
| `DELIVERY.RECEIVE` | Receive goods from the province (GRN) | Kept for later | — | — |
| `DELIVERY.PACK` | Mark goods as packed for each buyer | Kept for later | — | — |
| `DELIVERY.DISPATCH` | Send goods to the drop-off points | Kept for later | — | — |
| `DELIVERY.READY` | Mark ready as its own step | Kept for later | — | — |

`ORDERS.EXPORT` is separate from `ORDERS.VIEW` because a file with buyer details leaves the system.

### 5.4 Roles

| Role | Permissions | When |
|---|---|---|
| **Distributor** | All `ITEMS`, `SALES` and `ORDERS`, plus `DELIVERY.VIEW`, `DELIVERY.ARRIVE`, `DELIVERY.HANDOVER` | Now **[C]** |
| **Drop-off staff** | `DELIVERY.VIEW`, `DELIVERY.ARRIVE`, `DELIVERY.HANDOVER` | Now **[C]** |
| **IT admin** | Accounts, roles and drop-off points. No screens in the staff app | Now **[C]** |
| **Sale approver** | `ITEMS.VIEW`, `SALES.VIEW`, `SALES.PUBLISH` | Possible later **[P]** |
| **Viewer** | The four `VIEW` permissions | Possible later **[P]** |

To add a second check before a sale opens, create the Sale approver role and remove `SALES.PUBLISH` from Distributor.

### 5.5 What each role sees

| Role | Tabs |
|---|---|
| Distributor | Sales, Items, Delivery, Account |
| Drop-off staff | Delivery, Account |

- A tab shows when the person can do anything in it.
- A button the person cannot use is hidden, not greyed out **[P]**.

---

## 6. The full flow

One sale runs for two days. Many can run at the same time. Design: [flow page][Main].

| # | Day | Who | Step | In the platform? |
|---|---|---|---|---|
| 1 | 1 | Community | Sends its goods list to the province | No |
| 2 | 1 | Province | Sends the list to Phnom Penh | No |
| 3 | 1 | Distributor | Adds items: photo, price, quantity | Yes |
| 4 | 1 | Distributor | Chooses items, sets the closing time, opens the sale | Yes |
| 5 | 1 | System | Posts the sale to the Telegram channel | Automatic |
| 6 | 1 | Buyer | Chooses goods from one or more sales | Yes |
| 7 | 1 | Buyer | Chooses a drop-off point and places one order | Yes |
| 8 | 1 | System | Records the order, updates the kg left | Automatic |
| 9 | 1 | Distributor | Watches orders by item and by buyer | Yes |
| 10 | 1 | Distributor | After closing (15:00 by default), downloads the total and sends it to the province | Download only |
| 11 | 1 | Province | Tells each community what to harvest | No |
| 12 | 1 | Community | Harvests, cleans and packs in 1 kg packs | No |
| 13 | 2 | Community | Hands goods to the province | No |
| 14 | 2 | Province | Collects and checks quality | No |
| 15 | 2 | Province | Sends the good-quality packs to Phnom Penh | No |
| 16 | 2 | Distributor | Receives, sorts by buyer, sends to the drop-off points | Sorting list only |
| 17 | 2 | Drop-off staff | Counts packs and presses **Arrived** | Yes |
| 18 | 2 | System | Records the statuses, messages each buyer | Automatic |
| 19 | 2 | Buyer | Shows the pickup code and pays by cash or KHQR | Yes |
| 20 | 2 | Drop-off staff | Records the payment and hands over the goods | Yes |

## 7. Wording and statuses

### 7.1 Terms

| Term | Khmer | Meaning |
|---|---|---|
| Sale | ការលក់ | One offer of goods with its own number, closing time and pickup day |
| Item | ទំនិញ | A product in the shared list, reused across sales |
| Order | ការបញ្ជាទិញ | One checkout by one buyer. It can hold goods from several sales |
| Order part | — | The goods in one order that come from one sale. Used in this document and in code, never shown to users |
| Pack | កញ្ចប់ | 1 kg of one item |
| Drop-off point | ចំណុចទទួលទំនិញ | Where buyers collect and pay. There are two today |
| Pickup code | កូដទទួលទំនិញ | The QR code and order number a buyer shows |

### 7.2 Sale statuses

| # | Status | Khmer | Starts when | Who moves it on |
|---|---|---|---|---|
| 1 | Draft | សេចក្ដីព្រាង | A distributor saves a new sale | Distributor opens it |
| 2 | Open | កំពុងបើកលក់ | The sale is opened | System, at the closing time |
| 3 | Closed | បានបិទ | The closing time is reached | Drop-off staff press Arrived |
| 4 | Packing | កំពុងវេចខ្ចប់ | Recorded automatically | Automatic |
| 5 | On the way | កំពុងដឹកមក | Recorded automatically | Automatic |
| 6 | Arrived | បានមកដល់ | Recorded automatically | Automatic |
| 7 | Ready for pickup | អាចមកយកបាន | Staff press Arrived | Drop-off staff finish pickup |
| 8 | Completed | បានបញ្ចប់ | Every drop-off point has finished | None |

- Statuses 4 to 6 are saved for each sale but staff never press them **[C]**. When the business grows, a setting can turn them into separate steps.
- Statuses 3 to 7 are tracked **for each drop-off point**. One point can be ready while the other still waits.
- When points differ, the sales list shows the point that is furthest behind **[P]**.
- Statuses only move forward.

### 7.3 Buyer statuses **[C]**

| Buyer sees | Khmer | When | Telegram message |
|---|---|---|---|
| Ordered | បានបញ្ជាទិញ | The order is placed | No |
| Ready for pickup | អាចមកយកបាន | Staff press Arrived at the buyer's point | **Yes** |
| Paid | បានបង់ប្រាក់ | Staff record the payment and hand over the goods | **Yes** |

- Goods from different sales can be at different statuses in one order.
- An order part still not collected when staff finish pickup is saved as **Not collected** for staff. What the buyer sees then is open question 4.

---

## 8. Staff app: distributor

The product owner has approved these screens **[C]**. Rules marked [P] fill gaps the screens do not show.

### ITEM-1 Item list
Permission: `ITEMS.VIEW`. Screen: [Items][Items]

- Shows photo, name, price per kg and usual quantity, with a search bar.
- "+" adds an item. Tapping an item opens it for editing.

### ITEM-2 Add an item
Permission: `ITEMS.CREATE`. Screen: [Add item][ItemAdd]

| Field | Rule |
|---|---|
| Photo | Image upload. Size and type limits to agree **[P]** |
| Name | Required |
| Price per kg (៛) | Whole riel, above 0 |
| Usual quantity (kg) | Whole number. Fills in new sales |
| Item code | Created automatically, such as `VEG-007`. Cannot be changed |

"Save and add another" saves and opens an empty form.

### ITEM-3 Edit or hide an item
Permission: `ITEMS.EDIT`. Screen: [Edit item][ItemEdit]

- Hiding an item removes it from the list used to create sales. Items are never deleted, because past orders use them **[P]**.
- A new price does not change sales that are already open.

### SALE-1 Sales list
Permission: `SALES.VIEW`. Screens: [In progress][SHome], [Completed][Done]

- Two tabs: In progress and Completed.
- Each sale shows name, number, dates, status and one key fact, such as "130 of 300 kg, closes 15:00".
- Every distributor sees every sale **[P]**.

### SALE-2 Create a sale, step 1: items
Permission: `SALES.CREATE`. Screen: [Choose items][Create1]

- Items show as a **list with search**, using the same photos as the buyer screens.
- A **checkbox** sits in front of each item. Rows are not highlighted.
- Quantity is typed as a whole number of kg. 1 kg is 1 pack.
- Quantity starts at the item's usual quantity.
- A ticked item also has a **price for this sale**. It starts at the item's usual price. Changing it here does not change the item **[D]**.
- The button shows a live total, such as "Continue, 5 items, 300 kg". It is disabled until at least one item has a quantity.

### SALE-3 Create a sale, step 2: details
Permission: `SALES.CREATE`. Screen: [Sale details][Create2]

- Fields: name buyers will see, province the goods come from, selling day, closing time.
- Closing time starts at **15:00** and can be changed.
- Pickup day is always the day after the selling day **[D]**.
- "Save as draft" keeps it for later. It needs every field, like opening the sale.

### SALE-4 Check and open
Permission: `SALES.PUBLISH`. Screen: [Check and open][Check]

- Shows a preview of the Telegram post, the items with their prices, the total, both days and the closing time.
- Warns that the sale cannot be deleted after it opens.
- "Open and post to Telegram" opens the sale to buyers.
- Name, items, prices and quantities are locked once the sale is open **[P]**.
- If the Telegram post fails, the sale still opens. The system tries again and shows the problem to the distributor **[P]**.

### SALE-5 Follow an open sale
Permission: `SALES.VIEW`. Screen: [Open sale][Open]

Shows kg ordered against kg offered, closing time, number of buyers, total value (paid on pickup), the items with their price and kg ordered, and buyers per drop-off point.

### SALE-6 Change the closing time
Permission: `SALES.SET_CLOSING`. Screen: [Change closing time][CloseTime]

- The new time must be later than now, and on the selling day **[P]**.
- Buyers see the new time straight away, and the Telegram post is updated.
- A closed sale cannot be reopened **[P]**.

### ORDER-1 See orders
Permission: `ORDERS.VIEW`. Screens: [By item][OrdersItem], [By buyer][OrdersBuyer]

- **By item:** kg ordered against kg offered.
- **By buyer:** order number, name, drop-off point, time ordered and kg.
- Shows only the goods from this sale, even when the buyer's order includes others.

### ORDER-2 Send the total to the province
Permission: `ORDERS.EXPORT`. Screen: [Closed sale][Closed]

- After closing, the screen shows the final kg for each item.
- The distributor downloads Excel or PDF and sends it to the province outside the platform.
- Excel and PDF files are **always in Khmer**, whatever language the app is in **[D]**. The names of buyers stay as they are in Telegram.
- A file made while the sale is still open says that the numbers are not final **[P]**.
- The province file contains totals only, with no buyer names **[P]**.

### ORDER-3 Sorting list
Permission: `ORDERS.VIEW`, and `ORDERS.EXPORT` to download. Screen: [Sort by buyer][SortList]

- Lists each buyer's packs by item, with one tab for each drop-off point.
- Used on paper or on the phone. Nothing needs to be pressed.

### DLV-1 Delivery progress
Permission: `DELIVERY.VIEW`. Screens: [Delivery][Delivery], [One sale][Progress]

- Shows both drop-off points for every sale: waiting for goods, or collected against total.
- Shows packs received, arrival time and who confirmed it.

### ACC-1 Account
Screens: [Distributor][Account], [Drop-off staff][DropAccount]

Shows name, role, drop-off points and username, with Sign out. To change a role or point, staff contact IT.

## 9. Staff app: drop-off point

A distributor with a drop-off point sees these screens too.

### DROP-1 Deliveries at my point
Permission: `DELIVERY.VIEW`. Screen: [My point][DropHome]

- Shows only the person's own drop-off point or points.
- A sale appears once it has closed, if it has orders for that point **[P]**.
- "Scan buyer code" works across every sale at the point.

### DROP-2 Count and press Arrived **[C]**
Permission: `DELIVERY.ARRIVE`. Screens: [Count packs][Arrive], [Confirm][ArriveOk]

- Shows the packs expected, in total and by item. Staff type the number counted.
- If the number is different, a note says so. The number is saved, and staff resolve it outside the system.
- Staff are reminded to press it only when packs are sorted by buyer.
- A confirmation shows how many buyers will be messaged, because messages cannot be taken back.
- Confirming makes the goods **Ready for pickup** at this point and messages each buyer.
- Pressing twice never sends two messages **[P]**.

### DROP-3 Find an order
Permission: `DELIVERY.HANDOVER`. Screen: [Pickup list][Pickup]

- Staff scan the pickup code, or search by order number or name.
- Each order shows packs, amount, and Paid with the payment method when done.
- Scanning shows a clear message when the code is for another point, not ready, already paid or not recognised **[P]**.

### DROP-4 Take payment and hand over **[C]**
Permission: `DELIVERY.HANDOVER`. Screens: [Choose payment][Handover], [KHQR chosen][HandoverKhqr]

- Shows the exact amount to collect and the goods, grouped by sale.
- Staff choose **Cash** or **KHQR**. The confirm button stays disabled until they do.
- For KHQR, a note reminds staff to check that the money has arrived. The buyer scans the point's own KHQR, and the app records the method only **[P]**.
- One button records the payment and the handover together, and the buyer gets the "Paid" message.
- Includes **every ready part** of the order at this point. If another part arrives later, the buyer collects and pays for it separately **[C]**.
- A recorded payment cannot be undone in the app **[P]**.

### DROP-5 Finish pickup
Permission: `DELIVERY.HANDOVER`. Screen: [Finish pickup][Finish]

- Shows orders collected, and money received by cash, by KHQR and in total.
- Lists orders left, with a button to call each buyer.
- Finishing saves the remaining orders as Not collected. What to do about them is left to staff **[C]**.
- The sale completes when every drop-off point has finished.

## 10. Buyer mini service

Screens match V2 except for the changes in section 2 **[C]**.

### BUY-1 Channel post
Screen: [Channel][BChannel]

- Each sale has its own post, with province, items, prices, quantities, closing time and pickup day.
- The button opens that sale. When the sale closes, the post is updated to say so **[P]**.

### BUY-2 Sign in
Screen: [Sign in][BSignIn]

- Buyers use their Telegram account. There is no password.
- The mini service asks for permission to send bot messages. Without it, the Ready and Paid messages cannot arrive **[P]**.

### BUY-3 See open sales
Screens: [Open sales][BSales], [With goods in the basket][BSalesBasket]

- Lists open sales from every province, with closing time, pickup day and kg left.
- A floating basket button shows once there are goods in the basket.

### BUY-4 Choose goods
Screen: [Choose goods][BShop]

- "**+**" on each item becomes "**− 1 +**". Buyers cannot type a quantity.
- Steps of 1 kg, never above the kg left.

### BUY-5 One basket for many sales **[C]**
Screens: [Basket][BBasket], [Change quantity][BQuantity], [Remove][BRemove]

- The basket groups goods by sale. Each group shows its closing time and pickup day.
- The buyer chooses **one drop-off point** and enters a phone number for the whole order.
- One total and one "Order" button.
- Goods are **not held** while they sit in the basket **[P]**.

### BUY-6 Place the order
Screens: [Order placed][BPlaced], [Goods ran out][BRanOut], [A sale closed][BSaleShut], [Missing details][BErrors]

- One order number and one pickup code, even with goods from several sales **[D]**.
- The system checks every item and every closing time when the buyer presses Order.
- If anything has sold out or a sale has closed, **nothing is ordered yet**. The basket is updated, says what changed, and the buyer presses Order again **[D]**.
- Buyers cannot cancel an order in the app. Staff handle it **[C]**.

### BUY-7 Follow orders
Screens: [My orders][BOrders], [Partly ready][BPart], [Ready][BReady], [Paid][BDone]

- Shows the three statuses, with one status for each sale in the order.
- A partly ready order shows what can be collected now and the amount for it.

### BUY-8 Messages **[C]**
Screens: [Ready message][BBot], [Paid message][BBotPaid]

| Message | Sent when | Contains |
|---|---|---|
| Ready for pickup | A sale arrives at the buyer's point | Order number, sale, drop-off point, goods, amount to pay, button to the pickup code |
| Paid | Staff record the payment | Order number, amount, method, kg |

A buyer with goods from two sales gets one Ready message for each.

### BUY-9 Pickup code
Screens: [Pickup code][BCode], [Not ready yet][BNotReady]

Shows the order number, a QR code, the amount to pay, "cash or KHQR", the drop-off point and the goods. It appears once something is ready.

### BUY-10 Menu, profile and other states
Screens: [Menu][BMenu], [Profile][BProfile], [Sold out][BSoldOut], [Closed sale][BClosed], [Empty basket][BEmpty], [No sales][BNoSales]

- Khmer and English. Khmer is the default.
- The profile keeps the phone number and usual drop-off point.

---

## 11. Rules that apply everywhere

| # | Rule | Tag |
|---|---|---|
| R1 | Money is whole riel. Quantity is whole kg | **[D]** |
| R2 | Kg ordered can never be more than kg offered | **[P]** |
| R3 | No orders are accepted after the closing time, even if the screen still shows the sale | **[P]** |
| R4 | Only a draft can be deleted. A sale that has opened cannot, also without orders (decided 30 December) | **[C]** |
| R5 | Only drop-off staff and distributors at that point can take payment there | **[C]** |
| R6 | Buyer phone numbers are visible only to staff who can hand over goods at that buyer's point | **[P]** |
| R7 | Every staff action is saved with the person's name, time, and old and new values | **[P]** |
| R8 | Times are shown in Cambodia time | **[P]** |

## 12. Build order **[P]**

| Milestone | Covers | Done when |
|---|---|---|
| 1. Accounts and items | Roles, permissions, ACC-1, ITEM-1 to ITEM-3 | Two test accounts with different roles see different tabs, and the server refuses what each is not allowed to do |
| 2. A sale opens | SALE-1 to SALE-6, BUY-1 | A distributor opens a sale and it appears in the channel |
| 3. A buyer orders | BUY-2 to BUY-7, ORDER-1 to ORDER-3 | One order with goods from two sales shows correctly in both sales |
| 4. Goods are handed over | DLV-1, DROP-1 to DROP-5, BUY-8, BUY-9 | A sale runs from Draft to Completed with cash and KHQR payments |

The SRS splits these into frontend and backend work.

## 13. Open questions

| # | Question | Affects | Suggested default |
|---|---|---|---|
| 1 | If goods arrive short, staff may collect less money than the app shows. How should the difference be recorded? The app has no way to change an order | DROP-4, DROP-5 | Staff keep a paper note for now. If it happens often, add an adjustment permission |
| 2 | Which account receives KHQR payments at each drop-off point? | DROP-4 | None. Needs a decision |
| 3 | What if staff choose the wrong payment method? | DROP-4 | No undo in the app. IT staff correct it, and the correction is logged |
| 4 | What does a buyer see when goods were not collected? | BUY-7 | The order moves to past orders, marked "Not collected" |
| 5 | Can a sale opened by mistake be cancelled before anyone orders? | SALE-4 | Not in the first version. The distributor sets an earlier closing time |
| 6 | Can a distributor open a sale before its selling day? | SALE-4 | No. It stays a draft until that morning |
| 7 | What happens to a sale that closes with no orders? | SALE-1 | It moves straight to Completed |
| 8 | Is the phone number required, now that buyers do not pay first? | BUY-5 | Yes. It is the only way to reach a buyer who does not come |
| 9 | Who updates drop-off point addresses and opening hours? | BUY-5 | IT staff |
| 10 | How long are buyer details and orders kept? | All | Follow the organisation's policy |

## 14. Design gaps

Needed by the requirements but not drawn in V3:

- Staff sign-in screen (V2 has one that can be reused)
- Deleting a draft sale
- Switching between drop-off points, for someone who works at both
- Scan problems: wrong point, not ready, already paid, not recognised
- Failed Telegram posts and failed buyer messages
- Handover for a partly ready order
- Loading, offline and error states in the staff app
- Buyer view of a Not collected order

## 15. Screen index

| Page | Screens |
|---|---|
| [Flow](https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#page-flow) | 1 |
| [Distributor](https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#page-distributor) | 17 |
| [Drop-off staff](https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#page-dropoff) | 8 |
| [Buyer](https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#page-buyer) | 28 |

Names, provinces, prices and quantities in the screens are samples. The Khmer wording still needs a check by a native speaker.

[canvas]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM
[Main]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-Main
[Items]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-Items
[ItemAdd]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-ItemAdd
[ItemEdit]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-ItemEdit
[SHome]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-SHome
[Done]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-Done
[Create1]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-Create1
[Create2]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-Create2
[Check]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-Check
[Open]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-Open
[CloseTime]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-CloseTime
[OrdersItem]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-OrdersItem
[OrdersBuyer]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-OrdersBuyer
[Closed]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-Closed
[SortList]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-SortList
[Delivery]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-Delivery
[Progress]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-Progress
[Account]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-Account
[DropAccount]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-DropAccount
[DropHome]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-DropHome
[Arrive]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-Arrive
[ArriveOk]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-ArriveOk
[Pickup]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-Pickup
[Handover]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-Handover
[HandoverKhqr]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-HandoverKhqr
[Finish]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-Finish
[BChannel]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BChannel
[BSignIn]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BSignIn
[BSales]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BSales
[BSalesBasket]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BSalesBasket
[BShop]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BShop
[BBasket]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BBasket
[BQuantity]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BQuantity
[BRemove]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BRemove
[BPlaced]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BPlaced
[BRanOut]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BRanOut
[BSaleShut]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BSaleShut
[BErrors]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BErrors
[BOrders]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BOrders
[BPart]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BPart
[BReady]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BReady
[BDone]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BDone
[BBot]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BBot
[BBotPaid]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BBotPaid
[BCode]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BCode
[BNotReady]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BNotReady
[BMenu]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BMenu
[BProfile]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BProfile
[BSoldOut]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BSoldOut
[BClosed]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BClosed
[BEmpty]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BEmpty
[BNoSales]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BNoSales
