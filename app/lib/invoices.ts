// app/lib/invoices.ts
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "./prisma";
import { AppError, objectId } from "./tenant";

export const invoiceSchema = z.object({
  clientId: objectId,
  // "2026-12-31" or a full ISO date-time
  dueDate: z
    .union([z.iso.date(), z.iso.datetime()])
    .transform((value) => new Date(value)),
  taxRateBps: z.number().int().min(0).max(10000), // 1750 = 17.50%
  items: z
    .array(
      z.object({
        description: z.string().trim().min(1).max(300),
        quantity: z.number().int().min(1).max(10000), // whole units only
        unitPriceMinor: z.number().int().min(0).max(100_000_000_000),
      })
    )
    .min(1)
    .max(100),
});

const MAX_TRIES = 5;

export async function createInvoice(companyId: string, input: unknown) {
  const data = invoiceSchema.parse(input);

  // The server does all the maths. Never trust totals from the browser.
  const items = data.items.map((item) => ({
    description: item.description,
    quantity: item.quantity,
    unitPriceMinor: BigInt(item.unitPriceMinor),
    amountMinor: BigInt(item.unitPriceMinor) * BigInt(item.quantity),
  }));
  const subtotal = items.reduce((sum, item) => sum + item.amountMinor, BigInt(0));
  // Rounds half up
  const tax = (subtotal * BigInt(data.taxRateBps) + BigInt(5000)) / BigInt(10000);
  const total = subtotal + tax;

  const save = () =>
    prisma.$transaction(async (tx) => {
      // The client must belong to THIS company
      const client = await tx.client.findFirst({
        where: { id: data.clientId, companyId },
        select: { id: true },
      });
      if (!client) throw new AppError(404, "Client not found");

      const company = await tx.company.findUniqueOrThrow({
        where: { id: companyId },
        select: { currency: true },
      });

      // Safe counter: the database adds 1 for us
      const settings = await tx.companySettings.update({
        where: { companyId },
        data: { invoiceNumber: { increment: 1 } },
      });

      return tx.invoice.create({
        data: {
          companyId,
          clientId: client.id,
          invoiceNumber: `${settings.invoicePrefix}${settings.invoiceNumber - 1}`,
          currency: company.currency,
          dueDate: data.dueDate,
          items,
          subtotalMinor: subtotal,
          taxRateBps: data.taxRateBps,
          taxAmountMinor: tax,
          totalMinor: total,
          balanceDueMinor: total,
        },
      });
    });

  // Two saves at the same moment can clash (P2034). Try again.
  for (let attempt = 1; ; attempt++) {
    try {
      return await save();
    } catch (error) {
      const clash =
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2034";
      if (!clash || attempt >= MAX_TRIES) throw error;
      await new Promise((resolve) => setTimeout(resolve, attempt * 50));
    }
  }
}
