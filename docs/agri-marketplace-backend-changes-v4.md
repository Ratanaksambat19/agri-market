# Backend changes for V4: pay first

| | |
|---|---|
| **Date** | 31 December 2026 |
| **For** | Backend team of `api.vengteu.dev` |
| **Why** | Stakeholders decided that buyers pay online by KHQR before the order counts. Cash is gone |
| **Details** | `agri-marketplace-srs-v4.md`, sections 7.3 and 8.2 to 8.6. This page lists only what changes in the API of today |

## The change in one minute

| Today | V4 |
|---|---|
| `POST /buyer/orders` takes the goods at once | It **holds** them for 10 minutes and returns a KHQR code |
| Buyer pays staff at pickup. Staff send `method` and `expectedAmount` | The payment system confirms the payment. Staff only hand over |
| `ordered` → `ready_for_pickup` → `paid` | `awaiting_payment` → `paid` → `ready_for_pickup` → `collected` |
| Total is final at the closing time | Total is final when the last hold after closing has ended |

> **`paid` changes its meaning.** Today it is the last status: paid and collected. In V4 it is the first status of an order that counts, and `collected` is the last. Please release this together with the new apps.

## Checklist

**Paying**

- [ ] 1. Choose the payment system and get test access (question 1)
- [ ] 2. `payment` table and a `payments` module behind one interface, with a fake provider for tests
- [ ] 3. `held_kg` on sale items. `ordered_kg + held_kg` can never be more than `offered_kg`
- [ ] 4. `POST /buyer/orders` holds the goods, makes the KHQR code and returns `awaiting_payment`
- [ ] 5. One waiting order for each buyer. A new one ends the earlier one, after one last check that it was not paid
- [ ] 6. Confirm a payment: held kg becomes ordered kg, the order becomes `paid`, the pickup token is made, `bot.paid` goes out
- [ ] 7. End a hold after 10 minutes, after one last check. The goods go back on sale
- [ ] 8. Late, double and wrong payments: save with a reason and alert the team

**Sales and orders for staff**

- [ ] 9. Every staff number, list and file counts **paid orders only**
- [ ] 10. `final` on a sale, and deliveries are created when the total is final

**Handover**

- [ ] 11. `handover` takes only `partIds`. Parts become `collected`. No message to the buyer
- [ ] 12. A used code gives `ALREADY_COLLECTED` with time, name and packs
- [ ] 13. Money and payment method leave the pickup list, the summary and finish

**Also still open from V3**

- [ ] 14. Optional `pricePerKg` in `SaleItemInputDto`
- [ ] 15. Excel and PDF always in Khmer, with a Khmer font inside the PDF
- [ ] 16. `photoUrl` in the items of a delivery and the lines of a handover
- [ ] 17. New: `shortName` for a drop-off point, such as "សែនសុខ". The order cards on the canvas use it

## Endpoints that change

### `POST /buyer/orders`

The body and the `Idempotency-Key` stay the same. New in the answer: `status`, `paidAt` and `payment`.

```json
{
  "number": "0147",
  "status": "awaiting_payment",
  "totalKg": 8,
  "totalAmount": 22300,
  "readyKg": 0,
  "placedAt": "2026-12-28T04:38:00Z",
  "paidAt": null,
  "payment": {
    "status": "waiting",
    "amount": 22300,
    "qr": "00020101021230...",
    "deepLink": "https://...",
    "expiresAt": "2026-12-28T04:48:00Z"
  },
  "parts": [{ "saleNumber": "SO-0031", "status": "awaiting_payment", "amount": 15500 }]
}
```

(`dropoffPoint`, `phone` and the other fields of a part stay as today.)

| Answer | When |
|---|---|
| `201` | New order, goods held |
| `200` | Same key as before: the same order as it is **now**, so it can be `paid` or `expired` |
| `409 BASKET_CHANGED` | As today. Nothing is held |
| `409 ORDER_PAID` `{ orderNumber }` | The buyer's earlier waiting order was paid in the meantime |
| `503 PAYMENT_UNAVAILABLE` | No KHQR code could be made. Nothing is held |

### `GET /buyer/orders/{number}`

- The same shape. The app asks every 3 seconds while the status is `awaiting_payment`.
- If the last check with the payment system is more than 3 seconds old, this call checks again. So the buyer sees "Paid" soon after coming back from the bank app.
- `qr` and `deepLink` are `null` once the order is paid or expired.
- An `expired` order can be read here, but is **not** in the list of `GET /buyer/orders`. A waiting one is in the list.

### `GET /buyer/orders/{number}/pickup-code`

`readyAmount` goes away. The token exists only after payment.

### `GET /buyer/sales`, `GET /buyer/sales/{number}`

The same shape. `leftKg` is now offered, minus ordered, minus held.

### Staff: sales and orders

| Endpoint | Change |
|---|---|
| `GET /staff/sales`, `/staff/sales/{number}` | `orderedKg`, `buyerCount`, `orderCount`, `totalAmount` count paid orders only. New: `final: boolean` |
| `GET /staff/sales/{number}/order-totals` | `final` is true when the sale is closed **and** no order waits for payment |
| `GET /staff/sales/{number}/orders` | Paid orders only. `placedAt` becomes `paidAt` |
| `POST /staff/sales/{number}/exports` | Paid orders only. The files say "not final" until `final` is true |
| `GET /staff/deliveries` | A sale appears when its total is final |

### Staff: pickup

