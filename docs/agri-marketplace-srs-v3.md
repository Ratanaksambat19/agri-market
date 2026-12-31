# SRS: Agri marketplace V3

> **Replaced on 31 December 2026** by `agri-marketplace-srs-v4.md`: buyers now pay first. Kept to look things up.

| | |
|---|---|
| **Status** | Draft for tech lead review |
| **Date** | 28 December 2026 |
| **Readers** | Tech lead, frontend developers, backend developers |
| **Business document** | `agri-marketplace-prd-v3.md`. Requirement IDs such as `SALE-4` point there |
| **Design source** | [Agri marketplace V3](https://claude.ai/artifact/HiPMb3skD5Kwzk9b7iJUhM) |
| **Task list** | `agri-marketplace-frontend-tasks.md`, with the full endpoint types in its Appendix A |
| **Existing code** | `nbc-agri-market`: the buyer demo, with mocked data and the V2 flow |

## Where to start

| You are | Read first |
|---|---|
| Tech lead | [2 Architecture](#2-architecture), [14 Decisions to make](#14-decisions-to-make) |
| Backend | [4 Authorization](#4-authorization), [5 Actions](#5-action-binding-matrix), [6 Data model](#6-data-model), [7 States](#7-state-machines), [8 Flows](#8-technical-flows), [9 API](#9-api) |
| Frontend, staff app | [4.5 Permissions in the frontend](#45-permissions-in-the-frontend), [5 Actions](#5-action-binding-matrix), [11.1 Staff app](#111-staff-app) |
| Frontend, buyer app | [3.2 Buyer sign-in](#32-buyers), [9.3 Buyer endpoints](#93-buyer-endpoints), [11.2 Buyer app](#112-buyer-app-changes-to-the-demo) |

**How settled things are.** Business rules come from the PRD and keep its tags there. Technical choices in this document are **proposals** unless marked **[C]** confirmed. The choices that matter most are listed in section 14.

---

## 1. Scope

**In scope:** staff app, buyer mini service, backend API, background jobs, Telegram channel and bot, roles and permissions, Excel and PDF export.

**Out of scope:** province and community access, online payment, refunds, changing an order after it is placed, admin screens.

### Terms used in code

| Term | Code name | Meaning |
|---|---|---|
| Item | `Item` | Product in the shared list |
| Sale | `Sale` | One offer of goods |
| Sale item | `SaleItem` | An item inside a sale, with its own copied name and price |
| Drop-off point | `DropoffPoint` | Where buyers collect and pay |
| Delivery | `SaleDelivery` | One sale at one drop-off point. Holds the delivery status |
| Order | `Order` | One checkout by one buyer, for one drop-off point |
| Order part | `OrderPart` | The goods in an order that come from one sale. Holds the buyer status |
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
  PAY[payments] --> ACCESS
  SALES --> ITEMS
  ORDERS --> SALES
  DELIVERY --> SALES
  DELIVERY --> ORDERS
  PAY --> ORDERS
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
| `deliveries` | Delivery status for each point, arrival, finish |
| `payments` | Payments at the counter, totals by method |
| `telegram` | Channel posts, bot messages, webhook |
| `exports` | Excel and PDF files |
| `outbox`, `audit` | Reliable events, action history |

### 2.5 Main principles

1. **Check permissions, never role names.** `if (role === 'distributor')` must not appear in any codebase.
2. **The server decides.** The frontend hides buttons to keep screens simple, not to protect data.
3. **Status changes go through one place**, so a rule is written once.
4. **Telegram never blocks staff.** Messages go through the outbox. A Telegram problem cannot stop a sale opening or goods being handed over.
5. **Actions are safe to repeat.** Phones lose signal, so pressing twice must not order, charge or message twice.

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
| A13 | Orders by buyer | ORDER-1 | `ORDERS.VIEW` | | Open or later | `GET /staff/sales/:number/orders` | — |
| A14 | Sorting list | ORDER-3 | `ORDERS.VIEW` | | Closed or later | `GET /staff/sales/:number/sorting-list` | — |
| A15 | Export | ORDER-2, ORDER-3 | `ORDERS.EXPORT` | | Open or later | `POST /staff/sales/:number/exports` | Creates a file, audited |
| A16 | List deliveries | DLV-1, DROP-1 | `DELIVERY.VIEW` | ✔ | Closed or later | `GET /staff/deliveries` | Filtered by scope |
| A17 | View delivery | DLV-1, DROP-2 | `DELIVERY.VIEW` | ✔ | Closed or later | `GET /staff/deliveries/:saleNumber/:pointId` | — |
| A18 | **Arrived** | DROP-2 | `DELIVERY.ARRIVE` | ✔ | `waiting_goods` | `POST /staff/deliveries/:saleNumber/:pointId/arrive` | Records all steps, parts become Ready, messages buyers |
| A19 | Pickup list | DROP-3 | `DELIVERY.HANDOVER` | ✔ | `ready_for_pickup` | `GET /staff/deliveries/:saleNumber/:pointId/orders` | — |
| A20 | Scan code | DROP-3 | `DELIVERY.HANDOVER` | ✔ | — | `POST /staff/points/:pointId/scan` | — |
| A21 | View handover | DROP-4 | `DELIVERY.HANDOVER` | ✔ | — | `GET /staff/points/:pointId/orders/:orderNumber/handover` | — |
| A22 | **Take payment, hand over** | DROP-4 | `DELIVERY.HANDOVER` | ✔ | Parts `ready_for_pickup` | `POST /staff/points/:pointId/orders/:orderNumber/handover` | Creates payment, parts become Paid, messages buyer |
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
| B06 | **Place order** | BUY-6 | Sales open, kg left | `POST /buyer/orders` | Takes stock, creates order parts and pickup token |
| B07 | List orders | BUY-7 | Own | `GET /buyer/orders` | — |
| B08 | View order | BUY-7 | Own | `GET /buyer/orders/:number` | — |
| B09 | Pickup code | BUY-9 | Own, at least one part ready | `GET /buyer/orders/:number/pickup-code` | — |

### 5.3 System actions

| ID | Action | Trigger | Effects |
|---|---|---|---|
| S01 | Post sale to the channel | Sale opened | Saves the Telegram message ID |
| S02 | Close sale | Closing time | Sale becomes Closed, edits the post, creates deliveries |
| S03 | Edit post | Closing time changed, sale closed | — |
| S04 | Send Ready message | A18 | One for each order part |
| S05 | Send Paid message | A22 | One for each payment |
| S06 | Complete sale | Last delivery finished | Sale becomes Completed |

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
  ORDERS ||--o{ PAYMENT : "paid by"
  PAYMENT ||--|{ ORDER_PART : covers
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
| `sale` | `number` unique, `name`, `province_id`, `status`, `selling_date`, `pickup_date`, `closes_at`, `delivery_mode`, `created_by`, `published_by`, `published_at`, `closed_at`, `completed_at`, `channel_message_id`, `version` |
| `sale_item` | `sale_id`, `item_id`, `name_km`, `name_en`, `photo_key`, `price_per_kg`, `offered_kg`, `ordered_kg` |
| `sale_delivery` | `sale_id`, `dropoff_point_id`, `status`, `expected_packs`, `received_packs`, `arrived_at`, `arrived_by`, `finished_at`, `finished_by`. Unique on sale and point |
| `delivery_event` | `sale_delivery_id`, `status`, `automatic`, `at`, `by` |

**Orders**

| Table | Columns |
|---|---|
| `buyer` | `telegram_id` unique, `name`, `username`, `phone`, `default_point_id`, `locale`, `can_message` |
| `orders` | `number` unique, `buyer_id`, `dropoff_point_id`, `phone`, `total_kg`, `total_amount`, `pickup_token` unique, `idempotency_key`, `placed_at`. Unique on buyer and idempotency key |
| `order_part` | `order_id`, `sale_id`, `dropoff_point_id`, `status`, `total_kg`, `amount`, `payment_id`, `ready_at`, `paid_at`. Unique on order and sale |
| `order_line` | `order_part_id`, `sale_item_id`, `kg`, `price_per_kg`, `amount` |
| `payment` | `order_id`, `dropoff_point_id`, `method` (`CASH`, `KHQR`), `amount`, `taken_by`, `taken_at`, `idempotency_key` unique |

**Support**

| Table | Columns |
|---|---|
| `outbox` | `type`, `payload`, `dedupe_key` unique, `status`, `attempts`, `next_attempt_at`, `error` |
| `audit_log` | `staff_id`, `action` (such as `A18`), `entity`, `entity_id`, `before`, `after`, `at`, `request_id` |

### 6.3 Rules kept by the database

```sql
ALTER TABLE sale_item ADD CONSTRAINT stock_ok
  CHECK (offered_kg > 0 AND ordered_kg >= 0 AND ordered_kg <= offered_kg);

ALTER TABLE sale ADD CONSTRAINT pickup_is_next_day
  CHECK (pickup_date = selling_date + 1);

ALTER TABLE order_part ADD CONSTRAINT paid_has_payment
  CHECK ((status = 'paid') = (payment_id IS NOT NULL));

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
  closed --> completed: S02 no orders
  completed --> [*]
```

The table stores four statuses. Packing, On the way, Arrived and Ready belong to each delivery, not to the sale.

The status shown in the sales list is worked out:

| Sale | Deliveries | Shown as |
|---|---|---|
| `draft`, `open`, `completed` | Any | Same as the sale |
| `closed` | At least one `waiting_goods` | Closed |
| `closed` | Otherwise | The status furthest behind, leaving out `finished` and `skipped` |

### 7.2 Delivery, one sale at one point

```mermaid
stateDiagram-v2
  [*] --> waiting_goods: S02, orders exist
  [*] --> skipped: S02, no orders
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
  [*] --> ordered: B06
  ordered --> ready_for_pickup: A18
  ready_for_pickup --> paid: A22
  ready_for_pickup --> not_collected: A24
```

An order has no status column. It is worked out from its parts:

| Parts | Order shows |
|---|---|
| At least one `ready_for_pickup`, at least one `ordered` | Partly ready |
| At least one `ready_for_pickup`, none `ordered` | Ready for pickup |
| None `ready_for_pickup`, at least one `ordered` | Ordered. Parts already paid show Paid on their own card |
| Every part `paid` | Paid |
| All parts final, at least one `not_collected` | Past order, with a status on each part |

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

### 8.2 Place an order from several sales (B06)

This is the most sensitive write in the system. It takes stock from several sales, and either all of it succeeds or none of it does.

```mermaid
sequenceDiagram
  participant B as Buyer
  participant A as API
  participant DB as Database
  B->>A: POST /orders, Idempotency-Key
  A->>DB: Order with this buyer and key?
  alt Already placed
    A-->>B: 200 the same order
  end
  A->>DB: BEGIN
  A->>DB: Lock sales FOR SHARE, in id order
  A->>A: Every sale open and before closes_at?
  loop Each sale item, in id order
    A->>DB: UPDATE ordered_kg if enough is left
  end
  alt Something closed or ran out
    A->>DB: ROLLBACK
    A-->>B: 409 BASKET_CHANGED { changes }
  else All good
    A->>DB: Insert order, one part per sale, lines, audit
    A->>DB: COMMIT
    A-->>B: 201 order
  end
```

```sql
-- One statement checks and takes the stock. 0 rows means not enough is left.
UPDATE sale_item
   SET ordered_kg = ordered_kg + :kg
 WHERE id = :saleItemId AND sale_id = :saleId
   AND ordered_kg + :kg <= offered_kg;
```

- Locks are always taken in the same order, so two buyers cannot block each other forever.
- `FOR SHARE` on the sale means the closing job waits for orders already being placed. After closing, the total is final.
- The API collects **every** problem before answering, so the buyer sees all changes at once.
- Prices come from `sale_item`. A price sent by the browser is ignored.
- There is no stock hold and no unpaid timer. Placing the order takes the stock.

### 8.3 Close a sale (S02)

1. A delayed job is set for `closes_at` when the sale opens, and set again when the time changes.
2. The job locks the sale `FOR UPDATE`. It stops if the sale is not open, or if `closes_at` has moved later.
3. It sets `closed`, then creates one `sale_delivery` for each active point with `expected_packs`. A point with no orders becomes `skipped`.
4. If there are no orders at all, the sale goes straight to `completed`.
5. It adds an outbox row to edit the channel post.

A sweep every minute closes anything the delayed job missed. Orders are refused after `closes_at` even if both are late, because B06 checks the time itself.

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
  A->>DB: Order parts at this point: ordered to ready_for_pickup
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

### 8.5 Take payment and hand over (A20 to A22)

```mermaid
sequenceDiagram
  participant B as Buyer
  participant P as Drop-off staff
  participant A as API
  participant DB as Database
  B->>P: Shows QR code
  P->>A: POST /points/sen_sok/scan { token }
  A->>A: Check DELIVERY.HANDOVER for sen_sok
  A-->>P: Order 0147, ready parts, 22,300 riel
  B->>P: Pays by cash or KHQR
  P->>A: POST .../orders/0147/handover { method, partIds, expectedAmount }
  A->>DB: BEGIN, lock the parts
  A->>A: All ready? Amount still the same?
  A->>DB: Insert payment, parts to paid, outbox, audit
  A->>DB: COMMIT
  A-->>P: 200 paid
  A-->>B: "Paid" message, through the worker
```

- Only **ready** parts at this point can be paid. Other parts stay as they are and get their own payment later.
- `expectedAmount` protects against a part becoming ready while staff are looking at the screen. A mismatch gives `409 AMOUNT_CHANGED` and the new amount.
- If two staff confirm the same order, the first succeeds and the second gets `409 ALREADY_PAID` with the time and name.
- **KHQR here is a record, not an integration.** The buyer scans the point's own KHQR, staff check that the money arrived, and the app saves the method.

**Scan results**

| Result | Code | What staff see |
|---|---|---|
| Ready to hand over | `200` | The handover screen |
| Order is for another point | `409 WRONG_POINT` | Name of the right point, no order details |
| Nothing is ready yet | `409 NOT_READY` | The goods have not arrived |
| Already paid | `409 ALREADY_PAID` | Time and staff name |
| Not collected, pickup finished | `409 PICKUP_FINISHED` | Handled by staff outside the app |
| Unknown code | `404 CODE_NOT_FOUND` | Try searching by order number |

### 8.6 Finish pickup (A24)

1. Lock the `sale_delivery`. It must be `ready_for_pickup`.
2. Parts still `ready_for_pickup` become `not_collected`.
3. The delivery becomes `finished`.
4. Lock the sale. If every delivery is `finished` or `skipped`, the sale becomes `completed`.

Totals by method for a sale at a point come from the paid order parts, joined to their payment. Do not add up `payment.amount`, because one payment can cover parts from two sales.

```sql
SELECT p.method, SUM(op.amount) AS amount
  FROM order_part op JOIN payment p ON p.id = op.payment_id
 WHERE op.sale_id = :saleId AND op.dropoff_point_id = :pointId AND op.status = 'paid'
 GROUP BY p.method;
```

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
| Limits | 60 requests a minute for each buyer, 10 for B06 |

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
| 409 | `INVALID_STATUS`, `CHANGED`, `BASKET_CHANGED`, `AMOUNT_CHANGED`, `ALREADY_PAID`, `NOT_READY`, `PICKUP_FINISHED`, `WRONG_POINT` (from a scan) |
| 429 | `TOO_MANY_REQUESTS` |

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
| `ORDERS` | Orders by buyer, with point, items and amount |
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
  "amount": 22300,
  "packs": 8,
  "parts": [
    { "id": "op_1", "saleNumber": "SO-0031", "saleName": "បន្លែចម្រុះ", "status": "ready_for_pickup", "amount": 15500,
      "lines": [{ "name": "ត្រកួន", "kg": 2 }, { "name": "សណ្ដែកកួរ", "kg": 1 }, { "name": "ត្រសក់", "kg": 2 }] },
    { "id": "op_2", "saleNumber": "SO-0032", "saleName": "ត្រសក់ និងល្ពៅ", "status": "ready_for_pickup", "amount": 6800,
      "lines": [{ "name": "ត្រសក់", "kg": 1 }, { "name": "ល្ពៅ", "kg": 2 }] }
  ],
  "laterParts": []
}
```

`amount` and `packs` count ready parts only. Parts that have not arrived are in `laterParts`.

**A22 Take payment and hand over**

```json
{ "method": "KHQR", "partIds": ["op_1", "op_2"], "expectedAmount": 22300 }
```

### 9.3 Buyer endpoints

**B06 Place order**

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

**B08 View order**

```json
{
  "number": "0147",
  "status": "partly_ready",
  "dropoffPoint": { "id": "sen_sok", "name": "ធនាគារជាតិនៃកម្ពុជា សែនសុខ" },
  "totalKg": 8,
  "totalAmount": 22300,
  "readyKg": 3,
  "readyAmount": 6800,
  "placedAt": "2026-12-28T04:40:00Z",
  "parts": [
    { "saleNumber": "SO-0031", "saleName": "បន្លែចម្រុះ", "pickupDate": "2026-12-29", "status": "ordered", "amount": 15500 },
    { "saleNumber": "SO-0032", "saleName": "ត្រសក់ និងល្ពៅ", "pickupDate": "2026-12-29", "status": "ready_for_pickup", "amount": 6800, "readyAt": "2026-12-29T05:10:00Z" }
  ]
}
```

**B09 Pickup code** returns `{ "token": "...", "orderNumber": "0147", "readyAmount": 6800 }`. The token has at least 128 random bits. The QR code holds only the token.

---

## 10. Jobs, Telegram and exports

### 10.1 Outbox

A database change and its message are saved in the same transaction. A worker sends the message afterwards. This way a message is never sent for a change that failed, and never lost for one that succeeded.

| Type | `dedupe_key` | Created by |
|---|---|---|
| `channel.post` | `post:<saleId>` | A10 |
| `channel.edit` | `edit:<saleId>:<version>` | A11, S02 |
| `bot.ready` | `ready:<orderPartId>` | A18 |
| `bot.paid` | `paid:<paymentId>` | A22 |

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
| `/handover/[pointId]/[orderNumber]` | Payment and handover | `DELIVERY.HANDOVER` |
| `/account` | Account | Signed in |

**Rules**

- Phone layout only **[C]**. On a wide screen, keep the phone width and centre it.
- `/deliveries` shows count and handover buttons for points where the person may do them. For other points it shows progress only.
- The three create steps are one form. A new sale stays on the phone until step 2 is complete, because a draft needs every field. After that, save each change on the server.
- A22 is **never** shown as done before the server confirms it. The money and the goods depend on it.
- After a network error on A18 or A22, send the same request again. A22 keeps the same key, and A18 is safe to repeat because of its status check. Show "Not saved yet" until the server answers.
- Refresh open lists every 15 seconds while the screen is visible. No live connection is needed in the first version.
- The code scanner needs the camera, so the site must use HTTPS. Do not rely on the browser's own barcode reader, because not every phone browser has one. Use a JavaScript library, and always offer search by number.

### 11.2 Buyer app: changes to the demo

The demo keeps all data behind `BuyerApi`, so most screens keep their look. Paths below are inside `apps/buyer`, after the move in [2.3](#23-repositories).

| File | Change |
|---|---|
| `src/lib/api/*` | Remove. Types and the client come from `packages/api`, and hooks move to `src/queries/` |
| `src/lib/api/mock.ts`, `seed.ts` | Remove. `apps/mock-api` answers the real addresses instead, so switching to the backend changes one setting |
| `src/features/basket/store.ts` | Holds one sale today. Change to quantities by sale number, saved under a new name so old baskets are dropped |
| `src/features/basket/BasketScreen.tsx` | Group by sale. Replace Pay with Order. Handle `BASKET_CHANGED` |
| `src/features/basket/SwitchSaleSheet.tsx` | Remove |
| `src/features/payment/PayScreen.tsx`, `orders/[number]/pay/page.tsx` | Remove |
| `src/features/orders/OrderScreen.tsx` | Three statuses, one card for each sale. Remove the redirect to the pay page |
| `src/features/orders/PickupScreen.tsx` | Add the amount to pay |
| `src/features/demo/BotScreen.tsx`, `DemoPanel.tsx` | Ready and Paid messages. Remove "Payment arrives" and "Hold ends" |
| `src/locales/km.json`, `en.json` | Split by feature. Khmer text is on the V3 canvas |
| Tests | Update to the new flow |

**When the server answers `BASKET_CHANGED`:** update the basket from `changes`, show what changed at the top, and wait for the buyer to press Order again. Never retry by itself.

---

## 12. Quality requirements

Numbers are starting points to agree.

| Area | Requirement |
|---|---|
| Speed | 95% of reads under 300 ms and writes under 800 ms, measured at the API |
| Load | 200 orders in the 5 minutes before closing, with no overselling |
| Messages | 500 Ready messages sent within 1 minute |
| Availability | Planned maintenance only outside 06:00 to 19:00 Cambodia time |
| Backups | Daily, plus point-in-time recovery. Test a restore before launch |

**Security and privacy**

- HTTPS everywhere. Secrets stay on the server.
- Buyer phone numbers are returned only by A23, and by A19 when a message failed. No export contains them. Buyer names never appear in `PROVINCE_TOTAL`.
- `404` for another buyer's order, so numbers cannot be used to find out what exists.
- Order numbers are easy to guess, so they never give access by themselves. Buyers need the session, and staff need the permission at that point.
- Photo uploads: JPEG, PNG or WebP, up to 5 MB, resized on the server.
- Logs never contain phone numbers, tokens or `initData`.

**Monitoring:** alert when a sale is open 2 minutes past its closing time, when the outbox has rows older than 5 minutes, when channel posts fail, and when `403` answers rise suddenly.

---

## 13. Testing

| Type | What to cover |
|---|---|
| **Permission matrix** | Generate a test for every action in 5.1 with every role: distributor with and without a point, drop-off staff at the right and wrong point, buyer token, no token. New endpoints without a row must fail the build |
| **Stock** | 50 buyers order the last 10 kg at once. Exactly 10 kg is sold |
| **Mixed basket** | One sale closed, one sold out, both together. Nothing is ordered, and all changes are reported |
| **Closing** | An order placed in the same second as closing is either fully in the final total or refused |
| **Repeat** | Same request twice on B06, A18 and A22: one order, one message for each part, one payment |
| **Partial pickup** | Pay part 1, part 2 arrives, pay part 2: two payments, order shows Paid |
| **Status rules** | Every move not in section 7 is refused |
| **End to end** | One sale from Draft to Completed, with two points, two payment methods and one order not collected |

### Work split

| Milestone (PRD section 12) | Backend | Frontend |
|---|---|---|
| 1. Accounts and items | `auth`, `access`, `items`, `audit`, admin command | Move the demo to `apps/buyer` (2.3), then staff sign-in, `useAccess`, tabs, items |
| 2. A sale opens | `sales`, `outbox`, channel posts, closing job | Create in 3 steps, open sale, closing time |
| 3. A buyer orders | Buyer session, `orders`, exports | Demo changes in 11.2, orders by item and buyer, sorting list |
| 4. Goods are handed over | `deliveries`, `payments`, bot messages | Arrived, scan, handover, finish, buyer statuses |

Agree the OpenAPI file for a milestone before both sides start it. Both apps run on the mock API until the real one is ready.

---

## 14. Decisions to make

| # | Decision | Proposal | Alternative | Needed before |
|---|---|---|---|---|
| T1 | Where do roles and permissions live? | Application database. Drop-off points and the audit log need them there | Keycloak roles. One place for IT staff, but points and scopes do not fit well | Milestone 1 |
| T2 | Can this project use the organisation's Keycloak? | Yes, with its own client | A separate realm | Milestone 1 |
| T3 | Shared or separate frontend repositories? | **Decided 28 December 2026:** one repository, two apps (2.3). Still to check: can the deployment setup build two apps from one repository? | Separate repositories, if it cannot, or if different teams will own the apps | Milestone 1 |
| T4 | Where is it hosted? Telegram must reach the webhook, and buyers use the public internet | Public API for buyers. Staff routes limited further if policy asks | Everything public behind the same gateway | Milestone 2 |
| T5 | Is outgoing traffic to `api.telegram.org` allowed? | Check first. Nothing works without it | None | Milestone 2 |
| T6 | How do staff check that KHQR money arrived? | In the bank's own app or device at the point | Connect to a payment provider later. `payment` can hold a reference | Milestone 4 |
| T7 | How are wrong payment methods corrected? | An IT command that adds an audited correction | An undo button with its own permission | Milestone 4 |
| T8 | How is a short delivery recorded in the money totals? | Not recorded. Totals show the full order value (PRD open question 1) | `ORDERS.ADJUST` permission and an adjustment table | Milestone 4 |

### Try first

Two short tests remove most of the risk:

1. **Telegram:** post to a test channel with a direct link button, open the mini service on the right sale, check `initData` on the server, and send a bot message to someone who opened it only from the channel.
2. **Khmer PDF:** export one sorting list and have a Khmer reader check the letters.

## 15. Traceability

| PRD | Actions | Flow |
|---|---|---|
| ITEM-1 to ITEM-3 | A01 to A04 | — |
| SALE-1 to SALE-6 | A05 to A11, A25, S01 to S03 | 8.1, 8.3 |
| ORDER-1 to ORDER-3 | A12 to A15 | 10.4 |
| DLV-1, DROP-1 | A16, A17 | — |
| DROP-2 | A18, S04 | 8.4 |
| DROP-3, DROP-4 | A19 to A22, S05 | 8.5 |
| DROP-5 | A23, A24, S06 | 8.6 |
| ACC-1 | `GET /staff/me` | 4.5 |
| BUY-1 | S01, S03 | 8.1 |
| BUY-2 | B01 | 3.2 |
| BUY-3 to BUY-6 | B03 to B06 | 8.2 |
| BUY-7, BUY-9 | B07 to B09 | 7.3 |
| BUY-8 | S04, S05 | 8.4, 8.5, 10.1 |
| BUY-10 | B02 | — |
