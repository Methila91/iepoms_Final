// Which picture a service card shows (server-side): the Admin's picture if set (services.image_url),
// otherwise the default for the service, then for its category (lib/siteContent.js). A downloaded local
// copy in public/images is preferred (npm run demo:pictures). null = no picture: the card shows an icon.
import { servicePictures, categoryPictures } from "@/lib/siteContent";
import { localOr } from "@/lib/localImage";

export function pictureFor(service) {
  if (service.imageUrl) return { picture: service.imageUrl, pictureSource: "custom" };
  const fallback = servicePictures[service.name] || categoryPictures[service.category] || null;
  return { picture: fallback ? localOr(fallback) : null, pictureSource: fallback ? "default" : "none" };
}
