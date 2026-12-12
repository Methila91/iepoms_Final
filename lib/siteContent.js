// ================================================================================================
//  WEBSITE TEXTS AND PICTURES  –  edit this file to change the public website (home page + /work).
//  Save the file: with "npm run dev" running, the website updates by itself.
//
//  Pictures can be:
//    - a link:            "https://imageexpertindia.com/wp-content/uploads/2024/08/Photo-Retouching_After.webp"
//    - your own file:     copy it into the folder  public/images  and write  "/images/my-photo.jpg"
//  To remove a picture from the gallery, delete its { ... } block below. To add one, copy a block.
//  Prices and services are NOT here: change them in the admin panel (Services page).
// ================================================================================================

const SITE = "https://imageexpertindia.com/wp-content/uploads/";

export const siteContent = {
  heroBadge: "Image editing studio",
  heroTitle: "Edits that make your pictures shine",
  heroSubtitle: "Send your photos, follow every step online, and download the finished images from your own client portal.",
  // Main picture on the home page (before/after slider). Leave heroAfter empty ("") to show the 3D cards instead.
  heroBefore: SITE + "2024/08/Photo-Retouching_Before.webp",
  heroAfter: SITE + "2024/08/Photo-Retouching_After.webp",

  aboutTitle: "Why work with us",
  aboutText: "Every order gets an editor, a due time and a separate quality check before it is delivered. You can see where your order is at any moment.",
  portfolioIntro: "A selection of our before-and-after work.",

  contactEmail: process.env.NEXT_PUBLIC_CONTACT_EMAIL || "imageexpertindia@gmail.com",
  contactPhone: "",
  contactAddress: "",

  // true = show live numbers (orders/images delivered, counted from the database) on the home page
  showStats: true,
};

// Short text shown under each service category on the home page (the name must match the category of the
// services on the Admin "Services" page). A category without text here is shown without a description.
export const categories = {
  "E-commerce": "Clean, consistent product photos for online shops and marketplaces.",
  "Photographer Retouching": "Portrait, headshot, model and family photos retouched for photographers.",
  "Jewelry Retouching": "Rings, necklaces, earrings and watches with clean metal and sparkling stones.",
  "Real Estate Photo Editing": "Bright, inviting property photos for agents and listings: HDR, sky, twilight and virtual staging.",
  "Wedding Photo Editing": "Whole wedding sets colour-matched, key portraits retouched, and album pages designed.",
};

// Categories marked "NEW" on the home page.
export const newCategories = ["Real Estate Photo Editing", "Wedding Photo Editing"];

// "Our Work" gallery. before is optional (without it only the after picture is shown).
// featured: true = also shown on the home page.
export const gallery = [
  { title: "Photo retouching", category: "Photographer Retouching", before: SITE + "2024/08/Photo-Retouching_Before.webp", after: SITE + "2024/08/Photo-Retouching_After.webp", featured: true },
  { title: "E-commerce photo editing", category: "E-commerce", before: SITE + "2024/08/E-commerce-Photo-Editing_Before.webp", after: SITE + "2024/08/E-commerce-Photo-Editing_After.webp", featured: true },
  { title: "Retouching services", category: "Retouching", before: SITE + "2024/08/Other-Retouching-Services_Before.webp", after: SITE + "2024/04/Other-Retouching-Services_after.webp", featured: true },
  { title: "Headshot retouching", category: "Photographer Retouching", after: SITE + "2024/04/thumb_tab_Headshot_service.webp" },
  { title: "Portrait retouching", category: "Photographer Retouching", after: SITE + "2024/04/thumb_tab_Portrait_service.webp" },
  { title: "Model retouching", category: "Photographer Retouching", after: SITE + "2024/04/Model-1.webp" },
  { title: "High-end retouching", category: "Photographer Retouching", after: SITE + "2024/04/High-end.webp" },
  { title: "Background removal", category: "E-commerce", after: SITE + "2024/04/Removal.webp", featured: true },
  { title: "Drop shadow", category: "E-commerce", after: SITE + "2024/04/Drop-Shadow.webp", featured: true },
  { title: "Reflection shadow", category: "E-commerce", after: SITE + "2024/04/Reflection.webp" },
  { title: "Ghost mannequin", category: "E-commerce", after: SITE + "2024/04/Ghost-Mannequin.webp", featured: true },
  { title: "Color correction", category: "E-commerce", after: SITE + "2024/04/Color-Corection.webp" },
  { title: "Color change", category: "E-commerce", after: SITE + "2024/04/Change-Color.webp" },
  { title: "Jewelry editing", category: "Jewelry Retouching", after: SITE + "2024/04/Jewerly.webp" },
  { title: "Product retouching", category: "E-commerce", after: SITE + "2024/04/Product.webp" },
  { title: "Shoe editing", category: "E-commerce", after: SITE + "2024/04/Shoe.webp" },
];

// Picture on each service card of the home page (v11). The Admin can replace any of them on the
// Services page (upload or link); these are only the defaults. Keys must match the service name exactly.
// All pictures are from imageexpertindia.com; a service without its own picture uses its category's picture.
export const servicePictures = {
  "Background Removal": SITE + "2024/04/Removal.webp",
  "Clipping Path": SITE + "2024/04/Shoe.webp",
  "Image Masking": SITE + "2024/08/E-commerce-Photo-Editing_After.webp",
  "Ghost Mannequin": SITE + "2024/04/Ghost-Mannequin.webp",
  "Color Correction": SITE + "2024/04/Color-Corection.webp",
  "Image Resizing and Cropping": SITE + "2024/04/Change-Color.webp",
  "Product Retouching": SITE + "2024/04/Product.webp",
  "Shadow Creation": SITE + "2024/04/Drop-Shadow.webp",
  "Jewelry Retouching": SITE + "2024/04/Jewerly.webp",
  "Headshot Retouching": SITE + "2024/04/thumb_tab_Headshot_service.webp",
  "Portrait Retouching": SITE + "2024/04/thumb_tab_Portrait_service.webp",
  "Model Retouching": SITE + "2024/04/Model-1.webp",
  "High-End Retouching": SITE + "2024/04/High-end.webp",
};

// Used when a service has no picture of its own. Real Estate and Wedding have none on the company
// website yet: upload real examples on the Admin "Services" page (until then the card shows an icon).
export const categoryPictures = {
  "E-commerce": SITE + "2024/08/E-commerce-Photo-Editing_After.webp",
  "Photographer Retouching": SITE + "2024/08/Photo-Retouching_After.webp",
  "Jewelry Retouching": SITE + "2024/04/Jewerly.webp",
  Retouching: SITE + "2024/04/Other-Retouching-Services_after.webp",
};
