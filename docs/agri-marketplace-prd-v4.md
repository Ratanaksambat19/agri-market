# PRD: Agri marketplace V4, pay first

| | |
|---|---|
| **Status** | Draft for team review |
| **Date** | 31 December 2026 |
| **Replaces** | PRD V3 (`agri-marketplace-prd-v3.md`, pay on pickup, 28 December 2026) |
| **Design source** | [Agri marketplace V3][canvas] (the canvas keeps its old name. Private canvas, open to the owner until shared) |
| **Technical document** | `agri-marketplace-srs-v4.md`. For the backend team: `agri-marketplace-backend-changes-v4.md` |
| **Owner** | [Name] |

## How to read this document

Every requirement has an ID, such as `SALE-3`, so tasks and the SRS can point back to it. Each one has a tag that says how settled it is:

| Tag | Meaning |
|---|---|
| **[C]** Confirmed | Stated or approved by the product owner |
| **[D]** Design | Drawn on the canvas but not separately confirmed |
| **[P]** Proposed | A rule the build needs that nobody has decided yet. Agree it before building |

Open questions are in [section 13](#13-open-questions). Each has a suggested default, so work can start before every answer is in.

---

## 1. Summary

Community farmers sell vegetables to buyers in Phnom Penh. The Phnom Penh team runs the platform: it uploads the goods, opens each sale, and hands the goods to buyers. Each sale is posted to a Telegram channel. Buyers order and **pay by KHQR** in a Telegram mini service, then collect the goods the next day at a drop-off point.

The province still collects goods from the community, checks quality and sends them to Phnom Penh. It does this **outside the platform**.

There are two products to build:

1. **Staff app** (phone only): for distributors and drop-off staff. One app, where each person sees only what their role allows.
2. **Buyer mini service** (Telegram): for buyers to browse, order, pay and show a pickup code. A Telegram channel and a bot support it.

## 2. What changed from V3

The stakeholders decided on 31 December 2026 that buyers pay online **before** the order counts. This brings back the KHQR step of V2.

| Area | V3 | V4 | Tag |
|---|---|---|---|
| When buyers pay | On pickup | Before the order is confirmed | **[C]** |
| How buyers pay | Cash or KHQR at the drop-off point | KHQR in the mini service. No cash | **[C]** |
| While the buyer pays | No hold. The order took the goods | Goods are held for 10 minutes, then go back on sale | **[D]** |
| Buyer statuses | Ordered, Ready for pickup, Paid | Paid, Ready for pickup, Collected | **[D]** |
| Buyer messages | Ready for pickup, then Paid | Paid, then Ready for pickup | **[D]** |
| Pickup code | Showed the amount to pay | Shows that the order is paid | **[D]** |
| Handover | Staff took money, chose cash or KHQR, then handed over | Staff scan, count packs and hand over. No money | **[D]** |
| Second scan | "Already paid" | "This code was already used", so goods are never given twice | **[D]** |
| Finish pickup | Showed money by cash and by KHQR | Shows packs and orders only | **[D]** |
| Numbers for the province | All orders | Paid orders only | **[P]** |

Everything else stays as in V3: who does what, roles and permissions, one basket for many sales, 1 kg packs, one Arrived button. The changes from V2 to V3 are in section 2 of PRD V3.

## 3. Goals and non-goals

### Goals

- Let the Phnom Penh team run many sales at once, from any province.
- Give the province one clear total to harvest and send after each sale closes.
- Stop overselling: buyers can never order more than is offered.
- Keep staff work to a few taps. Nobody has to understand permissions or internal statuses.
- Take every payment before goods are harvested, so nothing is prepared for an order nobody paid for.
- Tell each buyer personally when their payment has arrived, and when their goods are ready.
- Add roles, drop-off points and delivery steps later without redesigning the system.

### Non-goals

| Not included | Reason |
|---|---|
| Province or community accounts | Both work outside the platform **[C]** |
| Cash, or paying at the drop-off point | Buyers pay online first **[C]** |
| Reducing a paid order when goods are short | Staff resolve it outside the system **[C]** |
| Rules for buyers who do not collect | Left to staff **[C]**. Now that they have paid, this needs a new decision: open question 1 |
| Refunds | Outside the platform **[C]**. Open questions 1 to 3 |
| Screens for managing accounts and roles | IT staff do this **[C]** |
| Home delivery | Buyers collect their goods **[C]** |
| Desktop layout | Phone only **[C]** |

### Success measures

No targets have been set. Suggested measures to agree with the team **[P]**:

- Share of offered kg that is ordered
- Share of started payments that are finished within 10 minutes
- Share of paid orders that are collected
- Payments that need help: too late, paid twice, or no goods left
- Difference between packs expected and packs counted on arrival
- Share of Telegram messages delivered

---

## 4. Everyone involved

| Who | Khmer name | Uses the platform? | How they get in | Main job |
|---|---|---|---|---|
| Community | សហគមន៍ | No | None | Lists goods, harvests, cleans, packs in 1 kg packs |
| Province | ខេត្ត | No | None | Collects from the community, checks quality, sends to Phnom Penh |
| **Distributor** | តំណាងចែកចាយ | Staff app | Account from IT staff | Runs items, sales and orders. Sorts goods for the drop-off points |
| **Drop-off staff** | បុគ្គលិកចំណុចទទួល | Staff app | Account from IT staff | Confirms arrival, checks codes, hands over goods |
| **Buyer** | អ្នកទិញ | Telegram mini service | Their Telegram account | Orders, pays and collects |
| **IT admin** | បុគ្គលិក IT | No app screens | The organisation's admin tools | Creates accounts, gives roles and drop-off points |
| **System** | ប្រព័ន្ធ | Automatic | None | Posts to Telegram, closes sales, confirms payments, records statuses, sends messages |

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
| Check a code and hand over goods | 📍 | 📍 | — | — |
| Finish pickup | 📍 | 📍 | — | — |
| See open sales | — | — | ✅ | — |
| Order goods and pay | — | — | 👤 | — |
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
| `DELIVERY.HANDOVER` | Check a code, hand over, finish pickup | Ready for pickup | 📍 | 📍 |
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
| 7 | 1 | Buyer | Chooses a drop-off point and pays for one order by KHQR | Yes |
| 8 | 1 | System | Confirms the payment, records the order, updates the kg left, sends "Paid" | Automatic |
| 9 | 1 | Distributor | Watches paid orders by item and by buyer | Yes |
| 10 | 1 | Distributor | After closing (15:00 by default), downloads the total and sends it to the province | Download only |
| 11 | 1 | Province | Tells each community what to harvest | No |
| 12 | 1 | Community | Harvests, cleans and packs in 1 kg packs | No |
| 13 | 2 | Community | Hands goods to the province | No |
| 14 | 2 | Province | Collects and checks quality | No |
| 15 | 2 | Province | Sends the good-quality packs to Phnom Penh | No |
| 16 | 2 | Distributor | Receives, sorts by buyer, sends to the drop-off points | Sorting list only |
| 17 | 2 | Drop-off staff | Counts packs and presses **Arrived** | Yes |
| 18 | 2 | System | Records the statuses, messages each buyer | Automatic |
| 19 | 2 | Buyer | Shows the pickup code | Yes |
| 20 | 2 | Drop-off staff | Scans the code, counts the packs and hands them over | Yes |

## 7. Wording and statuses

### 7.1 Terms

| Term | Khmer | Meaning |
|---|---|---|
| Sale | ការលក់ | One offer of goods with its own number, closing time and pickup day |
| Item | ទំនិញ | A product in the shared list, reused across sales |
| Order | ការបញ្ជាទិញ | One checkout and one payment by one buyer. It can hold goods from several sales |
| Hold | — | The 10 minutes in which goods are kept for a buyer who is paying |
| Order part | — | The goods in one order that come from one sale. Used in this document and in code, never shown to users |
| Pack | កញ្ចប់ | 1 kg of one item |
| Drop-off point | ចំណុចទទួលទំនិញ | Where buyers collect. There are two today |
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

### 7.3 Buyer statuses **[D]**

| Buyer sees | Khmer | When | Telegram message |
|---|---|---|---|
| Paid | បានបង់ប្រាក់ | The payment has arrived | **Yes** |
| Ready for pickup | អាចមកយកបាន | Staff press Arrived at the buyer's point | **Yes** |
| Collected | បានទទួលទំនិញ | Staff hand over the goods | No |

- Before these, an order **waits for payment** for up to 10 minutes. It counts for nobody until it is paid, so staff never see it. After 10 minutes without payment it ends.
- Goods from different sales can be at different statuses in one order.
- An order part still not collected when staff finish pickup is saved as **Not collected** for staff. What the buyer sees then is open question 7.

> **For developers:** in V3 "Paid" was the last status, and it also meant collected. In V4 it is the first one. Anything that still reads "paid" as "finished" is wrong now.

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

Shows kg ordered against kg offered, closing time, number of buyers, the money **paid by KHQR**, the items with their price and kg ordered, and buyers per drop-off point.

- Only paid orders count **[P]**. Goods that are held for a payment are not in the numbers, but buyers cannot order them in that time.

### SALE-6 Change the closing time
Permission: `SALES.SET_CLOSING`. Screen: [Change closing time][CloseTime]

- The new time must be later than now, and on the selling day **[P]**.
- Buyers see the new time straight away, and the Telegram post is updated.
- A closed sale cannot be reopened **[P]**.

### ORDER-1 See orders
Permission: `ORDERS.VIEW`. Screens: [By item][OrdersItem], [By buyer][OrdersBuyer]

- **By item:** kg ordered against kg offered.
- **By buyer:** order number, name, drop-off point, time paid and kg.
- Shows only the goods from this sale, even when the buyer's order includes others.

### ORDER-2 Send the total to the province
Permission: `ORDERS.EXPORT`. Screen: [Closed sale][Closed]

- After closing, the screen shows the final kg for each item, and that buyers have already paid.
- A buyer who started to pay before closing can still finish. So the numbers are final **about 10 minutes after closing**, shortly after 15:10 by default. Until then the screen says that they are not final yet, and so do the files **[P]**.
- The distributor downloads Excel or PDF and sends it to the province outside the platform.
- Excel and PDF files are **always in Khmer**, whatever language the app is in **[D]**. The names of buyers stay as they are in Telegram.
- A file made before the numbers are final says so **[P]**.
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
Permission: `DELIVERY.HANDOVER`. Screens: [Pickup list][Pickup], [Code already used][HandoverUsed]

- Staff scan the pickup code, or search by order number or name.
- Each order shows its packs, and "Handed over" when done. Amounts are not shown, because staff take no money.
- A code that was **already used** gives a red warning with the time, the staff member, the packs, and "Do not hand over the goods again" **[D]**.
- Scanning also shows a clear message when the code is for another point, not ready, or not recognised **[P]**.

### DROP-4 Count and hand over **[D]**
Permission: `DELIVERY.HANDOVER`. Screen: [Count and hand over][Handover]

- Shows the order number, the buyer's name, the packs in total, that the order is paid, and the goods grouped by sale with the packs for each.
- Staff are reminded to count the packs before they press the button.
- One button, "Handed over", records it. There is nothing to choose and no money to take.
- Includes **every ready part** of the order at this point. If another part arrives later, the buyer comes back for it. It is already paid **[C]**.
- A handover cannot be undone in the app **[P]**.

### DROP-5 Finish pickup
Permission: `DELIVERY.HANDOVER`. Screen: [Finish pickup][Finish]

- Shows orders collected and packs handed over. There is no money to count **[D]**.
- Lists orders left, with their packs, that they are paid, and a button to call each buyer.
- Finishing saves the remaining orders as Not collected. What happens to the goods and the money is open question 1.
- The sale completes when every drop-off point has finished.

## 10. Buyer mini service

The product owner edited some of these screens himself on 31 December. Follow the canvas exactly **[C]**.

### BUY-1 Channel post
Screen: [Channel][BChannel]

- Each sale has its own post, with province, items, prices, quantities, closing time and pickup day.
- The button opens that sale. When the sale closes, the post is updated to say so **[P]**.

### BUY-2 Sign in
Screen: [Sign in][BSignIn]

- Buyers use their Telegram account. There is no password.
- The mini service asks for permission to send bot messages. Without it, the Paid and Ready messages cannot arrive **[P]**.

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
- One total and one button: **"Pay 22,300 ៛ by KHQR"**. The basket says nothing else about paying **[C]**.
- Goods are **not held** while they sit in the basket. The hold starts when the buyer presses the button **[P]**.
- The basket is emptied when the payment has arrived, not before **[D]**.

### BUY-6 Check the order
Screens: [Goods ran out][BRanOut], [A sale closed][BSaleShut], [Missing details][BErrors]

- The system checks every item and every closing time when the buyer presses the pay button.
- If anything has sold out or a sale has closed, **nothing is ordered and nothing is paid**. The basket is updated, says what changed, and the buyer presses the button again **[D]**.
- If all is well, the goods are held for 10 minutes and the payment screen opens.

### BUY-6a Pay by KHQR **[C]** (10 minutes **[D]**)
Screens: [Pay by KHQR][BPay], [Payment time over][BExpired], [Paid][BPlaced]

- Shows the exact amount, a KHQR code made for this order, the order number, the kg, and the time left.
- One button: **"Open banking app"**, for buyers who pay on the same phone. There is no button to save the code as a picture. The product owner removed it **[C]**.
- The screen changes to "Paid" by itself when the money has arrived. The buyer presses nothing.
- The buyer can leave and come back while there is time left. My orders shows the order as "Waiting for payment" and leads back to this screen **[P]**.
- **When the time is over**, the goods go back on sale and the screen says so. The goods stay in the basket, and one button leads back to it **[D]**.
- One order number and one pickup code, even with goods from several sales **[D]**.
- A buyer has at most one order waiting for payment. Paying for a changed basket ends the earlier one **[P]**.
- Buyers cannot cancel a paid order in the app. Staff handle it **[C]**.

**When a payment does not go as planned [P]**

| # | What happens | Rule |
|---|---|---|
| P1 | Two buyers want the last kg | The first to press the pay button holds it. The other sees what is left |
| P2 | The sale closes while a buyer is paying | The buyer can finish within the 10 minutes |
| P3 | The money arrives after the time is over, and the goods are still there | The order is restored and marked Paid |
| P4 | The money arrives after the time is over, and the goods are gone | No order. The payment is marked for the team, who contact the buyer. Open question 3 |
| P5 | The buyer pays the same code twice | One order. The second payment is marked for the team. Open question 3 |
| P6 | The payment system does not answer | The screen keeps waiting. Nothing is marked Paid without a confirmation |

### BUY-7 Follow orders
Screens: [My orders][BOrders], [Partly ready][BPart], [Ready][BReady], [Collected][BDone]

- Shows the three statuses, with one status for each sale in the order.
- A partly ready order shows what can be collected now, such as "3 of 8 kg".
- Paid and ready orders are under Current. Collected orders are under Past.

### BUY-8 Messages **[C]**
Screens: [Paid message][BBotPaid], [Ready message][BBot]

| Message | Sent when | Contains |
|---|---|---|
| Paid | The payment has arrived | Order number, amount, kg, and that another message comes when the goods are ready |
| Ready for pickup | A sale arrives at the buyer's point | Order number, sale, drop-off point, goods, that they are paid, button to the pickup code |

A buyer with goods from two sales gets one Paid message, and one Ready message for each sale. There is no message when the goods are handed over.

### BUY-9 Pickup code
Screens: [Pickup code][BCode], [Not ready yet][BNotReady]

Shows the order number, a QR code, "Already paid" with the amount, the drop-off point and the goods. It appears once something is ready.

This QR code is **not** the KHQR code. It is only for staff to scan, and no money moves with it.

### BUY-10 Menu, profile and other states
Screens: [Menu][BMenu], [Profile][BProfile], [Sold out][BSoldOut], [Closed sale][BClosed], [Empty basket][BEmpty], [No sales][BNoSales]

- Khmer and English. Khmer is the default.
- The profile keeps the phone number and usual drop-off point.

---

## 11. Rules that apply everywhere

| # | Rule | Tag |
|---|---|---|
| R1 | Money is whole riel. Quantity is whole kg | **[D]** |
| R2 | Kg paid and kg held together can never be more than kg offered | **[P]** |
| R3 | No new order starts after the closing time, even if the screen still shows the sale. A payment that has started can be finished | **[P]** |
| R4 | Only a draft can be deleted. A sale that has opened cannot, also without orders (decided 30 December) | **[C]** |
| R5 | Only drop-off staff and distributors at that point can hand over goods there | **[C]** |
| R6 | Buyer phone numbers are visible only to staff who can hand over goods at that buyer's point | **[P]** |
| R7 | Every staff action is saved with the person's name, time, and old and new values | **[P]** |
| R8 | Times are shown in Cambodia time | **[P]** |
| R9 | An order is Paid only when the payment system confirms it. No person can mark it Paid in the app | **[P]** |
| R10 | A pickup code hands over the same goods once | **[D]** |

## 12. Build order **[P]**

Most of V3 is built, with a mock server in place of the backend. V4 changes it in this order:

| Step | Covers | Done when |
|---|---|---|
| 1. Agree | Open questions 1 to 5, and the endpoint changes with the backend team | The answers are written into this document |
| 2. Pay first | BUY-5, BUY-6, BUY-6a, BUY-8 | A buyer pays with a test KHQR, and an unpaid order gives its goods back after 10 minutes |
| 3. Staff numbers | SALE-5, ORDER-1, ORDER-2 | Only paid orders count, and the total is marked final after the last hold ends |
| 4. Handover without money | DROP-3 to DROP-5, BUY-7, BUY-9 | A sale runs from Draft to Completed, and the second scan of a code is refused |

The SRS has the technical side, and the V4 task list has the frontend tasks.

## 13. Open questions

**Questions 1 to 5 are new and need the stakeholders.** Money is now taken before the goods exist, so each has a cost if it stays open.

| # | Question | Affects | Suggested default |
|---|---|---|---|
| 1 | A buyer has paid but never collects. Do they get the money back, get the goods another day, or neither? | DROP-5, BUY-7 | None. Needs a decision |
| 2 | Goods arrive short, or their quality is bad, and the buyer has paid. Who pays back, how much, and how fast? | DROP-4 | Staff note it and the team pays back outside the app |
| 3 | Money arrives too late or twice, and there are no goods for it. Who finds these payments and pays them back? | BUY-6a | The system marks them, and one named person checks the list each day |
| 4 | Which bank account receives the KHQR money: one for the organisation, or one for each drop-off point? | BUY-6a | One account for all |
| 5 | How does the system learn that a payment arrived, and who gives us access? | BUY-6a | The Bakong Open API, or the payment service of a bank. See SRS decisions T6 and T7 |
| 6 | Is 10 minutes the right time? | BUY-6a | Yes. It is one setting and can be changed later |
| 7 | What does a buyer see when goods were not collected? | BUY-7 | The order moves to past orders, marked "Not collected". The text depends on question 1 |
| 8 | A buyer pays on the same phone, and their bank app does not open from the button. What can they do? The button to save the code was removed | BUY-6a | They take a screenshot. Test with the most used bank apps before launch |
| 9 | Can a sale opened by mistake be cancelled? After the first payment this means paying back | SALE-4 | Not in the first version. The distributor sets an earlier closing time |
| 10 | Can a distributor open a sale before its selling day? | SALE-4 | No. It stays a draft until that morning |
| 11 | What happens to a sale that closes with no paid orders? | SALE-1 | It moves straight to Completed |
| 12 | Who updates drop-off point addresses and opening hours? | BUY-5 | IT staff |
| 13 | How long are buyer details, orders and payments kept? | All | Follow the organisation's policy |

Closed since V3: the KHQR account of each point, a wrong payment method, and whether a phone number is needed (yes, it is the only way to reach a buyer who has paid and does not come).

## 14. Design gaps

Needed by the requirements but not drawn on the canvas:

- "Waiting for payment" in My orders, and the way back to the payment screen
- "Not final yet" on a closed sale, while the last payments can still arrive
- A payment that arrived when the goods were gone (P4), for the buyer and for the team
- Buyer view of a Not collected order
- Handover for a partly ready order
- Failed Telegram posts and failed buyer messages
- Switching between drop-off points, for someone who works at both

Built since V3 without a drawing: staff sign-in, deleting a draft, scan problems, loading, offline and error states.

## 15. Screen index

| Page | Screens |
|---|---|
| [Flow](https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#page-flow) | 1 |
| [Distributor](https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#page-distributor) | 17 |
| [Drop-off staff](https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#page-dropoff) | 8 |
| [Buyer](https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#page-buyer) | 30 |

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
[HandoverUsed]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-HandoverUsed
[Finish]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-Finish
[BChannel]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BChannel
[BSignIn]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BSignIn
[BSales]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BSales
[BSalesBasket]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BSalesBasket
[BShop]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BShop
[BBasket]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BBasket
[BQuantity]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BQuantity
[BRemove]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BRemove
[BPay]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BPay
[BExpired]: https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM#artboard-BExpired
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
