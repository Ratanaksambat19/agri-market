# Mock API

Answers every endpoint of the backend at its real address, `/api/v1`, with sample data. Both apps work with it until the backend is ready.

`pnpm dev` at the root starts it on port 4000, together with the apps. To run it alone, use `pnpm --filter mock-api dev`. `PORT` changes the port.

## Sign in

Send the name of a person as the token: `Authorization: Bearer distributor`.

| Token | Person |
|---|---|
| `distributor` | Distributor with no drop-off point |
| `distributor-sen-sok` | Distributor who also works at Sen Sok |
| `dropoff-sen-sok` | Drop-off staff at Sen Sok |
| `dropoff-both` | Drop-off staff at both points |
| `viewer` | May look, but change nothing |
| `dara` | Buyer. In the buyer app, send `mock:dara` as `initData` |

Every other buyer in the sample data works too, such as `mealea`.

## Test controls

| Request | Does |
|---|---|
| `GET /__mock` | Shows the scenario and the mock's time |
| `POST /__mock/reset` `{ "scenario": "day2" }` | Loads a scenario, and stops a delay or failure. Names: `day1`, `day1-closed`, `day2`, `day2-pickup`, `day2-finish`, `empty` |
| `POST /__mock/next` `{ "status": 409, "code": "CHANGED", "details": {} }` | Makes the next API request fail once. Leave out `code` for an error that does not come from our API. Add `path` and `method` to choose the request |
| `POST /__mock/delay` `{ "ms": 2000 }` | Slows every answer, up to a minute. `0` turns it off |

These play the staff side and Telegram, for the demo of the buyer app. They also help a test to get to a state quickly.

| Request | Does |
|---|---|
| `POST /__mock/close-sale` `{ "saleNumber": "SO-0031" }` | Closes an open sale now. Its closing time becomes now too |
| `POST /__mock/sell-out` `{ "saleNumber": "SO-0031", "saleItemId": "si_1" }` | Another buyer orders everything that is left of the item. Without `saleItemId` it takes the first item that has something left. Answers `null` when nothing is left |
| `POST /__mock/arrive` `{ "saleNumber": "SO-0031", "pointId": "sen_sok" }` | Presses Arrived with every pack there. Without `pointId`, at each point that still waits. The sale must be closed |
| `POST /__mock/pay` `{ "orderNumber": "0147", "method": "KHQR" }` | Takes the payment for everything in the order that is ready. `method` is `CASH` when it is left out |
| `POST /__mock/fail-post` `{ "saleNumber": "SO-0031" }` | The Telegram post of an opened sale did not go out: `channelPost` is `failed` until a reset |
| `GET /__mock/channel` | The posts in the Telegram channel, newest first |
| `GET /__mock/bot?buyer=mealea` | The messages in a buyer's chat with the bot, oldest first. Without `buyer`, Dara's. A message that failed is not there |

```bash
curl -X POST localhost:3000/__mock/reset -d '{ "scenario": "day2" }'
curl -X POST localhost:3000/__mock/next -d '{ "status": 409, "code": "CHANGED", "method": "POST", "path": "/api/v1/staff/sales/SO-0033/publish" }'
```

- **One request.** Apps load data again in the background, and that can use up a planned failure. So give `path`, `method` or both. The failure then waits for that request, and others work normally. `path` is the whole address, without the part after `?`. `method` is in capitals. A new `next` replaces the one that waits, and a reset removes it.

- **Sessions.** Each `mock-session` cookie has its own data, controls and clock. A browser test sets a new one, so tests can run together. Without the cookie everyone shares one set, so an order from the buyer app can show in the staff app.
- **Clock.** A scenario starts at its own time today or tomorrow, then the time runs normally. `X-Server-Time` gives it on every answer.
- **Old data.** After 3 hours without a request, a session starts again with `day1`. A test that moves the clock further than that must send a request on the way.
- **Limits.** A buyer may send 60 requests a minute, and 10 of them may be orders. After that the answer is `429 TOO_MANY_REQUESTS`. A reset starts the count again.

The apps forward `/__mock` with a rewrite. **A production build leaves it out**, unless `MOCK_CONTROLS=true` is set while building. The browser tests do that, because they test a production build. The buyer app also has it in a demo build, for the demo panel. All settings are in the [main README](../../README.md#settings-for-a-build).

## Where things are

| File in `src/` | What |
|---|---|
| `routes/` | The endpoints, one file for each area |
| `views/` | Turn the state into the answers in `@agri/api` |
| `exports/` | Make the Excel and PDF files. `table.ts` chooses the rows, `xlsx.ts` and `pdf.ts` write the file. Both are always in Khmer. The PDF has the font in `fonts/` inside, a TTF because pdfkit draws a WOFF2 wrongly |
| `state.ts` | What the mock remembers. `move()` is the only way to change a status |
| `fixtures.ts`, `fixtureOrders.ts` | The sample data and the scenarios |
| `auth.ts` | Who may call what. Put `requires(...)` on every staff endpoint |
| `sessions.ts`, `clock.ts` | One set of data and one clock for each session |
| `photos.ts` | Uploaded photos and the photos of the sample items |

**Every change is saved, and every other endpoint follows**, because the answers in `views/` are worked out from the state. An order in the buyer app takes the kg from the sale, shows in the staff app, and can be paid for after the goods have arrived.

- A sale closes by itself at its closing time, on the mock's clock. The first request after that closes it and makes its deliveries.
- Placing an order and taking a payment need an `Idempotency-Key`. The same key gives the first answer again and changes nothing. A payment key with other goods is refused.
- Status changes follow the SRS. A step that is not allowed gives `409 INVALID_STATUS`, with the present status in `details.status`.
- Nothing is sent to Telegram. The post of a sale counts as sent by the next request, and a bot message fails for a buyer who blocked the bot, such as Mealea.
- Pickup codes are easy to guess, such as `mock-pickup-0147`. The real ones are random.
- An export link works for 10 minutes on the mock's clock, and only until the server stops.
- Nothing is written to disk. A restart of the server loses every change.

`closeDueSales` and `closeSale` in `sales.ts`, `arrive` in `deliveries.ts` and `takePayment` in `pickup.ts` are also called from other files, so keep their arguments.

`contract.test.ts` calls every function of the API client and checks the answers with TypeScript. `access.test.ts` has a table of every person and endpoint.
