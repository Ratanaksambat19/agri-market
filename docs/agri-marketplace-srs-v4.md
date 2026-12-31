# SRS: Agri marketplace V4, pay first

| | |
|---|---|
| **Status** | Draft for tech lead review |
| **Date** | 31 December 2026 |
| **Readers** | Tech lead, frontend developers, backend developers |
| **Replaces** | `agri-marketplace-srs-v3.md` (pay on pickup) |
| **Business document** | `agri-marketplace-prd-v4.md`. Requirement IDs such as `SALE-4` point there |
| **Design source** | [Agri marketplace V3](https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM). The canvas keeps its old name |
| **For the backend team** | `agri-marketplace-backend-changes-v4.md`: only what changes, with the exact types |
| **Task list** | `agri-marketplace-frontend-tasks-v4.md` for this change. `agri-marketplace-frontend-tasks.md` for the rules and everything built before |
| **Existing code** | `nbc-agri-market`: both apps and a mock server, built on the V3 flow. The real API also follows V3 today |

## What changed from V3

| Part | Change | Section |
|---|---|---|
| Order | Starts as `awaiting_payment` with a hold of 10 minutes. It becomes `paid` or `expired` | 7.3, 8.2 |
| Payment | Online by KHQR, confirmed by the payment system. No cash, and staff never record money | 8.2a |
| Stock | `held_kg` next to `ordered_kg` | 6, 8.2 |
| Closing | The total is final when the last hold ends, not at the closing time | 8.3 |
| Handover | No method and no amount. Once for each part | 8.5 |
| Statuses | `paid` is now the **first** status of an order that counts. The last one is `collected` | 7.3 |
| Messages | `bot.paid` after the payment, `bot.ready` after arrival | 10.1 |

> **The word `paid` changes its meaning.** In V3 it was the last status: paid and collected. Backend and frontend must change together, or orders that nobody collected yet show as finished.

## Where to start

