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

```bash
curl -X POST localhost:3000/__mock/reset -d '{ "scenario": "day2" }'
curl -X POST localhost:3000/__mock/next -d '{ "status": 409, "code": "CHANGED", "method": "POST", "path": "/api/v1/staff/sales/SO-0033/publish" }'
```

- **One request.** Apps load data again in the background, and that can use up a planned failure. So give `path`, `method` or both. The failure then waits for that request, and others work normally. `path` is the whole address, without the part after `?`. `method` is in capitals. A new `next` replaces the one that waits, and a reset removes it.

- **Sessions.** Each `mock-session` cookie has its own data, controls and clock. A browser test sets a new one, so tests can run together. Without the cookie everyone shares one set, so an order from the buyer app can show in the staff app.
- **Clock.** A scenario starts at its own time today or tomorrow, then the time runs normally. `X-Server-Time` gives it on every answer.
- **Old data.** After 3 hours without a request, a session starts again with `day1`.

The apps forward `/__mock` with a rewrite. **A production build leaves it out**, unless `MOCK_CONTROLS=true` is set while building. The browser tests do that, because they test a production build. The buyer app also has it in a demo build, for the demo panel. All settings are in the [main README](../../README.md#settings-for-a-build).

## Where things are

| File in `src/` | What |
|---|---|
| `routes/` | The endpoints, one file for each area |
| `views/` | Turn the state into the answers in `@agri/api` |
| `state.ts` | What the mock remembers. `move()` is the only way to change a status |
| `fixtures.ts`, `fixtureOrders.ts` | The sample data and the scenarios |
| `auth.ts` | Who may call what. Put `requires(...)` on every staff endpoint |
| `sessions.ts`, `clock.ts` | One set of data and one clock for each session |
| `photos.ts` | Uploaded photos and the photos of the sample items |

**Some changes are not saved yet.** They only return the right answer, and tasks MOCK-1 to MOCK-6 save them. The top of each file in `routes/` says what is missing. Each task changes only its own file there, and the shared tests in `src/` stay as they are:

- Change the state, and every other endpoint follows. The views need no change.
- `closeDueSales` and `closeSale` in `sales.ts`, `arrive` in `deliveries.ts` and `takePayment` in `pickup.ts` are called from other files. Keep their arguments, and fill in what they do.

`contract.test.ts` calls every function of the API client and checks the answers with TypeScript. `access.test.ts` has a table of every person and endpoint.
