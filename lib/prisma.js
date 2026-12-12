// One shared Prisma client (the object that talks to MySQL).
// Prisma runs here with the MariaDB/MySQL driver adapter: no separate Prisma engine file is needed,
// which makes installing on Windows simpler (see generator "engineType" in prisma/schema.prisma).
// In development Next.js reloads files often; keeping the client on globalThis avoids
// opening a new connection pool on every reload.
import { PrismaClient } from "@prisma/client";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { connectionFromUrl } from "./db-connection.cjs";

const globalForPrisma = globalThis;

export const prisma = globalForPrisma.prisma || new PrismaClient({ adapter: new PrismaMariaDb(connectionFromUrl(process.env.DATABASE_URL)) });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
