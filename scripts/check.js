// npm run check — tests the backend ↔ database connection without opening the website.
// Shows: is .env present, can Prisma reach MySQL, how many rows each table has, are the audit-log locks there.
const { loadEnv } = require("./env");

async function main() {
  const ok = (t) => console.log(`  OK    ${t}`);
  const bad = (t) => { console.log(`  FAIL  ${t}`); process.exitCode = 1; };
  console.log("\nIEPOMS check\n");

  if (!loadEnv()) bad(".env file not found. Copy .env.example to .env first.");
  else ok(".env file found");
  if ((process.env.SESSION_SECRET || "").length >= 32 && !/change-this/.test(process.env.SESSION_SECRET)) ok("SESSION_SECRET is set");
  else bad("SESSION_SECRET is missing or shorter than 32 characters (sign-in will not work)");
  if (!process.env.DATABASE_URL) { bad("DATABASE_URL is missing in .env"); return; }

  let prisma;
  try { prisma = require("../lib/db-connection.cjs").createPrisma(); } catch (e) { bad(`Prisma is not ready (${e.message.split("\n")[0]}). Run: npm install  and then  npm run setup`); return; }
  try {
    await prisma.$queryRaw`SELECT 1`;
    ok(`Connected to MySQL (${process.env.DATABASE_URL.replace(/\/\/([^:]+):[^@]*@/, "//$1:***@")})`);
    const tables = { client: "clients", user: "users", service: "services", order: "orders", orderItem: "order_items", orderFile: "order_files", qcReview: "qc_reviews", auditLog: "audit_logs", notification: "notifications" };
    for (const [model, table] of Object.entries(tables)) {
      try { ok(`${table.padEnd(15)} ${await prisma[model].count()} row(s)`); } catch (e) {
        bad(`${table}: ${e.message.split("\n").filter(Boolean).pop()}`);
        console.log("        Run: npm run setup");
      }
    }
    try {
      await prisma.order.count({ where: { confirmation: "pending" } });
      ok("v5 columns present (order confirmation, sign-up approval)");
    } catch {
      bad("v5 columns are missing. Run: npm run setup");
    }
    const fk = await prisma.$queryRaw`SELECT COUNT(*) AS n FROM information_schema.REFERENTIAL_CONSTRAINTS WHERE CONSTRAINT_SCHEMA = DATABASE() AND CONSTRAINT_NAME = 'fk_audit_order'`;
    if (Number(fk[0].n) === 0) ok("v7 ready (orders can be removed)");
    else bad("v7 upgrade missing (orders cannot be removed yet). Run: npm run db:upgrade");
    const triggers = await prisma.$queryRaw`SELECT TRIGGER_NAME AS name FROM information_schema.TRIGGERS WHERE TRIGGER_SCHEMA = DATABASE() AND EVENT_OBJECT_TABLE = 'audit_logs'`;
    if (triggers.length >= 2) ok("Audit log is protected (no update / no delete triggers)");
    else bad("Audit-log triggers are missing. The tables were not created by npm run db:setup (see docs/SETUP_GUIDE.md).");
  } catch (e) {
    bad(`Cannot reach the database: ${e.message.split("\n").filter(Boolean).pop()}`);
    console.log("        Is MySQL started in the XAMPP Control Panel? No database yet? Run: npm run db:setup -- --demo");
  } finally {
    await prisma.$disconnect();
  }
  console.log(process.exitCode ? "\nSomething needs fixing (see FAIL above).\n" : "\nEverything is ready. Run: npm run dev\n");
}

main();
