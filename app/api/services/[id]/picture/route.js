// The picture of a service card on the home page (Admin).
//   POST   /api/services/{id}/picture  multipart field "file"  → upload a picture from the computer
//   POST   /api/services/{id}/picture  {url}                   → use a link (https://… or /images/… in public/images)
//   DELETE /api/services/{id}/picture                          → back to the default picture (lib/siteContent.js)
// An uploaded picture is stored like order photos (media_files, UPLOAD_DIR) but with no order, so everyone may see it.
import { route, idParam, ADMIN } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { HttpError, ValidationError } from "@/lib/errors";
import { audit } from "@/lib/audit";
import { filesFromForm, saveImage, mediaUrl, mediaIdFromUrl, deleteImageFile } from "@/lib/media";
import { pictureFor } from "@/lib/servicePicture";

/** Remove the old uploaded picture file (only one that this service owned, never an order photo). */
async function dropOldUpload(url) {
  const id = url ? mediaIdFromUrl(url) : null;
  if (!id) return;
  const media = await prisma.mediaFile.findUnique({ where: { id } });
  if (!media || media.orderId) return;
  const stillUsed = await prisma.service.count({ where: { imageUrl: url } });
  if (stillUsed) return;
  await prisma.mediaFile.delete({ where: { id } });
  await deleteImageFile(media);
}

async function setPicture({ service, url, user, ip, how }) {
  await prisma.$transaction(async (tx) => {
    await tx.service.update({ where: { id: service.id }, data: { imageUrl: url } });
    await audit(tx, { action: "service.picture_changed", actorId: user.id, details: { name: service.name, picture: url ? how : "default" }, entityType: "service", entityId: service.id, ip });
  });
  await dropOldUpload(service.imageUrl);
  return { ...pictureFor({ ...service, imageUrl: url }), message: url ? `New picture for ${service.name} saved. It shows on the home page now.` : `${service.name} uses its default picture again.` };
}

async function findService(params) {
  const service = await prisma.service.findUnique({ where: { id: idParam(params.id) } });
  if (!service) throw new HttpError(404, "Service not found.");
  return service;
}

export const POST = route(async ({ user, params, body, form, ip }) => {
  const service = await findService(params);
  if (form) {
    const [file, ...more] = await filesFromForm(form);
    if (more.length) throw new ValidationError({ file: ["Choose one picture."] });
    const media = await saveImage({ buffer: file.buffer, name: file.name, userId: user.id });
    return setPicture({ service, url: mediaUrl(media.id), user, ip, how: "uploaded" });
  }
  const url = String(body.url || "").trim();
  if (!/^https:\/\/\S+$/.test(url) && !/^\/images\/[\w.\-%]+$/.test(url)) throw new ValidationError({ url: ["Paste a picture link starting with https://, or /images/name.jpg for a file in public/images."] });
  if (url.length > 500) throw new ValidationError({ url: ["The link is too long (500 characters at most)."] });
  return setPicture({ service, url, user, ip, how: "link" });
}, { access: ADMIN });

export const DELETE = route(async ({ user, params, ip }) => {
  const service = await findService(params);
  return setPicture({ service, url: null, user, ip, how: "default" });
}, { access: ADMIN });