| Endpoint | Change |
|---|---|
| `GET /staff/deliveries/{number}/{pointId}/orders` | `amount`, `method` and `paidAt` go away. New: `collectedAt` |
| `POST /staff/points/{pointId}/scan` | Used code: `409 ALREADY_COLLECTED` `{ orderNumber, buyerName, packs, collectedAt, collectedBy }` |
| `GET .../orders/{orderNumber}/handover` | `amount` goes away, on the order and on each part. New: `paidAt` on the order, `packs` on each part |
| `POST .../orders/{orderNumber}/handover` | Body `{ partIds }` with `Idempotency-Key`. Answer `{ orderNumber, packs, collectedAt, collectedBy }` |
| `GET .../summary`, `POST .../finish` | `money` goes away. `amount` of an order left goes away |

`POST .../handover` gives `409 PARTS_CHANGED` when the ready parts are not the ones in `partIds`. It replaces `AMOUNT_CHANGED`. `ALREADY_COLLECTED` replaces `ALREADY_PAID`.

## Types

The frontend will use exactly these. Tell us before building if a name should be different.

```ts
type PartStatus  = 'awaiting_payment' | 'expired' | 'paid' | 'ready_for_pickup' | 'collected' | 'not_collected';
type OrderStatus = 'awaiting_payment' | 'expired' | 'paid' | 'partly_ready' | 'ready_for_pickup' | 'collected' | 'past';

interface OrderPayment {
  status: 'waiting' | 'paid' | 'expired';
  amount: number;            // whole riel, always the same as totalAmount
  qr: string | null;         // the text inside the KHQR code. The app draws the picture
  deepLink: string | null;   // opens a bank app on the same phone
  expiresAt: string;         // ISO time. The KHQR code itself ends at the same time
}

// Buyer
interface BuyerOrder     { /* as today, without readyAmount */ paidAt: string | null; payment: OrderPayment }
interface BuyerOrderPart { /* as today, without paidAt and paymentMethod */ collectedAt: string | null }
interface PickupCode     { token: string; orderNumber: string }

// Staff
interface SaleSummary    { /* as today */ final: boolean }
interface SaleOrder      { orderNumber: string; buyerName: string; dropoffPoint: Ref; paidAt: string; kg: number; amount: number }
interface PickupRow      { orderNumber: string; buyerName: string; packs: number; status: PartStatus; collectedAt: string | null; messageFailed: boolean; phone: string | null }
interface HandoverPart   { id: string; saleNumber: string; saleName: string; status: PartStatus; packs: number; lines: HandoverLine[] }
interface Handover       { orderNumber: string; buyerName: string; paidAt: string; packs: number; parts: HandoverPart[]; laterParts: HandoverPart[] }
interface HandoverInput  { partIds: string[] }
interface HandoverResult { orderNumber: string; packs: number; collectedAt: string; collectedBy: string }
interface OrderLeft      { orderNumber: string; buyerName: string; phone: string; packs: number }
interface PickupSummary  { ordersCollected: number; ordersLeft: OrderLeft[] }
interface FinishResult   { status: DeliveryStatus; ordersCollected: number; ordersNotCollected: number; saleCompleted: boolean }
```

New error codes: `ORDER_PAID`, `PARTS_CHANGED`, `ALREADY_COLLECTED` (409), `PAYMENT_UNAVAILABLE` (503). Not used any more: `AMOUNT_CHANGED`, `ALREADY_PAID`, `PaymentMethod`.

## Rules that are easy to get wrong

1. **Only the payment system makes an order paid.** Not the app, not staff, not the link that brings the buyer back.
2. **Confirming twice changes nothing.** The same payment can be seen by the job, by B08 and by a webhook in the same second.
3. **Ask one last time before ending a hold.** If the payment system does not answer, wait up to 2 minutes more.
4. **Late money is normal.** If goods are left and the total is not final, the order comes back to life. If not, save it as `needs_help`.
5. **One KHQR code may be paid twice.** One bank's guideline says so. The second payment is `needs_help`, not a second order.
6. **An unpaid order does not exist for staff.** It is in no list, no number and no file.
7. **A buyer never sees the pickup code before the goods are ready**, and it is never the same picture as the KHQR code.

## Tests we would like to see

- 50 buyers want the last 10 kg: exactly 10 kg held. Four of them never pay: their kg are on sale again after the hold.
- Paid in the last second, 5 seconds late with goods left, 5 seconds late without.
- Same key twice, same confirmation twice: one order, stock moved once, one message.
- Closing at 15:00, order at 14:59, paid at 15:08: in the final total. No delivery exists before that.
- Two staff hand over the same order: one `200`, one `409 ALREADY_COLLECTED`.

## Questions for you

| # | Question | Our suggestion |
|---|---|---|
| 1 | Which payment system: Bakong Open API, or a bank's service? Who asks for the access, and how long does it take? | Bakong Open API. Ask now, because everything else waits for it |
| 2 | Does the KHQR code really stop working at its end time in all bank apps? | Test it. Rules 3 and 4 cover the rest |
| 3 | Can you give `deepLink`, and which bank apps open with it? | Needed for buyers who pay on the same phone. There is no "save the picture" button |
| 4 | How often may we ask the payment system about one payment? | Every 3 seconds for 10 minutes, or many at once in one call |
| 5 | Is there test data with V3 orders in the database that must be kept? | No. Empty it before the release |
| 6 | How do we test without real money? | A fake provider in the test environment, with a call that marks a payment as paid, late or paid twice |
| 7 | When can each part be ready? | The apps can start now on the mock server, but both must go live together |
