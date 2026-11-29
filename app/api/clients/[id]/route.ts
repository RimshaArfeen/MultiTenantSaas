// app/api/clients/[id]/route.ts
import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { AppError, apiError, objectId, requireTenant } from "@/app/lib/tenant";
import { clientUpdateSchema } from "@/app/lib/validation";

type Context = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Context) {
  try {
    const { companyId } = await requireTenant();
    const id = objectId.parse((await params).id);

    const client = await prisma.client.findFirst({ where: { id, companyId } });
    if (!client) throw new AppError(404, "Client not found");

    return NextResponse.json(client);
  } catch (error) {
    return apiError(error);
  }
}

export async function PATCH(req: Request, { params }: Context) {
  try {
    const { companyId } = await requireTenant();
    const id = objectId.parse((await params).id);
    const data = clientUpdateSchema.parse(await req.json());

    // If the client belongs to another company, Prisma throws P2025 (404)
    const client = await prisma.client.update({
      where: { id, companyId },
      data,
    });

    return NextResponse.json(client);
  } catch (error) {
    return apiError(error);
  }
}

export async function DELETE(_req: Request, { params }: Context) {
  try {
    const { companyId } = await requireTenant(["OWNER", "ADMIN"]);
    const id = objectId.parse((await params).id);

    await prisma.$transaction(async (tx) => {
      const used = await tx.invoice.count({ where: { companyId, clientId: id } });
      if (used > 0) throw new AppError(409, "This client has invoices");
      await tx.client.delete({ where: { id, companyId } });
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    return apiError(error);
  }
}