| You are | Read first |
|---|---|
| Tech lead | [2 Architecture](#2-architecture), [14 Decisions to make](#14-decisions-to-make) |
| Backend | `agri-marketplace-backend-changes-v4.md`, then [4 Authorization](#4-authorization), [5 Actions](#5-action-binding-matrix), [6 Data model](#6-data-model), [7 States](#7-state-machines), [8 Flows](#8-technical-flows), [9 API](#9-api) |
| Frontend, staff app | [4.5 Permissions in the frontend](#45-permissions-in-the-frontend), [5 Actions](#5-action-binding-matrix), [11.1 Staff app](#111-staff-app) |
| Frontend, buyer app | [3.2 Buyer sign-in](#32-buyers), [9.3 Buyer endpoints](#93-buyer-endpoints), [8.2a Paying](#82a-pay-by-khqr-s07-s08), [11.2 Buyer app](#112-buyer-app) |

**How settled things are.** Business rules come from the PRD and keep its tags there. Technical choices in this document are **proposals** unless marked **[C]** confirmed. The choices that matter most are listed in section 14.

---

## 1. Scope

**In scope:** staff app, buyer mini service, backend API, background jobs, Telegram channel and bot, **online payment by KHQR**, roles and permissions, Excel and PDF export.

**Out of scope:** province and community access, cash, paying money back, changing an order after it is paid, admin screens.

### Terms used in code

| Term | Code name | Meaning |
|---|---|---|
| Item | `Item` | Product in the shared list |
| Sale | `Sale` | One offer of goods |
| Sale item | `SaleItem` | An item inside a sale, with its own copied name and price |
| Drop-off point | `DropoffPoint` | Where buyers collect |
| Delivery | `SaleDelivery` | One sale at one drop-off point. Holds the delivery status |
| Order | `Order` | One checkout by one buyer, for one drop-off point |
| Order part | `OrderPart` | The goods in an order that come from one sale. Holds the buyer status |
| Hold | `heldKg`, `expiresAt` | Goods kept for 10 minutes while a buyer pays |
| Payment | `Payment` | One KHQR code for one order, and what the payment system said about it |
| Handover | `Handover` | One time that goods were given to a buyer. An order has more than one when its sales arrive on different days |
| Pack | — | 1 kg. Packs and kg are always the same number |

`OrderPart` exists because one order can hold goods from several sales, and each sale arrives on its own.

---

## 2. Architecture

### 2.1 Overview

```mermaid
flowchart LR
  subgraph People
    D[Distributor]
    P[Drop-off staff]
    B[Buyer]
    IT[IT staff]
  end
  subgraph Telegram
    CH[Channel]
    BOT[Bot]
  end
  SA[Staff app<br/>Next.js, phone web]
  BA[Buyer mini service<br/>Next.js, inside Telegram]
  KC[Keycloak<br/>staff sign-in]
  API[API<br/>NestJS]
  W[Worker<br/>NestJS, same code]
  DB[(PostgreSQL)]
  Q[(Redis queue)]
  S[(File storage)]
  PAY[KHQR payment system<br/>Bakong or a bank]

  D --> SA
  P --> SA
  B --> CH
  B --> BA
  CH -->|opens| BA
  IT --> KC
  SA -->|OIDC| KC
  SA --> API
  BA --> API
  API --> DB
  API --> S
  API --> Q
  Q --> W
  W --> DB
  W --> S
  W --> BOT
  W -->|"was it paid?"| PAY
  B -->|pays in a bank app| PAY
  W --> CH
  BOT -->|webhook| API
  BOT --> B
```

### 2.2 Parts

| Part | Suggested technology | Why |
|---|---|---|
| Buyer mini service | Next.js 16, React 19, TanStack Query, Zustand, Tailwind 4, i18next | Already in the demo |
| Staff app | The same stack, as a second app in the same repository | Different users, sign-in and release schedule |
| API and worker | NestJS, TypeScript | One language across the team |
| Staff sign-in | Keycloak, OpenID Connect | Reuse what the organisation runs, if allowed |
| Database | PostgreSQL | Transactions and row locks are needed for stock and payment |
| Queue | Redis with BullMQ | Delayed jobs, retries and rate limits |
| Files | S3-compatible storage | Item photos and exports |

### 2.3 Repositories

Two repositories: one for both frontends, one for the backend **[C]**.

| Repository | Contains |
|---|---|
| `nbc-agri-market` (exists) | Buyer app, staff app and the code they share, as a pnpm workspace |
| `nbc-agri-api` (new) | API, worker, database migrations, OpenAPI file |

```
nbc-agri-market/
  apps/
    buyer/      Telegram mini service. Today's code moves here
    staff/      Distributor and drop-off staff
    mock-api/   Answers every endpoint until the backend is ready. Never deployed to production
  packages/
    access/     The permission hook and buttons, used by both apps
    ui/         Buttons, cards, sheets, status chips, icons, color tokens
    api/        Types generated from the OpenAPI file, ApiError
    shared/     Riel, kg and date formatting, i18n setup, shared Khmer and English words
  pnpm-workspace.yaml
```

**Why one frontend repository:** both apps use the same colors, product rows, photos and Khmer wording. One pull request can update both when the API changes.

**Why still two apps:** they have different users, sign-in and release times. Staff code never ships to buyers, and access to the staff site can be limited separately.

**Rules**

- Apps import from packages. Packages never import from apps, and one app never imports from the other. Enforce this with a lint rule.
- Packages hold no Telegram or Keycloak code. `lib/telegram` stays in `apps/buyer`, and Keycloak sign-in stays in `apps/staff`.
- `packages/access` holds the permission check that both apps share (4.5). Each app gives it its own list of actions.
- Move code into a package when the second app needs it, not before.
- Each app builds and deploys on its own. A change in a package runs the tests of both apps.
- The API build publishes the OpenAPI file. `packages/api` generates types from a fixed version of it and commits the result. The build fails when an app uses a field the API does not have.

**Moving the demo**

1. Move the current code to `apps/buyer` with `git mv`, in a pull request that changes nothing else. Point its deployment at the new folder.
2. Add `packages/api` and `packages/shared`.
3. Create `apps/staff`, and move components into `packages/ui` as it needs them.

| Components in `src/components` today | Action |
|---|---|
| `Button`, `Card`, `ChoiceCard`, `Message`, `ProductPicture`, `RichText`, `Toast`, `icons` | Share first. They import no app code |
| `Sheet`, `Skeleton` | Share after the i18n setup moves to `packages/shared` |
| `TabBar`, `ScreenTransition` | Share together. `TabBar` takes its tabs from each app |
| `useSwipeBack` | Share, so both apps go back with the same gesture. The Telegram check becomes a prop |
| `StatusChip` | Share after it takes a label and color, not a buyer `OrderStatus` |
| `QueryState` | Share after `ApiError` moves to `packages/api` |
| `Screen` | Share the plain layout. Telegram, menu and demo parts stay in the buyer app |
| `AppGate`, `AppMenu`, `Avatar`, `Providers`, `QuantityControl`, `usePreload` | Stay in the buyer app |

**Setup notes:** list the packages in `transpilePackages` in each app's `next.config.ts`. Tailwind 4 also needs an `@source` line in each app's CSS that points to `packages/ui`, or the shared components lose their styles.

### 2.4 Backend modules

```mermaid
flowchart TB
  AUTH[auth] --> ACCESS[access<br/>roles, permissions, points]
  ITEMS[items] --> ACCESS
  SALES[sales] --> ACCESS
  ORDERS[orders] --> ACCESS
  DELIVERY[deliveries] --> ACCESS
  SALES --> ITEMS
  ORDERS --> SALES
  DELIVERY --> SALES
  DELIVERY --> ORDERS
  ORDERS --> PAY[payments]
  SALES --> OUT[outbox]
  DELIVERY --> OUT
  PAY --> OUT
  OUT --> TG[telegram]
  EXP[exports] --> ORDERS
  AUDIT[audit]
```

| Module | Owns |
|---|---|
| `auth` | Staff token check, buyer session from Telegram |
| `access` | Roles, permissions, drop-off point assignment, the permission guard |
| `items` | Item list and photos |
| `sales` | Sales, sale items, opening, closing time |
| `orders` | Placing orders, stock, order parts, pickup codes |
| `deliveries` | Delivery status for each point, arrival, handover, finish |
| `payments` | KHQR codes, checking and confirming payments, holds that end, payments that need help. The only module that talks to the payment system |
| `telegram` | Channel posts, bot messages, webhook |
| `exports` | Excel and PDF files |
| `outbox`, `audit` | Reliable events, action history |

### 2.5 Main principles

1. **Check permissions, never role names.** `if (role === 'distributor')` must not appear in any codebase.
2. **The server decides.** The frontend hides buttons to keep screens simple, not to protect data.
3. **Status changes go through one place**, so a rule is written once.
4. **Telegram never blocks staff.** Messages go through the outbox. A Telegram problem cannot stop a sale opening or goods being handed over.
5. **Actions are safe to repeat.** Phones lose signal, so pressing twice must not order, hand over or message twice.
6. **Only the payment system says that an order is paid.** Never the buyer app, never staff, never a returning link.

---

## 3. Authentication

### 3.1 Staff

- Sign-in uses Keycloak with the authorization code flow and PKCE.
- Keycloak answers **who the person is**. The application database answers **what they can do**.
- The API checks the token's signature, issuer, audience and expiry on every request, then finds the staff member by the token's `sub`.
- A valid token with no active `staff` row gets `403 ACCOUNT_NOT_SET_UP`.
- Roles and points are read from the database, with a cache of up to 60 seconds. Removing access works within a minute, without waiting for the token to expire.

**Creating an account, by IT staff:**

1. Create the user in Keycloak.
2. Run the admin command with the Keycloak user ID, name, role and drop-off points.

```bash
pnpm staff:add --sub <keycloak-id> --name "Sophea" --role dropoff_staff --points sen_sok
```

There are no admin screens **[C]**. The command writes to the audit log like any other action.

### 3.2 Buyers

Telegram signs the data it gives the mini service. The server must check that signature before trusting any buyer.

```mermaid
sequenceDiagram
  participant B as Buyer
  participant T as Telegram
  participant M as Mini service
  participant A as API
  B->>T: Tap "Order from this sale"
  T->>M: Open with initData and start_param
  M->>A: POST /buyer/session { initData }
  A->>A: Check signature and auth_date
  A->>A: Create or update buyer
  A-->>M: Session token, buyer, canMessage
  M->>T: requestWriteAccess()
  T-->>M: Allowed or refused
  M->>A: PATCH /buyer/me { canMessage }
```

**Checking `initData`** ([Telegram documentation](https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app)):

1. Parse the query string. Take out `hash`.
2. Sort the remaining fields by name and join them as `key=value`, one per line.
3. `secret = HMAC_SHA256(key: "WebAppData", message: botToken)`
4. `expected = hex(HMAC_SHA256(key: secret, message: dataCheckString))`
5. Compare with `hash` using a constant-time comparison.
6. Refuse if `auth_date` is too old. Telegram sets no limit, so use 1 hour.

Then:

- Issue a session token valid for 12 hours, kept **in memory** in the mini service. It is requested again each time the service opens.
- Never use `initDataUnsafe` for anything except showing a name early.
- Trust `canMessage` only as a hint. The real answer is whether sending works.

---

## 4. Authorization

### 4.1 Model

```mermaid
flowchart LR
  ST[Staff] -->|has one| R[Role]
  R -->|has many| RP[Role permission<br/>permission + scope]
  ST -->|works at| PT[Drop-off points]
```

Each role permission has a **scope**:

| Scope | Meaning |
|---|---|
| `ALL` | Works on every record |
| `ASSIGNED_POINTS` | Works only when the record's drop-off point is in the person's list |

Buyers are not part of this model. A buyer can only reach their own data, checked by `order.buyer_id`.

### 4.2 Permissions

```ts
export const PERMISSIONS = [
  'ITEMS.VIEW', 'ITEMS.CREATE', 'ITEMS.EDIT',
  'SALES.VIEW', 'SALES.CREATE', 'SALES.EDIT', 'SALES.PUBLISH', 'SALES.SET_CLOSING',
  'ORDERS.VIEW', 'ORDERS.EXPORT',
  'DELIVERY.VIEW', 'DELIVERY.ARRIVE', 'DELIVERY.HANDOVER',
  // Kept for DELIVERY_MODE=FULL. No role has these today.
  'DELIVERY.RECEIVE', 'DELIVERY.PACK', 'DELIVERY.DISPATCH', 'DELIVERY.READY',
] as const;
export type Permission = (typeof PERMISSIONS)[number];
```

### 4.3 Role seed

| Permission | `distributor` | `dropoff_staff` |
|---|---|---|
| `ITEMS.VIEW`, `ITEMS.CREATE`, `ITEMS.EDIT` | `ALL` | — |
| `SALES.VIEW`, `SALES.CREATE`, `SALES.EDIT`, `SALES.PUBLISH`, `SALES.SET_CLOSING` | `ALL` | — |
| `ORDERS.VIEW`, `ORDERS.EXPORT` | `ALL` | — |
| `DELIVERY.VIEW` | `ALL` | `ASSIGNED_POINTS` |
| `DELIVERY.ARRIVE` | `ASSIGNED_POINTS` | `ASSIGNED_POINTS` |
| `DELIVERY.HANDOVER` | `ASSIGNED_POINTS` | `ASSIGNED_POINTS` |

IT admin has no row here. IT staff work through Keycloak and the admin command.

### 4.4 The four checks

Every staff action passes four checks, in this order:

| # | Check | Fails with |
|---|---|---|
| 1 | Is the person signed in and active? | `401 NOT_SIGNED_IN`, `403 ACCOUNT_NOT_SET_UP` |
| 2 | Does their role have the permission? | `403 FORBIDDEN` |
| 3 | Is the drop-off point in scope? | `403 WRONG_POINT` |
| 4 | Is the record in the right status? | `409 INVALID_STATUS` |

Checks 1 to 3 run in a guard, before the handler. Check 4 runs inside the transaction, after locking the row, because the status can change between reading and writing.

```ts
@Post('deliveries/:saleNumber/:pointId/arrive')
@Requires('DELIVERY.ARRIVE', { point: 'params.pointId' })
arrive(@Param() p: DeliveryParams, @Body() body: ArriveDto, @CurrentStaff() staff: Staff) {
  return this.deliveries.arrive(p, body, staff);
}
```

```ts
// access/access.service.ts
can(staff: StaffAccess, permission: Permission, pointId?: string): boolean {
  const scope = staff.permissions[permission];
  if (!scope) return false;
  if (scope === 'ALL') return true;
  return pointId !== undefined && staff.pointIds.includes(pointId);
}
```

- Every route needs an access rule: `@Requires`, `@SignedIn` (such as `/staff/me`) or `@Public`. The API must refuse to start if one is missing.
- Lists are filtered in the query with the same scope. They never load everything and filter afterwards.

### 4.5 Permissions in the frontend

`GET /staff/me` returns what the app needs to draw itself:

```json
{
  "name": "Sophea",
  "role": { "key": "dropoff_staff", "name": "បុគ្គលិកចំណុចទទួល" },
  "points": [{ "id": "sen_sok", "name": "សែនសុខ" }],
  "permissions": {
    "DELIVERY.VIEW": "ASSIGNED_POINTS",
    "DELIVERY.ARRIVE": "ASSIGNED_POINTS",
    "DELIVERY.HANDOVER": "ASSIGNED_POINTS"
  }
}
```

Screens never work with permissions directly. They use **actions**: one name for each row in section 5, bound to its permission, drop-off point and allowed status in one file for each app.

```tsx
<ActionButton action="delivery.arrive" pointId={point.id} status={delivery.status} onClick={openConfirm}>
  {t("arrive.button")}
</ActionButton>

const { can } = useAccess();
const showItems = can("items.view"); // tabs: could this person ever do it?
```

- Both apps use the same hook from `packages/access`. In the buyer app, the answer depends on being signed in, because buyers have no permission list.
- TypeScript asks for `pointId` and `status` when an action needs them.
- The action list and the code are in section 4 of the task list.

| Tab | Shows when the person has |
|---|---|
| Sales | `SALES.VIEW` |
| Items | `ITEMS.VIEW` |
| Delivery | `DELIVERY.VIEW` |
| Account | Always |

- `role.name` is for display only.
- The first tab the person can open is their home screen.
- If the API answers `403`, the app reloads `/staff/me`, because access may have changed.

---

## 5. Action binding matrix

This is the link between screens, permissions, endpoints and effects. **Point** means the check needs the drop-off point.

### 5.1 Staff actions

| ID | Action | PRD | Permission | Point | Allowed status | Endpoint | Effects |
|---|---|---|---|:-:|---|---|---|
| A01 | List items | ITEM-1 | `ITEMS.VIEW` | | Any | `GET /staff/items` | — |
| A02 | Add item | ITEM-2 | `ITEMS.CREATE` | | — | `POST /staff/items` | Creates the item code |
| A03 | Edit or hide item | ITEM-3 | `ITEMS.EDIT` | | — | `PATCH /staff/items/:id` | Open sales unchanged |
| A04 | Upload photo | ITEM-2, ITEM-3 | `ITEMS.CREATE` or `ITEMS.EDIT` | | — | `POST /staff/uploads` | Returns an upload link |
| A05 | List sales | SALE-1 | `SALES.VIEW` | | Any | `GET /staff/sales` | — |
| A06 | View sale | SALE-5 | `SALES.VIEW` | | Any | `GET /staff/sales/:number` | — |
| A07 | Create draft | SALE-2, SALE-3 | `SALES.CREATE` | | — | `POST /staff/sales` | Creates the sale number |
| A08 | Edit draft | SALE-2, SALE-3 | `SALES.EDIT` | | Draft | `PATCH /staff/sales/:number` | — |
| A09 | Delete draft | PRD section 14 | `SALES.EDIT` | | Draft | `DELETE /staff/sales/:number` | — |
| A10 | Open sale | SALE-4 | `SALES.PUBLISH` | | Draft | `POST /staff/sales/:number/publish` | Locks prices, posts to Telegram, schedules closing |
| A11 | Change closing time | SALE-6 | `SALES.SET_CLOSING` | | Open | `PATCH /staff/sales/:number/closing-time` | Reschedules closing, edits the post |
| A12 | Orders by item | ORDER-1 | `ORDERS.VIEW` | | Open or later | `GET /staff/sales/:number/order-totals` | — |
| A13 | Orders by buyer | ORDER-1 | `ORDERS.VIEW` | | Open or later | `GET /staff/sales/:number/orders` | Paid orders only, like A12, A14 and A15 |
| A14 | Sorting list | ORDER-3 | `ORDERS.VIEW` | | Closed or later | `GET /staff/sales/:number/sorting-list` | — |
| A15 | Export | ORDER-2, ORDER-3 | `ORDERS.EXPORT` | | Open or later | `POST /staff/sales/:number/exports` | Creates a file, audited |
| A16 | List deliveries | DLV-1, DROP-1 | `DELIVERY.VIEW` | ✔ | Closed or later | `GET /staff/deliveries` | Filtered by scope |
| A17 | View delivery | DLV-1, DROP-2 | `DELIVERY.VIEW` | ✔ | Closed or later | `GET /staff/deliveries/:saleNumber/:pointId` | — |
| A18 | **Arrived** | DROP-2 | `DELIVERY.ARRIVE` | ✔ | `waiting_goods` | `POST /staff/deliveries/:saleNumber/:pointId/arrive` | Records all steps, parts become Ready, messages buyers |
| A19 | Pickup list | DROP-3 | `DELIVERY.HANDOVER` | ✔ | `ready_for_pickup` | `GET /staff/deliveries/:saleNumber/:pointId/orders` | — |
| A20 | Scan code | DROP-3 | `DELIVERY.HANDOVER` | ✔ | — | `POST /staff/points/:pointId/scan` | — |
| A21 | View handover | DROP-4 | `DELIVERY.HANDOVER` | ✔ | — | `GET /staff/points/:pointId/orders/:orderNumber/handover` | — |
| A22 | **Hand over** | DROP-4 | `DELIVERY.HANDOVER` | ✔ | Parts `ready_for_pickup` | `POST /staff/points/:pointId/orders/:orderNumber/handover` | Creates a handover, parts become Collected. No message |
| A23 | Finish summary | DROP-5 | `DELIVERY.HANDOVER` | ✔ | `ready_for_pickup` | `GET /staff/deliveries/:saleNumber/:pointId/summary` | Shows buyer phone numbers |
| A24 | **Finish pickup** | DROP-5 | `DELIVERY.HANDOVER` | ✔ | `ready_for_pickup` | `POST /staff/deliveries/:saleNumber/:pointId/finish` | Remaining parts become Not collected, may complete the sale |
| A25 | List provinces | SALE-3 | `SALES.CREATE` | | — | `GET /staff/provinces` | — |

### 5.2 Buyer actions

Every action needs a buyer session. "Own" means `order.buyer_id` must match, otherwise the answer is `404`.

| ID | Action | PRD | Check | Endpoint | Effects |
|---|---|---|---|---|---|
| B01 | Sign in | BUY-2 | Telegram signature | `POST /buyer/session` | Creates or updates the buyer |
| B02 | Read or change profile | BUY-10 | Own | `GET`, `PATCH /buyer/me` | — |
| B03 | List open sales | BUY-3 | — | `GET /buyer/sales` | — |
| B04 | View a sale | BUY-4 | Not a draft | `GET /buyer/sales/:number` | — |
| B05 | List drop-off points | BUY-5 | — | `GET /buyer/dropoff-points` | — |
| B06 | **Order and start paying** | BUY-6, BUY-6a | Sales open, kg left | `POST /buyer/orders` | Holds stock for 10 minutes, creates the order and its KHQR code. Ends an earlier unpaid order of this buyer |
| B07 | List orders | BUY-7 | Own | `GET /buyer/orders` | — |
| B08 | View order | BUY-6a, BUY-7 | Own | `GET /buyer/orders/:number` | While it waits for payment, may ask the payment system (8.2a) |
| B09 | Pickup code | BUY-9 | Own, at least one part ready | `GET /buyer/orders/:number/pickup-code` | — |

### 5.3 System actions

| ID | Action | Trigger | Effects |
|---|---|---|---|
| S01 | Post sale to the channel | Sale opened | Saves the Telegram message ID |
| S02 | Close sale | Closing time | Sale becomes Closed, edits the post. No new orders |
| S03 | Edit post | Closing time changed, sale closed | — |
| S04 | Send Ready message | A18 | One for each order part |
| S05 | Send Paid message | S07 | One for each order |
| S06 | Complete sale | Last delivery finished | Sale becomes Completed |
| S07 | **Confirm payment** | The payment system says it is paid | Held kg becomes ordered kg, order becomes Paid, pickup token is made |
| S08 | **End a hold** | 10 minutes without payment | Order becomes Expired, held kg goes back on sale |
| S09 | **Final total** | Sale is closed and no order waits for payment | Creates deliveries, or completes a sale with no orders |
| S10 | Mark a payment that needs help | Paid too late with no goods left, paid twice, or a wrong amount | Saved with its reason, alert to the team |

System actions run as the staff ID `system` in the audit log.

---

## 6. Data model

### 6.1 Diagram

```mermaid
erDiagram
  ROLE ||--o{ ROLE_PERMISSION : has
  ROLE ||--o{ STAFF : "given to"
  STAFF ||--o{ STAFF_POINT : "works at"
  DROPOFF_POINT ||--o{ STAFF_POINT : has
  PROVINCE ||--o{ SALE : "goods from"
  ITEM ||--o{ SALE_ITEM : "copied into"
  SALE ||--|{ SALE_ITEM : offers
  SALE ||--o{ SALE_DELIVERY : "delivered by point"
  DROPOFF_POINT ||--o{ SALE_DELIVERY : receives
  BUYER ||--o{ ORDERS : places
  DROPOFF_POINT ||--o{ ORDERS : "collected at"
  ORDERS ||--|{ ORDER_PART : contains
  SALE ||--o{ ORDER_PART : "sold through"
  ORDER_PART ||--|{ ORDER_LINE : contains
  SALE_ITEM ||--o{ ORDER_LINE : "ordered as"
  ORDERS ||--|{ PAYMENT : "paid by"
  ORDERS ||--o{ HANDOVER : "handed over in"
  HANDOVER ||--|{ ORDER_PART : covers
  SALE_DELIVERY ||--o{ DELIVERY_EVENT : records
```

### 6.2 Tables

Every table also has `id` (UUID), `created_at` and `updated_at`. Money is an integer in riel. Kg is an integer.

**Access**

| Table | Columns |
|---|---|
| `role` | `key` unique, `name_km`, `name_en` |
| `role_permission` | `role_id`, `permission`, `scope` (`ALL`, `ASSIGNED_POINTS`). Unique on role and permission |
| `staff` | `keycloak_sub` unique, `name`, `username`, `role_id`, `active` |
| `staff_point` | `staff_id`, `dropoff_point_id`. Unique together |

**Setup**

| Table | Columns |
|---|---|
| `province` | `name_km`, `name_en`, `active` |
| `dropoff_point` | `code` unique, `name_km`, `name_en`, `address`, `map_url`, `hours`, `active` |
| `item` | `code` unique, `name_km`, `name_en` optional, `photo_key`, `price_per_kg`, `usual_kg`, `hidden` |

**Sales**

| Table | Columns |
|---|---|
| `sale` | `number` unique, `name`, `province_id`, `status`, `selling_date`, `pickup_date`, `closes_at`, `delivery_mode`, `created_by`, `published_by`, `published_at`, `closed_at`, `finalized_at`, `completed_at`, `channel_message_id`, `version` |
| `sale_item` | `sale_id`, `item_id`, `name_km`, `name_en`, `photo_key`, `price_per_kg`, `offered_kg`, `held_kg`, `ordered_kg` |
| `sale_delivery` | `sale_id`, `dropoff_point_id`, `status`, `expected_packs`, `received_packs`, `arrived_at`, `arrived_by`, `finished_at`, `finished_by`. Unique on sale and point |
| `delivery_event` | `sale_delivery_id`, `status`, `automatic`, `at`, `by` |

**Orders**

| Table | Columns |
|---|---|
| `buyer` | `telegram_id` unique, `name`, `username`, `phone`, `default_point_id`, `locale`, `can_message` |
| `orders` | `number` unique, `buyer_id`, `dropoff_point_id`, `phone`, `total_kg`, `total_amount`, `pickup_token` unique and empty until paid, `idempotency_key`, `placed_at`, `expires_at`, `paid_at`, `expired_at`. Unique on buyer and idempotency key |
| `order_part` | `order_id`, `sale_id`, `dropoff_point_id`, `status`, `total_kg`, `amount`, `ready_at`, `handover_id`, `collected_at`. Unique on order and sale |
| `order_line` | `order_part_id`, `sale_item_id`, `kg`, `price_per_kg`, `amount` |
| `payment` | `order_id`, `provider`, `amount`, `qr`, `reference` unique, `deep_link`, `status` (`waiting`, `paid`, `expired`, `needs_help`), `needs_help_reason`, `expires_at`, `last_checked_at`, `paid_at`, `provider_transaction` unique |
| `handover` | `order_id`, `dropoff_point_id`, `packs`, `handed_by`, `handed_at`, `idempotency_key` unique |

**Support**

| Table | Columns |
|---|---|
| `outbox` | `type`, `payload`, `dedupe_key` unique, `status`, `attempts`, `next_attempt_at`, `error` |
| `audit_log` | `staff_id`, `action` (such as `A18`), `entity`, `entity_id`, `before`, `after`, `at`, `request_id` |

### 6.3 Rules kept by the database

```sql
ALTER TABLE sale_item ADD CONSTRAINT stock_ok
  CHECK (offered_kg > 0 AND ordered_kg >= 0 AND held_kg >= 0 AND ordered_kg + held_kg <= offered_kg);

ALTER TABLE sale ADD CONSTRAINT pickup_is_next_day
  CHECK (pickup_date = selling_date + 1);

ALTER TABLE order_part ADD CONSTRAINT collected_has_handover
  CHECK ((status = 'collected') = (handover_id IS NOT NULL));

-- One buyer has at most one order that waits for payment.
CREATE UNIQUE INDEX one_waiting_order ON orders (buyer_id) WHERE paid_at IS NULL AND expired_at IS NULL;

CREATE INDEX order_part_pickup ON order_part (dropoff_point_id, sale_id, status);
CREATE INDEX sale_open ON sale (closes_at) WHERE status = 'open';
```

- `order_part.dropoff_point_id` copies the order's point, so pickup lists and point checks need no join.
- `sale_item` copies the name, photo and price when the sale opens. Editing an item later never changes a sale.
- A price typed for one sale is kept in the draft, and used instead of the item's price when the sale opens.
- `delivery_mode` is copied onto the sale when it opens, so changing the setting never affects a running sale.
- Times are `timestamptz` in UTC. Dates are Cambodia dates (`Asia/Phnom_Penh`).

---

## 7. State machines

### 7.1 Sale

```mermaid
stateDiagram-v2
  [*] --> draft: A07
  draft --> [*]: A09 delete
  draft --> open: A10 publish
  open --> closed: S02 closing time
  closed --> completed: S06 all points finished
  closed --> completed: S09 no paid orders
  completed --> [*]
```

The table stores four statuses. Packing, On the way, Arrived and Ready belong to each delivery, not to the sale.

The status shown in the sales list is worked out:

| Sale | Deliveries | Shown as |
|---|---|---|
| `draft`, `open`, `completed` | Any | Same as the sale |
| `closed` | None yet, because payments can still arrive | Closed |
| `closed` | At least one `waiting_goods` | Closed |
| `closed` | Otherwise | The status furthest behind, leaving out `finished` and `skipped` |

### 7.2 Delivery, one sale at one point

```mermaid
stateDiagram-v2
  [*] --> waiting_goods: S09, paid orders exist
  [*] --> skipped: S09, no paid orders
  waiting_goods --> packing
  packing --> on_the_way
  on_the_way --> arrived
  arrived --> ready_for_pickup
  ready_for_pickup --> finished: A24
```

`DELIVERY_MODE` decides who moves the middle steps:

| Step | `SIMPLE` (now) | `FULL` (later) |
|---|---|---|
| `waiting_goods` → `packing` | Automatic, during A18 | `DELIVERY.RECEIVE` |
| `packing` → `on_the_way` | Automatic, during A18 | `DELIVERY.DISPATCH`, after `DELIVERY.PACK` |
| `on_the_way` → `arrived` | A18, `DELIVERY.ARRIVE` | `DELIVERY.ARRIVE` |
| `arrived` → `ready_for_pickup` | Automatic, during A18 | `DELIVERY.READY` |

In `SIMPLE` mode, A18 writes four `delivery_event` rows in one transaction. The rows staff did not press have `automatic = true`, so reports can leave out their times.

**Moving to `FULL` later needs:** endpoints and screens for the four kept permissions, and those permissions added to a role. It needs no change to tables or statuses.

### 7.3 Order part, what the buyer sees

```mermaid
stateDiagram-v2
  [*] --> awaiting_payment: B06
  awaiting_payment --> paid: S07
  awaiting_payment --> expired: S08
  expired --> paid: S07, late but goods are left
  paid --> ready_for_pickup: A18
  ready_for_pickup --> collected: A22
  ready_for_pickup --> not_collected: A24
```

All parts of one order leave `awaiting_payment` together, because one payment covers the whole order.

An order has no status column. It is worked out from its parts:

| Parts | Order shows | Code |
|---|---|---|
| All `awaiting_payment` | Waiting for payment | `awaiting_payment` |
| All `expired` | Payment time over. Left out of B07 | `expired` |
| At least one `ready_for_pickup`, at least one `paid` | Partly ready | `partly_ready` |
| At least one `ready_for_pickup`, none `paid` | Ready for pickup | `ready_for_pickup` |
| None `ready_for_pickup`, at least one `paid` | Paid. Parts already collected show Collected on their own card | `paid` |
| Every part `collected` | Collected | `collected` |
| All parts final, at least one `not_collected` | Past order, with a status on each part | `past` |

**Staff endpoints never return a part that is `awaiting_payment` or `expired`.** For staff, an order exists from the moment it is paid.

### 7.4 One place for changes

```ts
const DELIVERY_NEXT: Record<DeliveryStatus, DeliveryStatus[]> = {
  waiting_goods: ['packing'],
  packing: ['on_the_way'],
  on_the_way: ['arrived'],
  arrived: ['ready_for_pickup'],
  ready_for_pickup: ['finished'],
  finished: [],
  skipped: [],
};
```

No other code may set `status`. The demo already does this for orders with `moveOrder` in the old `src/lib/api/mock.ts` (git tag `demo-v2` once the code has moved).

---

## 8. Technical flows

### 8.1 Open a sale (A10)

```mermaid
sequenceDiagram
  participant D as Distributor
  participant A as API
  participant DB as Database
  participant W as Worker
  participant T as Telegram
  D->>A: POST /sales/SO-0031/publish { version }
  A->>A: Check SALES.PUBLISH
  A->>DB: BEGIN, lock sale
  A->>A: Draft? Same version? Items valid? Closing time ahead?
  A->>DB: Copy names, photos and prices into sale_item
  A->>DB: status = open, outbox: channel.post, audit
  A->>DB: COMMIT
  A-->>D: 200 sale
  W->>T: sendMessage to channel
  T-->>W: message_id
  W->>DB: Save channel_message_id
  Note over W: At closes_at, the closing job runs
```

- `version` stops one distributor from opening a draft another has just changed. A mismatch gives `409 CHANGED`.
- The button in the post is a **URL button** with a direct link: `https://t.me/<bot>/<app>?startapp=SO-0031`. The mini service reads `start_param` and opens that sale.

### 8.2 Order goods from several sales (B06)

This is the most sensitive write in the system. It holds stock in several sales, and either all of it succeeds or none of it does.

```mermaid
sequenceDiagram
  participant B as Buyer
  participant A as API
  participant DB as Database
  B->>A: POST /orders, Idempotency-Key
  A->>DB: Order with this buyer and key?
  alt Already there
    A-->>B: 200 the same order, as it is now
  end
  A->>A: Another order of this buyer waits for payment? Check it, then end it
  A->>DB: BEGIN
  A->>DB: Lock sales FOR SHARE, in id order
  A->>A: Every sale open and before closes_at?
  loop Each sale item, in id order
    A->>DB: UPDATE held_kg if enough is left
  end
  alt Something closed or ran out
    A->>DB: ROLLBACK
    A-->>B: 409 BASKET_CHANGED { changes }
  else All good
    A->>DB: Insert order, one part per sale, lines, payment with KHQR, audit
    A->>DB: COMMIT
    A-->>B: 201 order, awaiting_payment, with qr and expiresAt
  end
```

```sql
-- One statement checks and holds the stock. 0 rows means not enough is left.
UPDATE sale_item
   SET held_kg = held_kg + :kg
 WHERE id = :saleItemId AND sale_id = :saleId
   AND ordered_kg + held_kg + :kg <= offered_kg;
```

- Locks are always taken in the same order, so two buyers cannot block each other forever.
- `FOR SHARE` on the sale means the closing job waits for orders already being placed. After closing, no new order can start.
- The API collects **every** problem before answering, so the buyer sees all changes at once.
- Prices come from `sale_item`. A price sent by the browser is ignored.
- `leftKg` for buyers is `offered_kg - ordered_kg - held_kg`.
- **One waiting order for each buyer.** Someone who goes back, changes the basket and pays again would otherwise compete with their own hold. Before ending the earlier order, ask the payment system one last time. If it was paid, answer `409 ORDER_PAID` with its number, and the app opens that order.
- If the KHQR code cannot be made, nothing is saved and the answer is `503 PAYMENT_UNAVAILABLE`. If only the bank app link fails, `deepLink` is `null` and the order goes on.

### 8.2a Pay by KHQR (S07, S08)

```mermaid
sequenceDiagram
  participant B as Buyer app
  participant K as Bank app
  participant A as API
  participant W as Worker
  participant P as Payment system
  B->>B: Show the KHQR code and the time left
  B->>K: Scan, or open with the button
  K->>P: Pay
  loop Until paid, or the time is over
    W->>P: Is this reference paid?
    B->>A: GET /buyer/orders/0147, every 3 seconds
  end
  P-->>W: Paid, amount, transaction
  W->>W: S07 in one transaction
  A-->>B: status paid
  B->>B: Empty the basket, show "Paid"
```

**S07 Confirm payment**, in one transaction:

1. Lock the payment and its order. If the order is already paid by this transaction, stop. That makes it safe to repeat.
2. Check that the amount and the currency are right. If not, S10.
3. Move the kg: `held_kg - kg`, `ordered_kg + kg`.
4. Order gets `paid_at` and a pickup token. Parts become `paid`.
5. Outbox row `bot.paid`, audit, commit.

**S08 End a hold:**

1. A delayed job runs 15 seconds after `expires_at`, and a sweep runs every minute for anything it missed.
2. It asks the payment system **one last time**. If paid, S07. If the payment system does not answer, try again for up to 2 minutes, because ending a paid order costs more than a late hold.
3. Otherwise parts become `expired`, and `held_kg` goes down.

**Payments that arrive in another way**

| Case | What happens |
|---|---|
| Paid after the hold ended, sale not final, goods still left | Take the kg again, then S07 from step 4. The buyer gets the Paid message |
| Paid after the hold ended, goods gone or total already final | S10 with `NO_GOODS`. No order |
| The same code paid twice | S10 with `PAID_TWICE`. The order stays as it is |
| Wrong amount or currency | S10 with `WRONG_AMOUNT` |

Keep asking about an expired payment for one hour, more and more slowly, so late money is found. S10 saves the payment as `needs_help` and alerts the team. There is no screen for it in the first version (PRD open question 3).

**The payment system.** Keep it behind one interface, so Bakong, a bank or a test version can be used without changing the rest:

```ts
interface PaymentProvider {
  create(input: { orderNumber: string; amount: number; expiresAt: Date }): Promise<{ qr: string; reference: string; deepLink: string | null }>;
  check(reference: string): Promise<{ status: 'waiting' } | { status: 'paid'; amount: number; currency: string; transaction: string; paidAt: Date }>;
}
```

What we know so far. **Check each point in the official documentation before building:**

- The [Bakong Open API guideline](https://www.scribd.com/document/897084225/Bakong-Open-API-Document) of the National Bank of Cambodia has a call to check a transaction by the MD5 of the KHQR text, and one to make a link that opens a payment app. Find out which bank apps open from it.
- A KHQR code with an amount needs a time when it expires, according to the [ts-khqr library](https://cdn.jsdelivr.net/npm/ts-khqr@2.2.3/README.md), which is not official. Set it to `expires_at`.
- ABA PayWay says in its [KHQR guideline](https://developer.payway.com.kh/khqr-guideline-3192101f0) that one code **can be paid more than once**, and that it can send a webhook. So `PAID_TWICE` is a real case.
- We found no webhook in what we read about Bakong. Plan for asking, and add a webhook if the provider has one. A webhook only starts S07. It is never trusted without checking its signature or asking back.

**In the browser:** the server's clock decides, through `X-Server-Time`. When the app comes back from the bank app, it asks at once and does not wait for the next 3 seconds. B08 asks the payment system itself when the last check is more than 3 seconds old.

### 8.3 Close a sale (S02) and make the total final (S09)

**S02, at the closing time**

1. A delayed job is set for `closes_at` when the sale opens, and set again when the time changes.
2. The job locks the sale `FOR UPDATE`. It stops if the sale is not open, or if `closes_at` has moved later.
3. It sets `closed` and adds an outbox row to edit the channel post. From now on B06 refuses this sale.

A sweep every minute closes anything the delayed job missed. Orders are refused after `closes_at` even if both are late, because B06 checks the time itself.

**S09, when no order of this sale waits for payment any more**

1. It runs after S02, S07 and S08, and does nothing while the sale is open or an order still waits. With a hold of 10 minutes, that is at most about 12 minutes after closing.
2. It sets `finalized_at`, then creates one `sale_delivery` for each active point with `expected_packs` from paid orders. A point with no paid orders becomes `skipped`.
3. If there are no paid orders at all, the sale goes straight to `completed`.

Until `finalized_at` is set, order totals and files say that they are not final, and there is no delivery to press Arrived on.

### 8.4 Arrived (A18)

```mermaid
sequenceDiagram
  participant P as Drop-off staff
  participant A as API
  participant DB as Database
  participant W as Worker
  participant T as Telegram
  P->>A: POST /deliveries/SO-0031/sen_sok/arrive { receivedPacks: 121 }
  A->>A: Check DELIVERY.ARRIVE for sen_sok
  A->>DB: BEGIN, lock sale_delivery
  A->>A: Status waiting_goods?
  A->>DB: packing, on_the_way, arrived, ready_for_pickup events
  A->>DB: Order parts at this point: paid to ready_for_pickup
  A->>DB: One outbox row per part, audit
  A->>DB: COMMIT
  A-->>P: 200 { buyersNotified: 29 }
  loop Each buyer, within Telegram limits
    W->>T: sendMessage "Ready for pickup"
    T-->>W: ok, or 403 blocked, or 429 wait
    W->>DB: Save result
  end
```

- `receivedPacks` may differ from `expected_packs`. Both are saved, and the action still goes through.
- `dedupe_key` is `ready:<orderPartId>`, so a repeated request cannot message anyone twice.
- A repeated request on a delivery that is already ready gives `200` with the current state, not an error.

### 8.5 Scan and hand over (A20 to A22)

```mermaid
sequenceDiagram
  participant B as Buyer
  participant P as Drop-off staff
  participant A as API
  participant DB as Database
  B->>P: Shows the pickup code
  P->>A: POST /points/sen_sok/scan { token }
  A->>A: Check DELIVERY.HANDOVER for sen_sok
  A-->>P: Order 0147, ready parts, 8 packs
  P->>B: Counts and gives 8 packs
  P->>A: POST .../orders/0147/handover { partIds }, Idempotency-Key
  A->>DB: BEGIN, lock the parts
  A->>A: The same ready parts as staff saw?
  A->>DB: Insert handover, parts to collected, audit
  A->>DB: COMMIT
  A-->>P: 200 collected
```

- Only **ready** parts at this point can be handed over. Other parts stay as they are and get their own handover later. They are already paid.
- `partIds` protects against a part becoming ready while staff are looking at the screen. If the ready parts are not the same, the answer is `409 PARTS_CHANGED`, and staff see the new packs before they press again.
- If two staff confirm the same order, the first succeeds and the second gets `409 ALREADY_COLLECTED` with the time, the name and the packs.
- No message goes to the buyer. The order page changes to Collected at its next refresh.

**Scan results**

| Result | Code | What staff see |
|---|---|---|
| Ready to hand over | `200` | The handover screen |
| Already used | `409 ALREADY_COLLECTED` | A red warning: time, staff name, packs, and not to hand over again |
| Order is for another point | `409 WRONG_POINT` | Name of the right point, no order details |
| Nothing is ready yet | `409 NOT_READY` | The goods have not arrived |
| Not collected, pickup finished | `409 PICKUP_FINISHED` | Handled by staff outside the app |
| Unknown code | `404 CODE_NOT_FOUND` | Try searching by order number |

An order with one part collected and the other still on its way gives `NOT_READY`, with the earlier handover in `details`.

### 8.6 Finish pickup (A24)

1. Lock the `sale_delivery`. It must be `ready_for_pickup`.
2. Parts still `ready_for_pickup` become `not_collected`.
3. The delivery becomes `finished`.
4. Lock the sale. If every delivery is `finished` or `skipped`, the sale becomes `completed`.

There are no money totals here any more. The money of a sale is the sum of its paid order parts, whether they were collected or not.

---

## 9. API

### 9.1 Conventions

| Topic | Rule |
|---|---|
| Base path | `/api/v1/staff`, `/api/v1/buyer`. The tables in this document leave out `/api/v1` |
| Sign-in | `Authorization: Bearer <token>`. Staff and buyer tokens are never accepted on each other's routes |
| Money and quantity | Integers: riel and kg |
| Times | ISO 8601 in UTC. Dates as `YYYY-MM-DD` |
| Server clock | Every answer has an `X-Server-Time` header, so closing times are right on a phone with the wrong time |
| Language | `Accept-Language: km` or `en`. Error codes are not translated, the frontend translates them |
| Repeat safety | `Idempotency-Key` header is required on B06 and A22 |
| Lists | `?cursor=&limit=`, up to 50 rows |
| Limits | 60 requests a minute for each buyer, 10 for B06. The payment screen asks B08 every 3 seconds, which is 20 of them |

**Error shape**

```json
{
  "code": "BASKET_CHANGED",
  "message": "Some goods are no longer available.",
  "details": {
    "changes": [
      { "reason": "NOT_ENOUGH_LEFT", "saleNumber": "SO-0031", "saleItemId": "si_1", "wantedKg": 2, "leftKg": 0 },
      { "reason": "SALE_CLOSED", "saleNumber": "SO-0032" }
    ]
  },
  "requestId": "req_8f2c"
}
```

| Status | Codes |
|---|---|
| 400 | `INVALID_INPUT` |
| 401 | `NOT_SIGNED_IN`, `INVALID_TELEGRAM_DATA` |
| 403 | `FORBIDDEN`, `WRONG_POINT` (from the permission check), `ACCOUNT_NOT_SET_UP` |
| 404 | `NOT_FOUND`, `CODE_NOT_FOUND` |
| 409 | `INVALID_STATUS`, `CHANGED`, `BASKET_CHANGED`, `ORDER_PAID`, `PARTS_CHANGED`, `ALREADY_COLLECTED`, `NOT_READY`, `PICKUP_FINISHED`, `WRONG_POINT` (from a scan) |
| 429 | `TOO_MANY_REQUESTS` |
| 503 | `PAYMENT_UNAVAILABLE` |

### 9.2 Staff endpoints

Section 5.1 lists every endpoint. These are the ones whose bodies need agreeing first.

**A07 Create draft.** Every field is needed, and `details.fields` names the missing ones. So the app creates the draft at the end of step 2.

```http
POST /staff/sales
```
```json
{
  "name": "បន្លែចម្រុះ",
  "provinceId": "kampong_thom",
  "sellingDate": "2026-12-28",
  "closingTime": "15:00",
  "items": [{ "itemId": "it_1", "offeredKg": 60 }, { "itemId": "it_2", "offeredKg": 40 }]
}
```

**A15 Export**

```json
{ "type": "PROVINCE_TOTAL", "format": "XLSX" }
```

| Type | Contains |
|---|---|
| `PROVINCE_TOTAL` | Kg for each item. No buyer details |
| `ORDERS` | Paid orders by buyer, with point, items, amount and time paid |
| `SORTING_LIST` | Packs by buyer, for one `pointId` |

Both formats are always in Khmer: titles, items, provinces, drop-off points and dates. The staff app sends `Accept-Language: km` with this request, also when its screens are in English.

Returns a download link that works for 10 minutes. Every export is audited.

**A18 Arrived**

```json
{ "receivedPacks": 121 }
```
```json
{ "status": "ready_for_pickup", "expectedPacks": 121, "receivedPacks": 121, "buyersNotified": 29 }
```

**A21 View handover**

```json
{
  "orderNumber": "0147",
  "buyerName": "Dara",
  "paidAt": "2026-12-28T04:40:00Z",
  "packs": 8,
  "parts": [
    { "id": "op_1", "saleNumber": "SO-0031", "saleName": "បន្លែចម្រុះ", "status": "ready_for_pickup", "packs": 5,
      "lines": [{ "name": "ត្រកួន", "kg": 2 }, { "name": "សណ្ដែកកួរ", "kg": 1 }, { "name": "ត្រសក់", "kg": 2 }] },
    { "id": "op_2", "saleNumber": "SO-0032", "saleName": "ត្រសក់ និងល្ពៅ", "status": "ready_for_pickup", "packs": 3,
      "lines": [{ "name": "ត្រសក់", "kg": 1 }, { "name": "ល្ពៅ", "kg": 2 }] }
  ],
  "laterParts": []
}
```

`packs` counts ready parts only. Parts that have not arrived are in `laterParts`.

**A22 Hand over**

```json
{ "partIds": ["op_1", "op_2"] }
```
```json
{ "orderNumber": "0147", "packs": 8, "collectedAt": "2026-12-29T07:05:00Z", "collectedBy": "សុភា" }
```

### 9.3 Buyer endpoints

**B06 Order and start paying**

```http
POST /buyer/orders
Idempotency-Key: 5b0c2f6e-...
```
```json
{
  "dropoffPointId": "sen_sok",
  "phone": "+85512345678",
  "sales": [
    { "saleNumber": "SO-0031", "items": [{ "saleItemId": "si_1", "kg": 2 }, { "saleItemId": "si_2", "kg": 1 }, { "saleItemId": "si_3", "kg": 2 }] },
    { "saleNumber": "SO-0032", "items": [{ "saleItemId": "si_7", "kg": 1 }, { "saleItemId": "si_8", "kg": 2 }] }
  ]
}
```

**The answer of B06, and of B08 while the buyer pays**

```json
{
  "number": "0147",
  "status": "awaiting_payment",
  "dropoffPoint": { "id": "sen_sok", "name": "ធនាគារជាតិនៃកម្ពុជា សែនសុខ" },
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
  "parts": [
    { "saleNumber": "SO-0031", "saleName": "បន្លែចម្រុះ", "pickupDate": "2026-12-29", "status": "awaiting_payment", "amount": 15500 },
    { "saleNumber": "SO-0032", "saleName": "ត្រសក់ និងល្ពៅ", "pickupDate": "2026-12-29", "status": "awaiting_payment", "amount": 6800 }
  ]
}
```

**B08 later**, with one sale ready:

```json
{
  "number": "0147",
  "status": "partly_ready",
  "totalKg": 8,
  "totalAmount": 22300,
  "readyKg": 3,
  "paidAt": "2026-12-28T04:40:00Z",
  "payment": { "status": "paid", "amount": 22300, "qr": null, "deepLink": null, "expiresAt": "2026-12-28T04:48:00Z" },
  "parts": [
    { "saleNumber": "SO-0031", "status": "paid", "amount": 15500, "readyAt": null, "collectedAt": null },
    { "saleNumber": "SO-0032", "status": "ready_for_pickup", "amount": 6800, "readyAt": "2026-12-29T05:10:00Z", "collectedAt": null }
  ]
}
```

`qr` and `deepLink` are `null` as soon as the order is paid or expired, so an old code cannot be shown again.

**B09 Pickup code** returns `{ "token": "...", "orderNumber": "0147" }`. The token has at least 128 random bits. The QR code holds only the token. It is not a KHQR code, and the two must never be mixed up on a screen.

---

## 10. Jobs, Telegram and exports

### 10.1 Outbox

A database change and its message are saved in the same transaction. A worker sends the message afterwards. This way a message is never sent for a change that failed, and never lost for one that succeeded.

| Type | `dedupe_key` | Created by |
|---|---|---|
| `channel.post` | `post:<saleId>` | A10 |
| `channel.edit` | `edit:<saleId>:<version>` | A11, S02 |
| `bot.ready` | `ready:<orderPartId>` | A18 |
| `bot.paid` | `paid:<orderId>` | S07 |

Delivery is **at least once**. If the worker stops after Telegram accepts a message but before saving the result, that message can be sent again. This is rare and does no harm.

### 10.2 Telegram limits

[Telegram's FAQ](https://core.telegram.org/bots/faq#my-bot-is-hitting-limits-how-do-i-avoid-this) gives about 30 messages a second across all chats, and no more than one a second in one chat. The worker stays below both, at 25 a second in total.

| Answer from Telegram | Worker does |
|---|---|
| `429` | Waits for `retry_after`, then tries again |
| `403` blocked | Marks failed, sets `can_message = false`, does not retry |
| `5xx` or timeout | Retries 5 times, waiting longer each time |

Failed Ready messages show in the pickup list, with a call button. **This state is not designed yet.**

### 10.3 Bot setup

- One bot, which is an admin of the channel with the right to post and edit.
- The webhook checks the `X-Telegram-Bot-Api-Secret-Token` header.
- Separate bots and channels for test and production.
- The bot token stays on the server, in the secret store.

### 10.4 Exports

- Excel files are built in the worker.
- PDF files are made by printing an HTML page with headless Chromium. Khmer needs correct letter shaping, and many PDF libraries do not support it.
- Bundle a Khmer font in the image. Do not rely on fonts installed on the server.

---

## 11. Frontend

### 11.1 Staff app

| Route | Screen | Needs |
|---|---|---|
| `/sales` | Sales list, two tabs | `SALES.VIEW` |
| `/sales/new`, `/sales/[number]/edit/items`, `/details`, `/check` | Create in 3 steps | `SALES.CREATE`, `SALES.EDIT` |
| `/sales/[number]` | Open, closed or completed sale | `SALES.VIEW` |
| `/sales/[number]/orders` | By item, by buyer | `ORDERS.VIEW` |
| `/sales/[number]/sorting` | Sorting list | `ORDERS.VIEW` |
| `/items`, `/items/new`, `/items/[id]` | Items | `ITEMS.VIEW`, `ITEMS.CREATE`, `ITEMS.EDIT` |
| `/deliveries` | Progress, or my point | `DELIVERY.VIEW` |
| `/deliveries/[number]` | One sale at each point | `DELIVERY.VIEW` |
| `/deliveries/[number]/[pointId]` | Count, pickup list, finish | `DELIVERY.VIEW`, then by button |
| `/handover/[pointId]/[orderNumber]` | Count and hand over | `DELIVERY.HANDOVER` |
| `/account` | Account | Signed in |

**Rules**

- Phone layout only **[C]**. On a wide screen, keep the phone width and centre it.
- `/deliveries` shows count and handover buttons for points where the person may do them. For other points it shows progress only.
- The three create steps are one form. A new sale stays on the phone until step 2 is complete, because a draft needs every field. After that, save each change on the server.
- A22 is **never** shown as done before the server confirms it. The goods depend on it.
- After a network error on A18 or A22, send the same request again. A22 keeps the same key, and A18 is safe to repeat because of its status check. Show "Not saved yet" until the server answers.
- Refresh open lists every 15 seconds while the screen is visible. No live connection is needed in the first version.
- The code scanner needs the camera, so the site must use HTTPS. Do not rely on the browser's own barcode reader, because not every phone browser has one. Use a JavaScript library, and always offer search by number.

### 11.2 Buyer app

| Route | Screen |
|---|---|
| `/basket` | Basket, pickup point, phone, and "Pay 22,300 ៛ by KHQR" |
| `/orders/[number]/pay` | **New.** Pay by KHQR, and Payment time over |
| `/orders/[number]?paid=1` | Order details with the heading "Paid" |
| `/orders/[number]/pickup` | Pickup code |
| `/orders` | My orders |

**Rules**

- **The basket stays until the order is paid.** B06 does not empty it. If the time is over, the buyer goes back to the same goods.
- One `Idempotency-Key` for one press of the pay button. The same press again after a lost answer sends the same key. After an order has expired, a new press gets a new key.
- `/orders/[number]/pay` shows what the server says: `awaiting_payment` the code, `paid` moves on to the order, `expired` the time-over screen. Reloading it, or opening it again from My orders, works at any time.
- Back from the pay screen goes to the basket. The order keeps waiting until its time is over, and pressing the pay button again ends it (8.2).
- The time left comes from `expiresAt` and the server clock. At zero the app still asks the server, and shows the time-over screen only when the status is `expired`.
- "Open banking app" uses `deepLink`, through Telegram's `openLink`. Without a link the button is hidden.
- Never show "Paid" because the buyer came back from the bank app. Only the status decides.
- **When the server answers `BASKET_CHANGED`:** update the basket from `changes`, show what changed at the top, and wait for the buyer to press again. Never retry by itself.

**What changes in the code of today** is in the V4 task list, one task for each part.

---

## 12. Quality requirements

Numbers are starting points to agree.

| Area | Requirement |
|---|---|
| Speed | 95% of reads under 300 ms and writes under 800 ms, measured at the API |
| Load | 200 orders in the 5 minutes before closing, with no overselling |
| Payment | "Paid" shows within 10 seconds after the payment system knows it, for 95% of payments |
| Messages | 500 Ready messages sent within 1 minute |
| Availability | Planned maintenance only outside 06:00 to 19:00 Cambodia time |
| Backups | Daily, plus point-in-time recovery. Test a restore before launch |

**Security and privacy**

- HTTPS everywhere. Secrets stay on the server.
- Buyer phone numbers are returned only by A23, and by A19 when a message failed. No export contains them. Buyer names never appear in `PROVINCE_TOTAL`.
- `404` for another buyer's order, so numbers cannot be used to find out what exists.
- Order numbers are easy to guess, so they never give access by themselves. Buyers need the session, and staff need the permission at that point.
- Photo uploads: JPEG, PNG or WebP, up to 5 MB, resized on the server.
- Logs never contain phone numbers, tokens, `initData`, or the keys of the payment system.
- The keys of the payment system stay in the secret store and are used only by the `payments` module. Test and production use different accounts.

**Monitoring:** alert when a sale is open 2 minutes past its closing time, when the outbox has rows older than 5 minutes, when channel posts fail, when `403` answers rise suddenly, **when the payment system has not answered for 2 minutes, and at once for every payment that needs help**.

---

## 13. Testing

| Type | What to cover |
|---|---|
| **Permission matrix** | Generate a test for every action in 5.1 with every role: distributor with and without a point, drop-off staff at the right and wrong point, buyer token, no token. New endpoints without a row must fail the build |
| **Stock** | 50 buyers order the last 10 kg at once. Exactly 10 kg is held. When 4 kg expire, exactly 4 kg are on sale again |
| **Payment** | Paid in time, paid 5 seconds late with and without goods left, paid twice, wrong amount, payment system down at the end of the hold. Each gives the result of 8.2a |
| **Mixed basket** | One sale closed, one sold out, both together. Nothing is ordered, and all changes are reported |
| **Closing** | An order started in the same second as closing is either accepted or refused. One that is paid 9 minutes after closing is in the final total, and nothing says "final" before that |
| **Repeat** | Same request twice on B06, A18 and A22, and S07 twice for one payment: one order, one message for each part, one handover, stock moved once |
| **Partial pickup** | Collect part 1, part 2 arrives, collect part 2: one payment, two handovers, order shows Collected |
| **Status rules** | Every move not in section 7 is refused |
| **End to end** | One sale from Draft to Completed, with two points, one payment that expires and one order not collected |

### Work split

| Step (PRD section 12) | Backend | Frontend |
|---|---|---|
| 1. Agree | Read `agri-marketplace-backend-changes-v4.md`, answer its questions, get test access to the payment system | Types and mock server on the new contract |
| 2. Pay first | `payments` module, holds, S07, S08, S10, B06 and B08 | Basket, pay screen, time over, order page, messages in the demo |
| 3. Staff numbers | S09, paid orders only in A12 to A15 | "Paid by KHQR", "not final yet" |
| 4. Handover without money | A19 to A24 | Pickup list, used code, handover, finish, pickup code |

Release steps 2 to 4 **together**, because `paid` changes its meaning. Until the backend is ready, both apps run on the mock server.

---

## 14. Decisions to make

| # | Decision | Proposal | Alternative | Needed before |
|---|---|---|---|---|
| T1 | Where do roles and permissions live? | Application database. Drop-off points and the audit log need them there | Keycloak roles. One place for IT staff, but points and scopes do not fit well | Milestone 1 |
| T2 | Can this project use the organisation's Keycloak? | Yes, with its own client | A separate realm | Milestone 1 |
| T3 | Shared or separate frontend repositories? | **Decided 28 December 2026:** one repository, two apps (2.3). Still to check: can the deployment setup build two apps from one repository? | Separate repositories, if it cannot, or if different teams will own the apps | Milestone 1 |
| T4 | Where is it hosted? Telegram must reach the webhook, and buyers use the public internet | Public API for buyers. Staff routes limited further if policy asks | Everything public behind the same gateway | Milestone 2 |
| T5 | Is outgoing traffic to `api.telegram.org` allowed? | Check first. Nothing works without it | None | Milestone 2 |
| T6 | Which payment system makes the KHQR code and confirms the money? | Bakong Open API, which the National Bank of Cambodia runs. It works with every bank app that reads KHQR | The payment service of a bank, such as ABA PayWay, which can also send a webhook | Step 2 |
| T7 | Which account receives the money, and is it the same in every environment? | One account for all points. A separate test account | One for each point. The provider then needs the point | Step 2 |
| T8 | How are payments that need help handled? | Saved with a reason, an alert to one named person, and an IT command to mark them as solved | A screen in the staff app with its own permission, `PAYMENTS.RESOLVE` | Step 2 |
| T9 | How long is the hold? | 10 minutes, in one setting `PAYMENT_HOLD_MINUTES` | 15 minutes, which moves the final total to 15:15 | Step 2 |
| T10 | Orders in the real database that follow V3 | Finish all sales before the release, or empty the test data | A migration: old `paid` to `collected`, old `ordered` to be decided by hand | Release |

### Try first

Three short tests remove most of the risk:

1. **Telegram:** post to a test channel with a direct link button, open the mini service on the right sale, check `initData` on the server, and send a bot message to someone who opened it only from the channel.
2. **Khmer PDF:** export one sorting list and have a Khmer reader check the letters.
3. **KHQR:** make one code for 100 ៛ with an end time, pay it from two different bank apps, open one of them from inside Telegram with the link, see the payment in the API, and try to pay after the end time and a second time. The answers decide how often the cases in 8.2a really happen.

## 15. Traceability

| PRD | Actions | Flow |
|---|---|---|
| ITEM-1 to ITEM-3 | A01 to A04 | — |
| SALE-1 to SALE-6 | A05 to A11, A25, S01 to S03, S09 | 8.1, 8.3 |
| ORDER-1 to ORDER-3 | A12 to A15 | 10.4 |
| DLV-1, DROP-1 | A16, A17 | — |
| DROP-2 | A18, S04 | 8.4 |
| DROP-3, DROP-4 | A19 to A22 | 8.5 |
| DROP-5 | A23, A24, S06 | 8.6 |
| ACC-1 | `GET /staff/me` | 4.5 |
| BUY-1 | S01, S03 | 8.1 |
| BUY-2 | B01 | 3.2 |
| BUY-3 to BUY-6 | B03 to B06 | 8.2 |
| BUY-6a | B06, B08, S07, S08, S10 | 8.2a |
| BUY-7, BUY-9 | B07 to B09 | 7.3 |
| BUY-8 | S04, S05 | 8.2a, 8.4, 10.1 |
| BUY-10 | B02 | — |
