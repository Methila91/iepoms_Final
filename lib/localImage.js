// If a website picture was downloaded into public/images (npm run demo:pictures), use that copy;
// otherwise use the link as written in lib/siteContent.js.
import fs from "fs";
import path from "path";

export function localOr(url) {
  if (!url || !/^https?:\/\//.test(url)) return url || null;
  const name = decodeURIComponent(url.split("?")[0].split("/").pop() || "");
  if (name && fs.existsSync(path.join(/* turbopackIgnore: true */ process.cwd(), "public", "images", name))) return `/images/${encodeURIComponent(name)}`;
  return url;
}
