# How to run IEPOMS (Windows) – v9

Image Editing Project & Order Management System · Next.js (frontend + backend) · Prisma · MySQL (XAMPP)

## You need (once)

- **Node.js 22 LTS** – https://nodejs.org (the LTS button)
- **XAMPP** – only its **MySQL** is used
- **VS Code**

## Start it the first time

1. Extract `iepoms_next_v9.zip` to `C:\xampp\htdocs\` → you get `C:\xampp\htdocs\iepoms-next`.
   (`package.json` must be directly inside that folder.)
2. **XAMPP Control Panel** → **Start** next to **MySQL**.
3. VS Code → **File → Open Folder** → `C:\xampp\htdocs\iepoms-next` → **Terminal → New Terminal**.
4. Type these three commands, one after another:
   ```
   npm install
   npm run setup
   npm run dev
   ```
   - `npm install` downloads the packages (a few minutes, only once).
   - `npm run setup` does everything else: creates `.env` (with a secret), prepares Prisma, creates the
     database with demo data – or, if you already have the `iepoms` database, keeps your data and only adds
     what is missing – and saves the demo pictures (needs internet once). It is safe to run again.
   - `npm run dev` starts the website **and** the backend. Wait for **Ready**.
5. Open **http://localhost:3000** → **Sign in** → click **Admin** under "Demo accounts" → **Sign in**.

> **One browser window = one signed-in user.** All tabs of a browser share the same sign-in. To show two
> roles at the same time (e.g. Admin and Client), open the second one in a **private/InPrivate window** or
> another browser. If you sign in as someone else in another tab, the old tab switches to that account.

> Already have the project from before? Copy your old `.env` into the new folder first; `npm run setup`
> keeps it. Your MySQL data is never deleted by setup.

## Every day after that

1. XAMPP → Start **MySQL**
2. VS Code terminal (in the project folder) → `npm run dev`
3. Open http://localhost:3000 · stop with **Ctrl + C**

## What you can do as Admin

| Task | Where |
|---|---|
| **Change a service price** | **Services** → type the new price in the table → **Save**. The home page shows it within seconds; new orders use it. |
| **Create an order** | **New order** (left menu) |
| **Edit an order** (while it is New) | open the order → **Edit** |
| **Change the price of one order** | open the order → **Change prices** → type price per image → **Save prices** |
| **Remove an order** | open the order → **Remove order** → type the order number → **Remove order** |
| Assign editor, QC, deliver | buttons on the order page |
| Approve new client sign-ups | **Sign-ups** |
| Add photos to an order | open the order → drop photos in **Upload … photos** (or add a Google Drive link) |
| See client reviews, hide one from the website | **Client reviews** (left menu, under Insights) |
| Real estate / wedding services and prices | **Services** – they are demo prices: set the real price and text there |

**Clients** place orders at **+ New order**: they choose photos from their computer or phone, and/or paste a
Google Drive / Dropbox link (Drive: Share → "Anyone with the link" → Copy link). Until work starts they can
add more photos on their order page. They only ever see their own orders. After delivery they can rate the
order (1–5 stars + comment) on its page; shown reviews appear on the home page under "What our clients say".

Other logins (password `Demo@1234`): `editor1@iepoms.test`, `qc1@iepoms.test`, `client1@iepoms.test`.

## Change the website texts and pictures yourself

Open **`lib/siteContent.js`** in VS Code. It contains the home-page title and texts, the main picture,
contact details and the list of "Our work" pictures, with instructions at the top. Edit, save – the site
updates (with `npm run dev` running).

`npm run setup` saves these pictures into `public/images` (from the company website, needs internet once) and
gives every demo order example before/after photos. If you were offline, run `npm run demo:pictures` later.
Your own picture: copy it into `public/images` and write `"/images/name.jpg"` in the file.

## Commands

| Command | What it does |
|---|---|
| `npm install` | install packages (once, or after changing `package.json`) |
| `npm run setup` | `.env` + Prisma + database (safe to repeat) |
| `npm run dev` | start website + backend at http://localhost:3000 |
| `npm run check` | test the database connection and setup |
| `npm run demo:pictures` | save the website pictures + give orders example photos (also done by setup) |
| `npm run build` then `npm run start` | faster "production" run |

## If something goes wrong

| You see | Do this |
|---|---|
| `Missing script: "setup"` / `"dev"` | The terminal is in the wrong folder. Right-click `package.json` → **Open in Integrated Terminal**. |
| `Can't reach database` / `ECONNREFUSED` | Start MySQL in XAMPP. |
| `Access denied for user 'root'` | Your MySQL has a password: put it in `.env` → `DATABASE_URL="mysql://root:PASSWORD@localhost:3306/iepoms"` |
| `Prisma is not installed in this folder` | Run `npm install`, then `npm run setup`. |
| npm asks "Need to install prisma@8 … Ok to proceed?" | Answer **n**. Use `npm run setup` instead of `npx prisma …`. |
| Terminal shows `fwd-i-search:` | You pressed Ctrl+S in the terminal. Press **Esc**. |
| No pictures on the home page / orders | Run `npm run demo:pictures` while online, then restart `npm run dev`. If it says the site refused, copy pictures into `public/images` yourself. |
| Admin page says **403 Access denied** | This browser is signed in as another user (in another tab). Sign in again as Admin, or use a private window for the other user. |
| Upload says "larger than 15 MB" | Use a smaller photo, share a Google Drive link instead, or raise `MAX_UPLOAD_MB` in `.env`. |
| Prisma Studio shows "Unable to run script" | Prisma Studio does not work with this project's database driver. Use the admin panel (or phpMyAdmin) to look at data. |
| Port 3000 in use | Another `npm run dev` is still running – close that terminal, or use `npm run dev -- -p 3001`. |
| Anything else | `npm run check` – it says what is wrong. |

Do not run `npx prisma db push`, `npx prisma migrate` or `npm audit fix --force`.
