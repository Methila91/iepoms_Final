// Uploaded order photos. The FILE is saved in a folder on disk (UPLOAD_DIR, default storage/uploads);
// Prisma records it in the table media_files. Every photo is shown through /api/media/{id}, which checks
// who may see it: staff who may open the order, and that order's client (their own photos + delivered results).
import { promises as fs } from "fs";
import path from "path";
import { randomUUID } from "crypto";
import { prisma } from "@/lib/prisma";
import { config } from "@/lib/config";
import { HttpError, ValidationError } from "@/lib/errors";
import { orderAbilities } from "@/lib/policy";

const ROOT = path.resolve(/* turbopackIgnore: true */ process.cwd(), config.uploadDir);

export const mediaUrl = (id) => `/api/media/${id}`;
export function mediaIdFromUrl(url) {
  const m = String(url || "").match(/^\/api\/media\/(\d+)$/);
  return m ? Number(m[1]) : null;
}

/** Recognise the picture type from its first bytes (the file name or browser type is not trusted). */
export function detectImage(buf) {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { mime: "image/jpeg", ext: "jpg", format: "JPG" };
  if (buf.length > 8 && buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { mime: "image/png", ext: "png", format: "PNG" };
  if (buf.length > 12 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") return { mime: "image/webp", ext: "webp", format: "OTHER" };
  if (buf.length > 6 && /^GIF8[79]a$/.test(buf.toString("ascii", 0, 6))) return { mime: "image/gif", ext: "gif", format: "OTHER" };
  return null;
}

/** Read the uploaded files of a form field and check them. Returns [{ buffer, name }]. */
export async function filesFromForm(form, field = "file") {
  if (!form) throw new HttpError(400, "Please choose a picture to upload.");
  const files = form.getAll(field).filter((f) => f && typeof f === "object" && typeof f.arrayBuffer === "function");
  if (!files.length) throw new ValidationError({ file: ["Please choose a picture to upload."] });
  if (files.length > config.maxFilesPerUpload) throw new ValidationError({ file: [`Upload at most ${config.maxFilesPerUpload} pictures at once.`] });
  const out = [];
  for (const f of files) {
    if (f.size > config.maxUploadMb * 1048576) throw new ValidationError({ file: [`${f.name} is larger than ${config.maxUploadMb} MB.`] });
    const buffer = Buffer.from(await f.arrayBuffer());
    if (!detectImage(buffer)) throw new ValidationError({ file: [`${f.name} is not a JPG, PNG, WEBP or GIF picture.`] });
    out.push({ buffer, name: String(f.name || "picture").replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").slice(0, 200) });
  }
  return out;
}

/** Save one picture to disk and record it. Use inside or outside a transaction (db = prisma or tx). */
export async function saveImage({ buffer, name, orderId = null, userId = null, sourceUrl = null, db = prisma }) {
  const type = detectImage(buffer);
  if (!type) throw new ValidationError({ file: ["This file is not a supported picture."] });
  const now = new Date();
  const rel = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, "0")}/${randomUUID()}.${type.ext}`;
  const full = path.join(ROOT, rel);
  await fs.mkdir(path.dirname(full), { recursive: true });
  await fs.writeFile(full, buffer);
  try {
    return await db.mediaFile.create({
      data: { storagePath: rel, originalName: name, mimeType: type.mime, sizeBytes: buffer.length, orderId, sourceUrl, uploadedById: userId, createdAt: now },
    });
  } catch (e) {
    await fs.unlink(full).catch(() => {});
    throw e;
  }
}

function fullPath(media) {
  const full = path.resolve(ROOT, media.storagePath);
  if (!full.startsWith(ROOT + path.sep)) throw new HttpError(404, "Picture not found.");
  return full;
}

export async function readImage(media) {
  try {
    return await fs.readFile(fullPath(media));
  } catch {
    throw new HttpError(404, "The picture file is missing on the server (folder UPLOAD_DIR).");
  }
}

export async function deleteImageFile(media) {
  await fs.unlink(fullPath(media)).catch(() => {});
}

/** May this person see this picture? */
export async function canView(user, media) {
  if (!media.orderId) return true;
  if (!user) return false;
  const order = await prisma.order.findUnique({ where: { id: media.orderId } });
  if (!order) return false;
  if (user.role === "client") {
    if (!user.clientId || order.clientId !== user.clientId) return false;
    // Clients see their own photos and delivered results, not work in progress.
    const file = await prisma.orderFile.findFirst({ where: { orderId: order.id, url: mediaUrl(media.id) } });
    if (!file) return false;
    if (file.kind === "source") return true;
    return (await prisma.delivery.count({ where: { orderId: order.id, roundNo: { gte: file.roundNo } } })) > 0;
  }
  return (await orderAbilities(user, order)).view;
}
