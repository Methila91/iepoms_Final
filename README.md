# Image Editing Project & Order Management System (IEPOMS) – v11

Full-stack web application for Image Expert India: image-editing orders from receipt to delivery
(confirm → assign editor → editing → QC → delivery → client revision), with role-based sign-in,
client portal, live updates, notifications, reports and an audit log.

| Part | Technology | Folder |
|---|---|---|
| Frontend | Next.js 16 (App Router), React 19, Tailwind CSS 4 | `app/(site)`, `app/(app)`, `components/`, `lib/client/` |
| Backend | Next.js route handlers | `app/api/`, `lib/` |
| Database access | Prisma 6 (MariaDB/MySQL driver adapter) | `prisma/schema.prisma`, `lib/prisma.js` |
| Database | MySQL / MariaDB (XAMPP) | `database/*.sql` |

## Run it

```
npm install
npm run setup
npm run dev        → http://localhost:3000   (admin@iepoms.test / Demo@1234)
```
Start MySQL in XAMPP first. Quick guide: **START_HERE.md** (or double-click **start.bat**). Full steps: **docs/SETUP_GUIDE.md**. How it connects and how to change it:
**docs/HOW_IT_CONNECTS.md**.

## v11 changes – Service pictures
- Every service card on the home page shows a picture. The defaults are the company's own pictures from imageexpertindia.com, matched to each service (`servicePictures` and `categoryPictures` in `lib/siteContent.js`); `npm run demo:pictures` downloads local copies.
- **Admin → Services → Picture**: upload a picture from the computer, paste a link, or go back to the default. Changes show on the home page at once and are in the Audit log.
- Real Estate and Wedding have no pictures on the company website yet, so their cards show an icon until the Admin uploads real examples.
- New/changed files: `database/upgrade_v11_service_pictures.sql`, `prisma/schema.prisma` (Service.imageUrl), `lib/servicePicture.js`, `lib/siteContent.js`, `lib/present.js`, `app/api/services/[id]/picture`, `app/api/services/route.js`, `app/api/public/services/route.js`, `components/ServicePicture.jsx`, home page, Services page, `scripts/demo-pictures.js`, `lib/client/actions.js`.
- After copying this version over an older one: run `npm run setup` once.

## v10 changes – Fair price changes
The price of an order is an agreement with the client, so the Admin can no longer change it freely:

| When | Price goes DOWN | Price goes UP |
|---|---|---|
| Before the company confirms a client order (quote stage) | applies, client notified | applies, client notified |
| After confirmation (staff orders are confirmed at once) | applies, client notified, reason required | **proposal**: old price stays until the client **accepts** in the portal; the client may **decline**; the Admin may **withdraw** it or **record the client's agreement** (by email/phone, with a note) |
| Delivered or cancelled | locked | locked |

- Editing a New order: services already on the order keep their agreed price per image (renaming no longer resets custom prices). More images or services on a confirmed order = a proposal.
- Only one proposal can wait per order. Every change is kept (`price_changes` table) and shown under **Price changes** on the staff and client order pages, in the client's Updates and in the Audit log.
- New/changed files: `database/upgrade_v10_price_changes.sql`, `prisma/schema.prisma` (PriceChange), `lib/prices.js`, `lib/orders.js`, `lib/policy.js`, `lib/present.js`, `app/api/orders/[id]/prices`, `app/api/orders/[id]/price-proposal`, `app/api/portal/orders/[id]/price-proposal`, `app/api/orders/[id]/route.js`, `app/api/portal/orders/[id]/route.js`, `components/PriceChanges.jsx`, `components/OrderForm.jsx`, staff and portal order pages, `lib/client/actions.js`, `scripts/backend.js` (order-price only lowers a confirmed order's price, with a reason).
- After copying this version over an older one: run `npm run setup` once.

## v9.2 changes – Forgot password
- **Sign-in page → "Forgot password?"** (`/forgot-password`): the person enters their email. The answer is the same whether or not the email has an account. For an active account a one-time link is made and the Admins get a notification. In development (`npm run dev`) the link is also printed in the terminal.
- **Admin → "Reset link"** on Staff users and on each client's page (portal logins): makes a one-time link to send to the person (**Copy link** or **Open in email**).
- **`/reset-password?token=…`**: the person chooses a new password. The link works once, for 30 minutes; a newer link cancels older ones; all old sign-ins of that user end; the change is in the Audit log.
- Security: only a SHA-256 hash of the link is stored (`password_resets` table), max 5 requests per hour per network.
- There is no email server in this project, so the system does not send emails by itself: the Admin sends the link. Sending it automatically needs an SMTP email account (future work).
- New/changed files: `database/upgrade_v9_password_reset.sql`, `prisma/schema.prisma` (PasswordReset), `lib/passwordReset.js`, `app/api/password/forgot`, `app/api/password/reset`, `app/api/users/[id]/reset-link`, `app/(site)/forgot-password`, `app/(site)/reset-password`, `components/ResetLink.jsx`, login, Staff users and client pages, `lib/client/actions.js`.
- After copying this version over an older one: run `npm run setup` once (adds the new table, keeps your data).

## v9 changes

- New service line: **Real Estate Photo Editing** (HDR blending, sky replacement, day to dusk, virtual staging,
  object removal) and **Wedding Photo Editing** (colour correction, retouching, album design), marked NEW on
  the home page. Prices are demo values – set the real ones on the Services page.
- **Client reviews and ratings**: clients rate delivered orders (1–5 stars + comment); Admin page
  "Client reviews" with average rating and show/hide; reviews on the home page; average rating per editor
  in Reports.

## v8 changes

- Photo upload from computer/phone is back: clients when ordering and on their order page (until work
  starts), staff on the order page. Google Drive / Dropbox links still work.
- Demo pictures always available: `npm run setup` saves the website pictures into `public/images` and gives
  every demo order example before/after photos (`npm run demo:pictures`).
- Signing in as another user in another tab now switches the old tab too (one browser = one sign-in);
  quick demo sign-in buttons on the sign-in page.

## v7 changes

- Simpler: picture upload / media / gallery-editing screens removed. Website texts and pictures are in
  one file, `lib/siteContent.js`.
- New: **Change prices** of an order, **Remove order**, quick price change on **Services**.
- `npm run setup` does `.env`, Prisma and the database in one step.
- Prisma uses the MariaDB/MySQL JavaScript driver (no engine download); Next.js 16.

## Tested

v9 was installed and run on a test machine with MariaDB 10.11 and Node 22: production build, development
mode, upgrading a database from the earlier versions, a new installation, and 133 automated checks over the
real backend (sign-in for every role, price change, order create/edit/price change/removal, the whole
workflow, client order confirmation, sign-up approval, photo uploads and who may see them, the new services,
reviews and who may write/see them, every page) plus click-throughs in a real browser. Not tested there:
Windows itself, XAMPP's MariaDB version, and downloading the pictures from the company website (no access
from the test machine – placeholder pictures were used for the test).
