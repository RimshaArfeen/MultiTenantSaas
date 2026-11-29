// app/api/clients/route.ts
import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { apiError, requireTenant } from "@/app/lib/tenant";
import { clientSchema } from "@/app/lib/validation";

export async function GET() {
  try {
    const { companyId } = await requireTenant();
    const clients = await prisma.client.findMany({
      where: { companyId },
      orderBy: { createdAt: "desc" },
      take: 50, // add cursor pagination later
    });
    return NextResponse.json(clients);
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(req: Request) {
  try {
    const { companyId } = await requireTenant();
    // zod removes unknown fields, so the browser cannot send its own companyId
    const data = clientSchema.parse(await req.json());
    const client = await prisma.client.create({ data: { ...data, companyId } });
    return NextResponse.json(client, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
