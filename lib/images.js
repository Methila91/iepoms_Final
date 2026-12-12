// Turns common "share" links into links a browser can show as a picture (used by server and browser).
// Works for: Google Drive file links, Dropbox links, and any direct https link to a .jpg/.png/.webp.
// Google Drive: the file must be shared as "Anyone with the link".
export function directImageUrl(url) {
  const u = String(url || "").trim();
  if (!u) return "";
  let m = u.match(/drive\.google\.com\/file\/d\/([\w-]+)/) || u.match(/drive\.google\.com\/(?:open|uc)\?(?:.*&)?id=([\w-]+)/);
  if (m) return `https://drive.google.com/thumbnail?id=${m[1]}&sz=w1600`;
  m = u.match(/^https:\/\/(?:www\.)?dropbox\.com\/(.+)$/);
  if (m) return `https://dl.dropboxusercontent.com/${m[1].replace(/([?&])dl=0&?/, "$1").replace(/[?&]$/, "")}`;
  return u;
}

/** Is this file link a picture that can be shown as a thumbnail? */
export const isPicture = (url) => /^\/api\/media\/\d+$/.test(String(url)) || /\.(jpe?g|png|webp|gif)(\?|$)/i.test(String(url));
