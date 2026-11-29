// app/api/company/setup/route.ts
import { Currency } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthSession } from "@/app/lib/auth";
import { toNameKey } from "@/app/lib/company";
import { prisma } from "@/app/lib/prisma";
import { AppError, apiError } from "@/app/lib/tenant";

const setupSchema = z.object({
  name: z.string().trim().min(2, "Company name is too short").max(80),
  currency: z.enum(Currency),
  country: z.string().trim().max(60).optional(),
});

export async function POST(req: Request) {
  try {
    // requireTenant() is not used here: this user has no company yet
    const session = await getAuthSession();
    const userId = session?.user?.id;
    if (!userId) throw new AppError(401, "Please sign in");

    const data = setupSchema.parse(await req.json());

    await prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({
        where: { id: userId },
        select: { companyId: true },
      });
      if (!user) throw new AppError(404, "User not found");
      if (user.companyId) return; // already set up

      const company = await tx.company.create({
        data: { ...data, nameKey: toNameKey(data.name), settings: { create: {} } },
      });

      await tx.user.update({
        where: { id: userId },
        data: { companyId: company.id, role: "OWNER" },
        select: { id: true },
      });
    });

    // Send back no user data (so no password hash can leak)
    return NextResponse.json({ success: true });
  } catch (error) {
    return apiError(error);
  }
}
