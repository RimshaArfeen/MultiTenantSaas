// app/api/invoices/route.ts
import { NextResponse } from "next/server";
import { createInvoice } from "@/app/lib/invoices";
import { toJson } from "@/app/lib/json";
import { prisma } from "@/app/lib/prisma";
import { apiError, requireTenant } from "@/app/lib/tenant";

export async function GET() {
  try {
    const { companyId } = await requireTenant();
    const invoices = await prisma.invoice.findMany({
      where: { companyId },
      include: { client: { select: { name: true, email: true } } },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    return NextResponse.json(toJson(invoices));
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(req: Request) {
  try {
    const { companyId } = await requireTenant();
    const invoice = await createInvoice(companyId, await req.json());
    return NextResponse.json(toJson(invoice), { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
