// app/lib/prisma.ts  (the only Prisma Client in the app)
import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? new PrismaClient();

// Reuse one client during hot reload in development
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
