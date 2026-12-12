// npm run demo:pictures  (also run by "npm run setup")
//   1. saves every picture listed in lib/siteContent.js into public/images, so the home page and
//      "Our work" show them from this computer (needs internet once; already saved pictures are skipped);
//   2. gives every order that has no pictures yet an example "before" photo (and an "after" photo for the
//      rounds already edited), chosen by the order's main service – e.g. jewelry photos for jewelry orders.
// Safe to run again. Use the company's pictures only with the company's permission.
const fs = require("fs");
const path = require("path");
const { pathToFileURL } = require("url");
const { loadEnv } = require("./env");

loadEnv();
process.removeAllListeners("warning"); // hide Node's note about reading lib/siteContent.js (it is harmless)
const root = path.join(__dirname, "..");
const dir = path.join(root, "public", "images");
const fileName = (url) => decodeURIComponent(String(url).split("?")[0].split("/").pop());

// Order photos: first rule whose words match the order's main service → [before picture, after picture]
const RULES = [
  [/jewel|ring|necklace|earring|watch|diamond/i, ["Other-Retouching-Services_Before.webp", "Jewerly.webp"]],
  [/ghost|mannequin/i, ["E-commerce-Photo-Editing_Before.webp", "Ghost-Mannequin.webp"]],
  [/shadow|reflection/i, ["E-commerce-Photo-Editing_Before.webp", "Drop-Shadow.webp"]],
  [/colou?r/i, ["E-commerce-Photo-Editing_Before.webp", "Color-Corection.webp"]],
  [/background|clipping|mask|resiz|crop/i, ["E-commerce-Photo-Editing_Before.webp", "Removal.webp"]],
  [/product|e-?commerce|shoe/i, ["E-commerce-Photo-Editing_Before.webp", "E-commerce-Photo-Editing_After.webp"]],
  [/headshot/i, ["Photo-Retouching_Before.webp", "thumb_tab_Headshot_service.webp"]],
  [/portrait/i, ["Photo-Retouching_Before.webp", "thumb_tab_Portrait_service.webp"]],
  [/model/i, ["Photo-Retouching_Before.webp", "Model-1.webp"]],
  [/high.?end|newborn|maternity|retouch|photo/i, ["Photo-Retouching_Before.webp", "Photo-Retouching_After.webp"]],
];
const DEFAULT_PAIR = ["E-commerce-Photo-Editing_Before.webp", "E-commerce-Photo-Editing_After.webp"];

async function downloadPictures() {
  const { siteContent, gallery, servicePictures = {}, categoryPictures = {} } = await import(pathToFileURL(path.join(root, "lib", "siteContent.js")).href);
  const urls = new Set([siteContent.heroBefore, siteContent.heroAfter, ...gallery.flatMap((g) => [g.before, g.after]), ...Object.values(servicePictures), ...Object.values(categoryPictures)].filter((u) => /^https?:\/\//.test(u || "")));
  fs.mkdirSync(dir, { recursive: true });
  let saved = 0;
  const failed = [];
  for (const url of urls) {
    const file = path.join(dir, fileName(url));
    if (fs.existsSync(file)) continue;
    try {
      const res = await fetch(encodeURI(decodeURI(url)), {
        headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36", Accept: "image/avif,image/webp,image/*,*/*;q=0.8", Referer: new URL(url).origin + "/" },
        signal: AbortSignal.timeout(45000),
      });
      if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 100 || /^\s*</.test(buf.toString("utf8", 0, 20))) throw new Error("the site answered with a web page, not a picture");
      fs.writeFileSync(file, buf);
      saved++;
    } catch (e) {
      failed.push(`${fileName(url)} (${e.message})`);
    }
  }
  const have = fs.readdirSync(dir).filter((f) => /\.(webp|jpe?g|png|gif)$/i.test(f)).length;
  console.log(`OK    website pictures: ${saved} downloaded now, ${have} in public/images`);
  if (failed.length) console.log(`WARN  ${failed.length} could not be downloaded (no internet, or the site refused):\n        ${failed.slice(0, 5).join("\n        ")}`);
}

async function attachToOrders() {
  const { createPrisma } = require("../lib/db-connection.cjs");
  const prisma = createPrisma();
  try {
    const admin = await prisma.user.findFirst({ where: { role: "admin", isActive: true }, orderBy: { id: "asc" } });
    if (!admin) { console.log("WARN  no Admin account yet – order pictures skipped"); return; }
    const orders = await prisma.order.findMany({ include: { items: { include: { service: true } }, files: true }, orderBy: { id: "asc" } });
    let done = 0;
    for (const o of orders) {
      if (o.files.some((f) => f.url.startsWith("/images/") || f.url.startsWith("/api/media/"))) continue; // already has pictures
      const main = [...o.items].sort((a, b) => b.quantity - a.quantity)[0];
      const label = main ? `${main.service.name} ${main.service.category}` : o.title;
      const rule = RULES.find(([re]) => re.test(label));
      const [before, after] = rule ? rule[1] : DEFAULT_PAIR;
      if (!fs.existsSync(path.join(dir, before)) || !fs.existsSync(path.join(dir, after))) continue; // picture not downloaded
      const edited = ["in_qc", "approved", "delivered"].includes(o.status) ? o.revisionCount + 1 : ["revision_required", "in_progress"].includes(o.status) ? o.revisionCount : 0;
      const rows = [{ kind: "source", roundNo: 1, name: before }];
      for (let r = 1; r <= edited; r++) rows.push({ kind: "output", roundNo: r, name: after });
      for (const row of rows) {
        const now = new Date();
        const size = fs.statSync(path.join(dir, row.name)).size;
        const f = await prisma.orderFile.create({ data: { orderId: o.id, roundNo: row.roundNo, kind: row.kind, url: `/images/${encodeURIComponent(row.name)}`, originalName: `example-${row.kind === "source" ? "before" : "after"}-${row.name}`, fileFormat: "OTHER", sizeBytes: BigInt(size), addedById: admin.id, createdAt: now } });
        await prisma.auditLog.create({ data: { action: "file.added", orderId: o.id, actorId: admin.id, entityType: "file", entityId: f.id, details: JSON.stringify({ kind: row.kind, name: f.originalName, round: row.roundNo, via: "demo pictures" }), createdAt: now } });
      }
      done++;
    }
    console.log(`OK    example pictures added to ${done} order(s)`);
  } finally {
    await prisma.$disconnect();
  }
}

(async () => {
  await downloadPictures();
  if (!process.argv.includes("--no-orders")) await attachToOrders();
})().catch((e) => {
  console.error(`WARN  demo pictures: ${e.message.split("\n").filter(Boolean).pop()}`);
  process.exitCode = 1;
});
