// app/lib/tenant.ts  (the tenant guard: use it before touching company data)
import { Prisma, UserRole } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthSession } from "./auth";
import { prisma } from "./prisma";

export class AppError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
  }
}

export const objectId = z.string().regex(/^[a-f0-9]{24}$/i, "Invalid id");

export async function requireTenant(roles?: UserRole[]) {
  const session = await getAuthSession();
  const userId = session?.user?.id;
  if (!userId) throw new AppError(401, "Please sign in");

  // Read from the database, because the role inside the login token can be old
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { companyId: true, role: true },
  });
  if (!user?.companyId) throw new AppError(403, "No company");
  if (roles && !roles.includes(user.role)) throw new AppError(403, "Not allowed");

  return { userId, companyId: user.companyId, role: user.role };
}

export function apiError(error: unknown) {
  const send = (message: string, status: number) =>
    NextResponse.json({ error: message }, { status });

  if (error instanceof AppError) return send(error.message, error.status);
  if (error instanceof z.ZodError) return send(error.issues[0].message, 400);
  if (error instanceof SyntaxError) return send("Invalid JSON", 400);

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") return send("Already exists", 409);
    if (error.code === "P2025") return send("Not found", 404);
    if (error.code === "P2034") return send("Busy, please retry", 409);
  }

  console.error(error);
  return send("Something went wrong", 500);
}
