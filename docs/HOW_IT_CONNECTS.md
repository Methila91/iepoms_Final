# How frontend, backend and database connect – and how to change things yourself (v8)

## 1. The picture

```
 BROWSER (frontend)                     NEXT.JS SERVER (backend)                      MySQL (XAMPP)
 app/(site)/…/page.jsx   ──fetch──▶     app/api/…/route.js                            database "iepoms"
 app/(app)/…/page.jsx    ◀──JSON───       lib/api.js        sign-in, role, errors      tables: orders,
 components/*.jsx                         lib/orders.js     orders, prices, removal    order_items,
 lib/client/api.js  (every call           lib/workflow.js   assign → QC → deliver      services, users …
   to the backend goes through here)      lib/prisma.js ──Prisma──▶ (driver adapter) ──▶
                                          prisma/schema.prisma  (tables ↔ models)
```

- `page.jsx` files = frontend screens (run in the browser).
- `route.js` files in `app/api` = backend (run on the server; the only code that touches the database).
- Prisma = the database layer. `prisma/schema.prisma` describes the tables; `lib/prisma.js` connects
  (through the MariaDB/MySQL driver, so no extra engine download is needed).
- One command, `npm run dev`, runs frontend and backend together.

## 2. Example: changing a price

1. Admin types 2.50 on **Services** and clicks Save → `app/(app)/services/page.jsx` calls
   `api("/api/services/3", { method: "PUT", body: {...} })`.
2. Backend `app/api/services/[id]/route.js` checks the Admin sign-in, validates, and runs
   `prisma.service.update(...)` + an audit-log entry.
3. The answer comes back as JSON; a green pop-up appears.
4. The public home page asks `GET /api/public/services` every 5 seconds and shows 2.50 without reloading.

Removing an order works the same way: `DELETE /api/orders/{id}` → `deleteOrder()` in `lib/orders.js`
deletes the order and everything that belongs to it in one transaction; the audit log keeps a record.
Changing the prices of one order: `POST /api/orders/{id}/prices` → `changePrices()` in `lib/orders.js`.

**Photo upload:** the browser sends the photos (multipart form) to `POST /api/portal/orders/{id}/upload`
(client) or `POST /api/orders/{id}/files/upload` (staff). `lib/media.js` checks that each file really is a
picture, saves it in `storage/uploads`, and Prisma records it (`media_files` + `order_files`). The photo is
shown through `GET /api/media/{id}`, which only lets staff of that order and the order's client see it.

## 3. Show it to your supervisor (3 minutes)

1. Open the home page in one window and the Admin **Services** page in another.
   Change a price → Save → the home page changes within 5 seconds.
2. Click the green **Live** light (top right) → list of every request the frontend sent to the backend
   (method, address, status, time). Click a GET line to see the JSON.
3. Open an order → **Change prices** → the total is recalculated. **Audit Log** shows who changed what.
4. **Remove order** → the order disappears from the list, the audit log records the removal.
5. Sign in as `editor1@iepoms.test` in a private window: the editor sees only their own orders and cannot
   open Services (try http://localhost:3000/api/services → `403`).

## 4. Where to change what

| To change… | Edit |
|---|---|
| Website texts, main picture, gallery, contact | `lib/siteContent.js` (pictures in `public/images`) |
| Upload size limit / folder | `.env` → `MAX_UPLOAD_MB`, `UPLOAD_DIR` |
| Colours | `app/globals.css` → `@theme` (`--color-brand`, `--color-page` …) |
| Left menu | `components/AppShell.jsx` → `navFor()` |
| A page | its `page.jsx` in `app/(app)/…` or `app/(site)/…` |
| What a backend address does | its `route.js` in `app/api/…` |
| Order rules (create, edit, prices, removal) | `lib/orders.js` |
| Workflow steps and messages | `lib/workflow.js` |
| Who may do what | `lib/policy.js` |
| Form rules | `lib/rules.js`, `lib/orders.js` (`ORDER_RULES`) |

With `npm run dev` running, saving a file updates the browser by itself.

## 5. Recipes

**A new backend address** – create `app/api/hello/route.js`:
```js
import { route } from "@/lib/api";
import { prisma } from "@/lib/prisma";
export const GET = route(async () => ({ orders: await prisma.order.count() }), { access: "auth" });
```
Open http://localhost:3000/api/hello (signed in) → `{"data":{"orders":34}}`.
Use it on a page: `const { data } = useApi("/api/hello");` then `{data && data.orders}`.

**A new page** – create `app/(app)/hello/page.jsx`:
```jsx
"use client";
import { PageHeader } from "@/components/ui";
export default function Hello() { return <PageHeader title="Hello" />; }
```
Add it to the menu in `components/AppShell.jsx` (`navFor`) and to `allowedRoles()` there, and to
`APP_PATHS` in `proxy.js`.

**A new database column** (example: client website):
1. New file `database/upgrade_v8_client_website.sql` containing
   `ALTER TABLE clients ADD COLUMN website VARCHAR(190) NULL;`
2. `npm run db:upgrade` (runs every `upgrade_v*.sql` once).
3. In `prisma/schema.prisma`, model `Client`: `website String? @db.VarChar(190)`
4. `npm run setup` (regenerates Prisma), restart `npm run dev`.
5. Use it: `lib/rules.js` (`CLIENT_RULES`), `components/ClientForm.jsx`, the client page.

## 6. Built-in safety

- Passwords stored as bcrypt hashes; 5 wrong tries per minute max; sign-out after 30 minutes idle.
- Every backend address checks the role; clients only see their own orders.
- Changing requests need the header `X-Requested-With: iepoms` (blocks cross-site attacks).
- Price changes and removals are written to the audit log, which cannot be edited or deleted.
