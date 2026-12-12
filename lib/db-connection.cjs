// Turns DATABASE_URL into settings for the MariaDB/MySQL driver that Prisma uses (driver adapter).
// Shared by the website (lib/prisma.js) and the command-line scripts (scripts/*.js).
function connectionFromUrl(url) {
  if (!url) throw new Error("DATABASE_URL is missing in .env (run: npm run setup)");
  const u = new URL(url);
  return {
    // XAMPP's MySQL listens on IPv4; "localhost" can resolve to IPv6 (::1) on Windows, so use 127.0.0.1.
    host: u.hostname === "localhost" ? "127.0.0.1" : u.hostname,
    port: Number(u.port || 3306),
    user: decodeURIComponent(u.username),
    password: decodeURIComponent(u.password),
    database: decodeURIComponent(u.pathname.replace(/^\//, "")) || undefined,
    connectionLimit: Number(u.searchParams.get("connection_limit") || 10),
  };
}

/** A Prisma client for this project. url defaults to DATABASE_URL. */
function createPrisma(url = process.env.DATABASE_URL) {
  const { PrismaClient } = require("@prisma/client");
  const { PrismaMariaDb } = require("@prisma/adapter-mariadb");
  return new PrismaClient({ adapter: new PrismaMariaDb(connectionFromUrl(url)) });
}

module.exports = { connectionFromUrl, createPrisma };
