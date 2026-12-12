// npm run setup — prepares everything after "npm install", in one go:
//   1. creates .env (with a random SESSION_SECRET) if it does not exist yet
//   2. generates the Prisma Client  (npx prisma generate)
//   3. creates the database with demo data if it does not exist, otherwise adds any missing upgrades
// Safe to run again at any time: it never deletes data.
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { spawnSync } = require("child_process");

const root = path.join(__dirname, "..");
const run = (cmd, args) => {
  console.log(`\n> ${cmd} ${args.join(" ")}`);
  const r = spawnSync(process.execPath, args, { cwd: root, stdio: "inherit" }); // always "node …"
  if (r.status !== 0) {
    console.error(`\nSetup stopped: "${cmd} ${args.join(" ")}" failed (see the message above).`);
    process.exit(1);
  }
};

// 1. .env
const env = path.join(root, ".env");
if (!fs.existsSync(env)) {
  const example = fs.readFileSync(path.join(root, ".env.example"), "utf8");
  const secret = crypto.randomBytes(32).toString("hex");
  fs.writeFileSync(env, example.replace(/^SESSION_SECRET=.*$/m, `SESSION_SECRET="${secret}"`));
  console.log("OK    .env created with a new random SESSION_SECRET");
} else {
  console.log("OK    .env already exists (kept as it is)");
}

// 2. Prisma Client (with the Prisma version of this project – never the newest one from the internet)
const prismaCli = path.join(root, "node_modules", "prisma", "build", "index.js");
if (!fs.existsSync(prismaCli)) {
  console.error('\nPrisma is not installed in this folder. Run "npm install" first, then "npm run setup" again.');
  process.exit(1);
}
run("node", [prismaCli, "generate"]);

// 3. Database: create with demo data if empty, then apply upgrades (both skip what already exists)
run("node", ["scripts/db.js", "setup", "--demo", "--quiet"]);
run("node", ["scripts/db.js", "upgrade"]);

// 4. Demo pictures (website + example photos on orders). Not fatal: without internet the site still works.
console.log("\n> node scripts/demo-pictures.js");
const pics = spawnSync(process.execPath, ["scripts/demo-pictures.js"], { cwd: root, stdio: "inherit" });
if (pics.status !== 0) console.log("WARN  Demo pictures were not completed. Run  npm run demo:pictures  later when you are online.");

console.log("\nSetup finished. Start the website with:  npm run dev   then open http://localhost:3000");
console.log('Demo Admin: admin@iepoms.test / Demo@1234\n');
