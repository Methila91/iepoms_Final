// npm run db:seed -- --name "Your Name" --email you@company.com --password "YourPass123"
// Creates the FIRST Admin account in an empty database (for example after  npm run db:setup ,
// which has the tables but no data). It never changes or deletes anything if a user already exists.
// For the full fictional demo data use  npm run db:setup -- --demo  instead.
const bcrypt = require("bcryptjs");
const { loadEnv } = require("../scripts/env");

loadEnv();
const { createPrisma } = require("../lib/db-connection.cjs");

function arg(name) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : undefined;
}

async function main() {
  const prisma = createPrisma();
  try {
    const existing = await prisma.user.count();
    if (existing > 0) {
      console.log(`The database already has ${existing} user(s). Nothing was changed.`);
      return;
    }
    const name = arg("name");
    const email = (arg("email") || "").toLowerCase();
    const password = arg("password") || "";
    if (!name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Give --name "Full Name" --email you@company.com --password "..."');
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) throw new Error("The password needs at least 8 characters with letters and numbers.");
    const now = new Date();
    const user = await prisma.user.create({ data: { name, email, password: await bcrypt.hash(password, 10), role: "admin", isActive: true, createdAt: now, updatedAt: now } });
    await prisma.auditLog.create({ data: { action: "user.created", actorId: null, entityType: "user", entityId: user.id, details: JSON.stringify({ name, role: "admin", via: "seed" }), createdAt: now } });
    console.log(`Admin account created for ${email}. Start the site with "npm run dev" and sign in.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => { console.error(`Error: ${e.message}`); process.exit(1); });
