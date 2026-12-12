// Settings read from the .env file (see .env.example). Server-side only.
const num = (value, fallback) => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

export const config = {
  sessionSecret: process.env.SESSION_SECRET || "",
  cookieSecure: process.env.COOKIE_SECURE === "true",
  sessionIdleMinutes: num(process.env.SESSION_IDLE_MINUTES, 30),
  clientRevisionDays: num(process.env.CLIENT_REVISION_DAYS, 14),
  dueSoonHours: num(process.env.DUE_SOON_HOURS, 4),
  loginMaxAttempts: 5,
  loginLockoutSeconds: 60,
  registrationsPerHour: 5,
  revisionFlagThreshold: 3,
  dashboardDays: 30,
  maxItems: 20,
  maxQuantity: 10000,
  maxPortalLinks: 5,
  minReasonLength: 10,
  // Uploaded order photos
  uploadDir: process.env.UPLOAD_DIR || "storage/uploads",
  maxUploadMb: num(process.env.MAX_UPLOAD_MB, 15),
  maxFilesPerUpload: 20,
  maxPhotosPerOrder: 60,
  timezone: process.env.NEXT_PUBLIC_TIMEZONE || "Asia/Dhaka",
};
