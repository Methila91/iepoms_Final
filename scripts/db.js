// Database tool that works through Prisma – no phpMyAdmin, PHP or mysql.exe needed.
//
//   npm run db:setup            create the database "iepoms" and its tables (empty), if it does not exist yet
//   npm run db:setup -- --demo  same, but with the FICTIONAL demo data (demo logins, password Demo@1234)
//   npm run db:upgrade          add the newest tables/columns (database/upgrade_*.sql) to an older database (safe to run again)
//
// db:setup refuses to touch a database that already has tables. To start over and DELETE ALL DATA:
//   npm run db:setup -- --demo --reset
const fs = require("fs");
const path = require("path");
const readline = require("readline");
const { loadEnv } = require("./env");

loadEnv();
const { createPrisma } = require("../lib/db-connection.cjs");
const args = process.argv.slice(2);
const command = args[0];
const has = (flag) => args.includes(flag);

/** Split a .sql file into single statements (respects quotes and comments). */
function splitSql(text) {
  const out = [];
  let cur = "";
  let quote = null;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    const next = text[i + 1];
    if (!quote && c === "-" && next === "-") { while (i < text.length && text[i] !== "\n") i++; cur += "\n"; continue; }
    if (!quote && c === "/" && next === "*") { i = text.indexOf("*/", i + 2); if (i < 0) break; i++; continue; }
    if (quote) {
      cur += c;
      if (c === "\\") { cur += text[++i] || ""; continue; }
      if (c === quote) { if (next === quote) { cur += text[++i]; } else quote = null; }
      continue;
    }
    if (c === "'" || c === '"' || c === "`") { quote = c; cur += c; continue; }
    if (c === ";") { if (cur.trim()) out.push(cur.trim()); cur = ""; continue; }
    cur += c;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

function parseUrl() {
  const raw = process.env.DATABASE_URL;
  if (!raw) throw new Error("DATABASE_URL is missing in .env (copy .env.example to .env first).");
  const u = new URL(raw);
  const db = decodeURIComponent(u.pathname.replace(/^\//, ""));
  if (!/^[A-Za-z0-9_]+$/.test(db)) throw new Error("DATABASE_URL must end with a simple database name, e.g. /iepoms");
  // One connection, so session settings such as FOREIGN_KEY_CHECKS apply to every statement.
  const one = (url) => { url.searchParams.set("connection_limit", "1"); return url.toString(); };
  const server = new URL(raw); server.pathname = "/mysql";
  return { db, url: one(new URL(raw)), serverUrl: one(server) };
}

async function runFile(prisma, file, { tolerate = null } = {}) {
  const statements = splitSql(fs.readFileSync(path.join(__dirname, "..", "database", file), "utf8"));
  let done = 0;
  let skipped = 0;
  for (const sql of statements) {
    try {
      await prisma.$executeRawUnsafe(sql);
      done++;
    } catch (e) {
      // "Already done" errors are skipped. A CREATE TABLE may only be skipped when the table already exists.
      const okToSkip = tolerate && (/^CREATE\s+TABLE/i.test(sql) ? /already exists/i.test(e.message) : tolerate.test(e.message));
      if (okToSkip) { skipped++; continue; }
      throw new Error(`${e.message.split("\n").filter(Boolean).pop()}\n  in: ${sql.slice(0, 120).replace(/\s+/g, " ")}…`);
    }
    if (statements.length > 30 && done % 20 === 0) process.stdout.write(`\r  ${done}/${statements.length} statements`);
  }
  if (statements.length > 30) process.stdout.write("\n");
  return { done, skipped };
}

function ask(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => rl.question(question, (a) => { rl.close(); resolve(a.trim()); }));
}

async function setup() {
  const { db, url, serverUrl } = parseUrl();
  const server = createPrisma(serverUrl);
  try {
    await server.$executeRawUnsafe(`CREATE DATABASE IF NOT EXISTS \`${db}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    console.log(`OK    database "${db}" is there`);
  } finally {
    await server.$disconnect();
  }
  const prisma = createPrisma(url);
  try {
    const tables = await prisma.$queryRawUnsafe("SELECT COUNT(*) AS n FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE()");
    const count = Number(tables[0].n);
    if (count > 0 && !has("--reset")) {
      if (has("--quiet")) { console.log(`OK    database "${db}" already has its tables (kept as they are)`); return; }
      console.log(`The database "${db}" already has ${count} tables, so nothing was changed.`);
      console.log("  - To add the newest tables/columns to it:  npm run db:upgrade");
      console.log("  - To DELETE EVERYTHING and start again:    npm run db:setup -- --demo --reset");
      return;
    }
    if (count > 0) {
      const answer = await ask(`This DELETES ALL DATA in "${db}" (${count} tables). Type DELETE to continue: `);
      if (answer !== "DELETE") { console.log("Stopped. Nothing was changed."); return; }
    }
    const file = has("--demo") ? "iepoms_mysql_full.sql" : "schema.mysql.sql";
    console.log(`Creating tables${has("--demo") ? " and fictional demo data" : ""} from database/${file} …`);
    const r = await runFile(prisma, file);
    console.log(`OK    ${r.done} statements done`);
    if (has("--quiet")) return;
    if (has("--demo")) console.log('\nDemo logins (password "Demo@1234"): admin@iepoms.test, editor1@iepoms.test, qc1@iepoms.test, client1@iepoms.test');
    else console.log('\nNext, create your first Admin:\n  npm run db:seed -- --name "Your Name" --email you@company.com --password "Strong123"');
    console.log("Then: npx prisma generate  and  npm run dev");
  } finally {
    await prisma.$disconnect();
  }
}

async function upgrade() {
  const { url } = parseUrl();
  const prisma = createPrisma(url);
  try {
    const files = fs.readdirSync(path.join(__dirname, "..", "database")).filter((f) => /^upgrade_v\d+_.*\.sql$/.test(f))
      .sort((a, b) => Number(a.match(/\d+/)[0]) - Number(b.match(/\d+/)[0]));
    for (const file of files) {
      const r = await runFile(prisma, file, { tolerate: /Duplicate column|already exists|Duplicate key name|Duplicate foreign key|errno: 121|Can't write; duplicate key|Can't DROP/i });
      console.log(r.skipped ? `OK    ${file} (${r.skipped} part(s) were already there)` : `OK    ${file}`);
    }
    console.log("Upgrade done.");
  } finally {
    await prisma.$disconnect();
  }
}

const run = command === "setup" ? setup : command === "upgrade" ? upgrade : null;
if (!run) {
  console.log("Use: npm run db:setup  |  npm run db:setup -- --demo  |  npm run db:upgrade");
  process.exit(1);
}
run().catch((e) => {
  console.error(`\nError: ${e.message}`);
  if (/Can't reach database server|ECONNREFUSED/i.test(e.message)) console.error("Is MySQL started in the XAMPP Control Panel?");
  if (/did not initialize|Cannot find module/i.test(e.message)) console.error("Run: npm install  and then  npx prisma generate");
  process.exit(1);
});
