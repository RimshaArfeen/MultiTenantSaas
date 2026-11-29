// prisma/seed.ts  (development data only)
import { PrismaClient } from "@prisma/client";
import { hash } from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Do not seed production");
  }
  const password = process.env.SEED_PASSWORD;
  if (!password) throw new Error("Set SEED_PASSWORD in .env");

  // upsert = create if missing, so you can run the seed many times
  const company = await prisma.company.upsert({
    where: { nameKey: "acme corporation" },
    update: {},
    create: {
      name: "Acme Corporation",
      nameKey: "acme corporation",
      currency: "USD",
      settings: { create: { invoicePrefix: "ACME-" } },
    },
  });

  await prisma.user.upsert({
    where: { email: "owner@acme.com" },
    update: {},
    create: {
      email: "owner@acme.com",
      name: "John Doe",
      password: await hash(password, 12),
      role: "OWNER",
      companyId: company.id,
    },
  });

  const clients = [
    { name: "TechStart Inc.", email: "contact@techstart.io" },
    { name: "DesignHub LLC", email: "info@designhub.com" },
  ];

  for (const client of clients) {
    await prisma.client.upsert({
      where: { companyId_email: { companyId: company.id, email: client.email } },
      update: {},
      create: { ...client, companyId: company.id },
    });
  }

  console.log("Seed finished. Login email: owner@acme.com");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
