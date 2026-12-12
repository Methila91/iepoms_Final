# IEPOMS – how to run it (Windows + XAMPP)

## Once, on a new computer (or after extracting a new version)
1. Install **Node.js LTS** (nodejs.org) and **XAMPP**.
2. In XAMPP, start **MySQL**. Also start **Apache** if you want phpMyAdmin.
3. Open a terminal in this folder (the one that has `package.json`) and run:
   ```
   npm install
   npm run setup
   ```
   `setup` creates `.env`, prepares Prisma, creates the `iepoms` database with demo data and downloads the demo pictures.
   If you copy your old `.env` into a new version's folder, run `npm run setup` anyway: it keeps your data and only adds what is new.

## Every time
1. XAMPP → start **MySQL** (and **Apache** for phpMyAdmin).
2. Double-click **start.bat**, or run `npm run dev` in this folder.
3. Open the **Local** address the terminal prints (normally http://localhost:3000).
4. Keep the terminal open while you use the website. Ctrl+C stops it.

## Changing a price (fair price rule)
Before confirmation a price change applies at once. After confirmation a lower price applies at once, but a higher price is sent to the client, who accepts or declines it in the portal. Delivered and cancelled orders are locked. The client is notified every time.

## Service pictures
Admin → Services → **Picture**: upload a picture or paste a link for any service. Real Estate and Wedding need real example pictures (they show an icon until then).

## Forgot password
Sign-in page → **Forgot password?** The Admin gets a notification and sends a **Reset link** (Staff users page, or the client's page). During `npm run dev` the link is also printed in the terminal.

## Check that everything is connected
```
npm run check
```
It tests `.env`, the Prisma connection to MySQL and the tables.

## Demo accounts
Use the Admin / Editor / QC / Client buttons on the login page. Use one browser (or a private window) per account.

## Backend commands (Prisma, without the website)
```
node scripts/backend.js            (list of commands)
node scripts/backend.js orders
node scripts/backend.js order-delete ORD-2026-0001
node scripts/backend.js order-price ORD-2026-0001 64 1.00 Discount for late delivery
node scripts/backend.js logs
```
Refresh the website (F5) to see the change there.

## View the database
http://localhost/phpmyadmin → `iepoms`. Prisma Studio can show the tables but cannot edit or delete in this project.

## If something goes wrong
| What you see | Fix |
|---|---|
| "database unavailable" / page content cannot be loaded | Start MySQL in XAMPP, then F5 |
| Port 3000 is in use | Use the address the terminal prints (3001, 3002…) |
| "Missing script" / no package.json | You are in the wrong folder; `cd` into the folder that has package.json |
| 403 after switching users | Sign out, or use a separate browser for each role |
| Start again with fresh demo data | phpMyAdmin → drop database `iepoms`, then `npm run setup` |
