// app/actions/auth.ts
"use server";

import { Prisma } from "@prisma/client";
import { hash } from "bcryptjs";
import { z } from "zod";
import { toNameKey } from "@/app/lib/company";
import { prisma } from "@/app/lib/prisma";

const signUpSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("Invalid email address")),
  password: z
    .string()
    .min(8, "Use at least 8 characters")
    .max(72, "Password is too long"),
  organizationName: z.string().trim().min(2, "Name is too short").max(80),
});

export async function signUpAction(formData: FormData) {
  const parsed = signUpSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const { email, password, organizationName } = parsed.data;

  try {
    // One nested write: user, company and settings are saved together or not at all
    await prisma.user.create({
      data: {
        email,
        name: email.split("@")[0],
        password: await hash(password, 12),
        role: "OWNER",
        company: {
          create: {
            name: organizationName,
            nameKey: toNameKey(organizationName),
            settings: { create: {} },
          },
        },
      },
      select: { id: true },
    });
    return { success: true };
  } catch (error) {
    // The unique indexes decide, so two requests cannot both pass
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return { error: "That email or organization name is already taken." };
    }
    console.error("Signup error:", error);
    return { error: "Something went wrong. Please try again." };
  }
}
