# MultiTenantSaas: Step-by-Step Fixes With Full Files

Every file below is **complete**. Create it or replace your old file with it. Do all steps before you run the app, because the files depend on each other.

**Tested:** no syntax errors or broken local imports; every imported package is listed in `package.json`; redirect rules pass; invoice totals, retries and client company filtering pass with a stand-in database.
**Not tested:** packages could not be installed here, so I did not run Prisma validation, a full type check, the build, the screens or a real database. Run the commands in the last step.

## Before you start

Work on a new branch: `git checkout -b fixes`

## Delete these old files

```bash
git rm "app/api/company/check-name/route.ts" "app/api/debug/user/route.ts" "app/lib/contexts/TenantContext.tsx" "app/lib/prisma/prisma-client.ts" "app/lib/session.ts" "app/lib/utils.ts" "app/sign-up/page.tsx" "middleware.ts"
```

## Step 1. Update packages and project settings

- Old Next.js and next-auth versions need security updates.
- You had two Prisma adapters. next-auth v4 needs `@next-auth/prisma-adapter`.
- `postinstall` creates the Prisma Client automatically.
- Stay on Prisma 6, because Prisma 7 does not support MongoDB.
- `.env.example` shows which settings you need, without real secrets.

### `package.json` (replace)

```json
{
  "name": "multi-tenant-saas",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "eslint",
    "postinstall": "prisma generate",
    "typecheck": "tsc --noEmit",
    "db:push": "prisma db push"
  },
  "dependencies": {
    "@heroicons/react": "^2.2.0",
    "@hookform/resolvers": "^5.4.0",
    "@next-auth/prisma-adapter": "^1.0.7",
    "@prisma/client": "^6.7.0",
    "@radix-ui/react-dialog": "^1.1.17",
    "@radix-ui/react-dropdown-menu": "^2.1.18",
    "@react-pdf/renderer": "^4.5.1",
    "@tanstack/react-query": "^5.101.2",
    "bcryptjs": "^3.0.3",
    "lucide-react": "^1.21.0",
    "next": "^16.4.5",
    "next-auth": "^4.24.15",
    "react": "19.2.4",
    "react-dom": "19.2.4",
    "react-hook-form": "^7.80.0",
    "recharts": "^3.8.1",
    "zod": "^4.4.3"
  },
  "devDependencies": {
    "@tailwindcss/postcss": "^4",
    "@types/node": "^20.19.43",
    "@types/react": "^19",
    "@types/react-dom": "^19",
    "eslint": "^9",
    "eslint-config-next": "^16.4.5",
    "prisma": "^6.7.0",
    "tailwindcss": "^4",
    "tsx": "^4.19.0",
    "typescript": "^5"
  },
  "prisma": {
    "seed": "tsx prisma/seed.ts"
  }
}
```

### `.env.example` (new file)

```bash
# Copy this file to .env and put your real values there. Never commit .env.
# MongoDB must be a replica set (MongoDB Atlas already is one).
DATABASE_URL="mongodb+srv://USER:PASSWORD@CLUSTER.mongodb.net/multitenant"

NEXTAUTH_URL="http://localhost:3000"
# Make one with: openssl rand -base64 32
NEXTAUTH_SECRET=""

GOOGLE_CLIENT_ID=""
GOOGLE_CLIENT_SECRET=""

# Only for the development seed script
SEED_PASSWORD=""
```

### `.gitignore` (replace)

```bash
# See https://help.github.com/articles/ignoring-files/ for more about ignoring files.

# dependencies
/node_modules
/.pnp
.pnp.*
.yarn/*
!.yarn/patches
!.yarn/plugins
!.yarn/releases
!.yarn/versions

# testing
/coverage

# next.js
/.next/
/out/

# production
/build

# misc
.DS_Store
*.pem

# debug
npm-debug.log*
yarn-debug.log*
yarn-error.log*
.pnpm-debug.log*

# env files (can opt-in for committing if needed)
.env*
!.env.example

# vercel
.vercel

# typescript
*.tsbuildinfo
next-env.d.ts
```

## Step 2. Fix the database design

- Invoice numbers are now unique per company, not across all companies.
- Money is saved as whole numbers (`BigInt`), so there are no decimal rounding errors.
- Invoice lines now have a fixed shape.
- `Acme` and `acme` now count as the same company name.
- Deleting a company no longer deletes its users.
- Indexes now match your searches.
- The seed no longer uses a public password, and you can run it again.

### `prisma/schema.prisma` (replace)

```prisma
// prisma/schema.prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "mongodb"
  url      = env("DATABASE_URL")
}

enum UserRole {
  OWNER
  ADMIN
  MEMBER
}

enum InvoiceStatus {
  DRAFT
  PENDING
  SENT
  PAID
  OVERDUE
  CANCELLED
}

enum Currency {
  USD
  EUR
  GBP
  CAD
  AUD
  PKR
}

// A shape for each invoice line. It is saved inside the invoice document.
type InvoiceItem {
  description    String
  quantity       Int
  unitPriceMinor BigInt // money in the smallest unit: $10.50 = 1050
  amountMinor    BigInt
}

model User {
  id            String    @id @default(auto()) @map("_id") @db.ObjectId
  email         String    @unique
  name          String?
  password      String? // hashed password (empty for Google users)
  image         String?
  emailVerified DateTime?
  role          UserRole  @default(MEMBER)
  companyId     String?   @db.ObjectId
  company       Company?  @relation(fields: [companyId], references: [id], onDelete: SetNull)
  accounts      Account[]
  sessions      Session[]
  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt

  @@index([companyId])
}

model Company {
  id                String           @id @default(auto()) @map("_id") @db.ObjectId
  name              String
  nameKey           String           @unique // lowercase name, stops "Acme" and "acme"
  logo              String? // URL only, never base64
  currency          Currency         @default(USD)
  country           String?
  defaultTaxRateBps Int? // 1750 = 17.50%
  address           String?
  phone             String?
  website           String?
  users             User[]
  clients           Client[]
  invoices          Invoice[]
  settings          CompanySettings?
  createdAt         DateTime         @default(now())
  updatedAt         DateTime         @updatedAt
}

model CompanySettings {
  id            String    @id @default(auto()) @map("_id") @db.ObjectId
  companyId     String    @unique @db.ObjectId
  company       Company   @relation(fields: [companyId], references: [id], onDelete: Cascade)
  invoicePrefix String    @default("INV-")
  invoiceNumber Int       @default(1000)
  paymentTerms  Int       @default(30) // Days
  timezone      String    @default("UTC")
  dateFormat    String    @default("MM/DD/YYYY")
}

model Client {
  id        String    @id @default(auto()) @map("_id") @db.ObjectId
  companyId String    @db.ObjectId
  company   Company   @relation(fields: [companyId], references: [id], onDelete: Cascade)
  name      String
  email     String
  phone     String?
  address   String?
  taxId     String?
  website   String?
  notes     String?
  invoices  Invoice[]
  createdAt DateTime  @default(now())
  updatedAt DateTime  @updatedAt

  @@unique([companyId, email])
  @@index([companyId, createdAt])
}

model Invoice {
  id               String        @id @default(auto()) @map("_id") @db.ObjectId
  companyId        String        @db.ObjectId
  company          Company       @relation(fields: [companyId], references: [id], onDelete: Cascade)
  clientId         String        @db.ObjectId
  client           Client        @relation(fields: [clientId], references: [id], onDelete: Restrict)
  invoiceNumber    String
  currency         Currency
  issueDate        DateTime      @default(now())
  dueDate          DateTime
  status           InvoiceStatus @default(DRAFT)
  items            InvoiceItem[]
  subtotalMinor    BigInt
  taxRateBps       Int           @default(0)
  taxAmountMinor   BigInt
  totalMinor       BigInt
  amountPaidMinor  BigInt        @default(0)
  balanceDueMinor  BigInt
  notes            String?
  terms            String?
  paymentDate      DateTime?
  paymentMethod    String?
  paymentReference String?
  createdAt        DateTime      @default(now())
  updatedAt        DateTime      @updatedAt

  @@unique([companyId, invoiceNumber])
  @@index([companyId, createdAt])
  @@index([companyId, status, dueDate])
  @@index([clientId])
}

// NextAuth.js models (if using NextAuth)
model Account {
  id                String  @id @default(auto()) @map("_id") @db.ObjectId
  userId            String  @db.ObjectId
  type              String
  provider          String
  providerAccountId String
  refresh_token     String? @db.String
  access_token      String? @db.String
  expires_at        Int?
  token_type        String?
  scope             String?
  id_token          String? @db.String
  session_state     String?

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([provider, providerAccountId])
  @@index([userId])
}

model Session {
  id           String   @id @default(auto()) @map("_id") @db.ObjectId
  sessionToken String   @unique
  userId       String   @db.ObjectId
  expires      DateTime
  user         User     @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
}

model VerificationToken {
  id           String   @id @default(auto()) @map("_id") @db.ObjectId
  identifier   String
  token        String   @unique
  expires      DateTime

  @@unique([identifier, token])
}
```

### `prisma/seed.ts` (replace)

```ts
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
```

### `app/lib/prisma.ts` (replace)

```ts
// app/lib/prisma.ts  (the only Prisma Client in the app)
import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? new PrismaClient();

// Reuse one client during hot reload in development
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
```

## Step 3. Fix login and the session

- Your layout always passed an empty session, so a page reload looked like a logout.
- Emails are now compared in lowercase.
- Login types now have their own file.

### `app/layout.tsx` (replace)

```tsx
// app/layout.tsx
import type { Metadata } from "next";
import { Work_Sans } from "next/font/google";
import { SessionProviderWrapper } from "./components/providers/SessionProviderWrapper";
import { getAuthSession } from "./lib/auth";
import "./globals.css";

const workSans = Work_Sans({
  subsets: ["latin"],
  variable: "--font-work-sans",
});

export const metadata: Metadata = {
  title: "Multi-Tenant SaaS",
  description: "Multi-tenant SaaS application",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Read the real session on the server
  const session = await getAuthSession();

  return (
    <html lang="en" className={workSans.variable}>
      <body suppressHydrationWarning>
        <SessionProviderWrapper session={session}>
          {children}
        </SessionProviderWrapper>
      </body>
    </html>
  );
}
```

### `app/lib/auth.ts` (replace)

```ts
// app/lib/auth.ts
import { NextAuthOptions, getServerSession } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import { PrismaAdapter } from "@next-auth/prisma-adapter";
import { prisma } from "./prisma";
import bcrypt from "bcryptjs";

export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(prisma),
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
    CredentialsProvider({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error("Invalid credentials");
        }

        // Emails are saved in lowercase, so search in lowercase too
        const user = await prisma.user.findUnique({
          where: { email: credentials.email.trim().toLowerCase() },
        });

        if (!user || !user.password) {
          throw new Error("Invalid credentials");
        }

        const isPasswordValid = await bcrypt.compare(
          credentials.password,
          user.password
        );

        if (!isPasswordValid) {
          throw new Error("Invalid credentials");
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name || user.email,
          role: user.role || "MEMBER",
          companyId: user.companyId ?? null,
          hasCompany: !!user.companyId,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, trigger }) {
      // First sign-in: copy fields from the user object
      if (user) {
        token.id = user.id;
        token.role = user.role || "MEMBER";
        token.companyId = user.companyId ?? null;
        token.hasCompany = !!user.companyId;
      }

      // Refresh from DB on session update(), or if the user has no company yet
      // (e.g. new Google user who has just completed company setup)
      if (token.id && (trigger === "update" || !token.companyId)) {
        const dbUser = await prisma.user.findUnique({
          where: { id: token.id },
          select: { companyId: true, role: true },
        });

        token.companyId = dbUser?.companyId ?? null;
        token.hasCompany = !!dbUser?.companyId;
        if (dbUser) token.role = dbUser.role;
      }

      return token;
    },

    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = token.role as string;
        session.user.companyId = (token.companyId as string | null) ?? null;
        session.user.hasCompany = !!token.hasCompany;
      }
      return session;
    },
  },
  pages: {
    signIn: "/auth",
    error: "/auth",
    signOut: "/auth",
  },
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60,
  },
  secret: process.env.NEXTAUTH_SECRET,
  debug: process.env.NODE_ENV === "development", // prints adapter errors in the terminal
};

export async function getAuthSession() {
  return await getServerSession(authOptions);
}
```

### `app/types/next-auth.d.ts` (replace)

```ts
// app/types/next-auth.d.ts
import "next-auth";
import "next-auth/jwt";

declare module "next-auth" {
  interface User {
    role?: string;
    companyId?: string | null;
    hasCompany?: boolean;
  }

  interface Session {
    user: {
      id: string;
      email: string;
      name: string;
      role: string;
      companyId: string | null;
      hasCompany: boolean;
    };
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id?: string;
    role?: string;
    companyId?: string | null;
    hasCompany?: boolean;
  }
}
```

## Step 4. Fix the redirects

- New users without a company were stuck in a redirect loop.
- Visitors could not see your home page.
- `proxy.ts` replaces `middleware.ts`.

### `proxy.ts` (new file)

```ts
// proxy.ts  (replaces middleware.ts in Next.js 16)
// This is only the first gate. API routes must still check the user.
import { withAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";

export default withAuth(
  function proxy(req) {
    const token = req.nextauth.token;
    const path = req.nextUrl.pathname;
    const go = (to: string) => NextResponse.redirect(new URL(to, req.url));

    // 1. Not logged in: only home and login are open
    if (!token) {
      if (path === "/" || path === "/auth") return NextResponse.next();
      return go("/auth?mode=signin");
    }

    // 2. Logged in, no company: only setup is open
    if (!token.companyId) {
      if (path === "/auth/setup") return NextResponse.next();
      return go("/auth/setup");
    }

    // 3. Logged in with a company: skip home and login
    if (path === "/" || path.startsWith("/auth")) return go("/dashboard");

    return NextResponse.next();
  },
  { callbacks: { authorized: () => true } }
);

export const config = {
  matcher: ["/", "/auth/:path*", "/dashboard/:path*"],
};
```

## Step 5. Add the tenant guard

- This is the most important multi-tenant step. The server finds the user's company, so the browser can never choose it.
- The other files here are small shared helpers.

### `app/lib/tenant.ts` (new file)

```ts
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
```

### `app/lib/company.ts` (new file)

```ts
// app/lib/company.ts
export const toNameKey = (name: string) =>
  name.trim().toLowerCase().replace(/\s+/g, " ");
```

### `app/lib/validation.ts` (new file)

```ts
// app/lib/validation.ts
import { z } from "zod";

export const clientSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  email: z.string().trim().toLowerCase().pipe(z.email("Invalid email address")),
  phone: z.string().trim().max(30).optional(),
  address: z.string().trim().max(300).optional(),
  notes: z.string().trim().max(2000).optional(),
});

// For PATCH: every field is optional
export const clientUpdateSchema = clientSchema.partial();
```

### `app/lib/json.ts` (new file)

```ts
// app/lib/json.ts
// JSON cannot hold BigInt, so we send money values as strings
export const toJson = (value: unknown) =>
  JSON.parse(
    JSON.stringify(value, (_key, v) => (typeof v === "bigint" ? v.toString() : v))
  );
```

## Step 6. Fix signup and company setup

- The old setup API could send the password hash to the browser.
- Signup now saves everything in one safe write.
- All input is checked on the server.
- Logo upload is removed until you add file storage.

### `app/actions/auth.ts` (replace)

```ts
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
```

### `app/api/company/setup/route.ts` (replace)

```ts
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
```

## Step 7. Fix the login and setup screens

- The login screen no longer calls the unsafe `signInAction`.
- After login or setup, the session refreshes correctly.
- The unused Forgot button and the missing Terms claim are removed. Add them back when they really work.

### `app/auth/page.tsx` (replace)

```tsx
// app/auth/page.tsx
"use client";

import React, { useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { signIn as clientSignIn } from "next-auth/react";
import { signUpAction } from "@/app/actions/auth";

function AuthFormContent() {
     const searchParams = useSearchParams();
     // Start in the mode named in the URL: /auth?mode=signup
     const [mode, setMode] = useState<"signin" | "signup">(
          searchParams.get("mode") === "signup" ? "signup" : "signin"
     );
     const [isLoading, setIsLoading] = useState(false);
     const [error, setError] = useState<string | null>(null);

     // Errors that come back from Google sign-in
     const code = searchParams.get("error");
     const oauthError =
          code === "OAuthAccountNotLinked"
               ? "This email uses a different sign-in method. Please use that one."
               : code
                    ? "Sign-in failed. Please try again."
                    : null;
     const visibleError = error ?? oauthError;

     const switchMode = (next: "signin" | "signup") => {
          setError(null);
          setMode(next);
     };

     const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
          e.preventDefault();
          setIsLoading(true);
          setError(null);

          const formData = new FormData(e.currentTarget);

          try {
               if (mode === "signup") {
                    const result = await signUpAction(formData);
                    if (result?.error) {
                         setError(result.error);
                         setIsLoading(false);
                         return;
                    }
               }

               const res = await clientSignIn("credentials", {
                    email: formData.get("email") as string,
                    password: formData.get("password") as string,
                    redirect: false,
               });

               if (!res || res.error) {
                    setError("Invalid email or password");
                    setIsLoading(false);
                    return;
               }

               // Full page load. proxy.ts sends the user to dashboard or setup.
               window.location.assign("/dashboard");
          } catch (err) {
               console.error("Submit error:", err);
               setError("Something went wrong. Please try again.");
               setIsLoading(false);
          }
     };

     const handleGoogleAuth = async () => {
          setIsLoading(true);
          setError(null);

          try {
               await clientSignIn("google", { callbackUrl: "/dashboard" });
          } catch (err) {
               console.error("Google sign-in error:", err);
               setError("Google sign-in failed");
               setIsLoading(false);
          }
     };

     return (
          <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[var(--color-background)] text-[var(--color-foreground)] font-sans antialiased">
               {/* LEFT COLUMN: FORM */}
               <main className="col-span-1 lg:col-span-5 flex flex-col justify-between p-6 sm:p-12 md:p-20">
                    <div className="flex items-center gap-2">
                         <div className="h-5 w-5 rounded-md bg-neutral-900 dark:bg-white" />
                         <span className="text-sm font-bold tracking-tight">MultiTenant SaaS</span>
                    </div>

                    <div className="w-full max-w-sm mx-auto my-auto py-12">
                         <header className="space-y-2 mb-8">
                              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                                   {mode === "signin" ? "Welcome back" : "Create an account"}
                              </h1>
                              <p className="text-sm text-neutral-500 dark:text-neutral-400">
                                   {mode === "signin"
                                        ? "Enter your credentials to access your dashboard."
                                        : "Create your company workspace."}
                              </p>
                         </header>

                         {visibleError && (
                              <div className="mb-4 p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800">
                                   <p className="text-sm text-red-600 dark:text-red-400">{visibleError}</p>
                              </div>
                         )}

                         {/* Google Sign-in */}
                         {mode === "signin" && (
                              <>
                                   <div className="space-y-4 mb-5">
                                        <button
                                             type="button"
                                             onClick={handleGoogleAuth}
                                             disabled={isLoading}
                                             className="w-full flex items-center justify-center gap-2 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-[var(--color-background)] px-4 py-2.5 text-sm font-medium hover:bg-neutral-50 dark:hover:bg-neutral-900 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                                        >
                                             <svg className="h-4 w-4" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                                                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                                                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                                                  <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" fill="#FBBC05" />
                                                  <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                                             </svg>
                                             <span>{isLoading ? "Loading..." : "Sign in with Google"}</span>
                                        </button>

                                        <div className="relative flex items-center justify-center my-4">
                                             <div className="absolute inset-0 flex items-center">
                                                  <div className="w-full border-t border-neutral-200 dark:border-neutral-800" />
                                             </div>
                                             <span className="relative bg-[var(--color-background)] px-3 text-xs text-neutral-400 uppercase tracking-wider">
                                                  or continue with
                                             </span>
                                        </div>
                                   </div>
                              </>
                         )}

                         <form onSubmit={handleSubmit} className="space-y-4">
                              {mode === "signup" && (
                                   <div className="space-y-1.5">
                                        <label htmlFor="org-name" className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                                             Organization Name
                                        </label>
                                        <input
                                             id="org-name"
                                             name="organizationName"
                                             type="text"
                                             placeholder="Acme Corp"
                                             required
                                             disabled={isLoading}
                                             className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/50 px-3.5 py-2.5 text-sm outline-hidden focus:border-neutral-900 dark:focus:border-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                        />
                                   </div>
                              )}

                              <div className="space-y-1.5">
                                   <label htmlFor="email" className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                                        Email Address
                                   </label>
                                   <input
                                        id="email"
                                        name="email"
                                        type="email"
                                        placeholder="name@company.com"
                                        required
                                        disabled={isLoading}
                                        className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/50 px-3.5 py-2.5 text-sm outline-hidden focus:border-neutral-900 dark:focus:border-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                   />
                              </div>

                              <div className="space-y-1.5">
                                   <label htmlFor="password" className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                                        Password
                                   </label>
                                   <input
                                        id="password"
                                        name="password"
                                        type="password"
                                        placeholder="••••••••"
                                        required
                                        minLength={mode === "signup" ? 8 : undefined}
                                        autoComplete={mode === "signup" ? "new-password" : "current-password"}
                                        disabled={isLoading}
                                        className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/50 px-3.5 py-2.5 text-sm outline-hidden focus:border-neutral-900 dark:focus:border-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                   />
                              </div>

                              <button
                                   type="submit"
                                   disabled={isLoading}
                                   className="w-full rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-black py-3 text-sm font-semibold shadow-xs hover:opacity-90 active:scale-[0.99] transition-all mt-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                              >
                                   {isLoading ? "Processing..." : mode === "signin" ? "Sign In" : "Create Account"}
                              </button>
                         </form>

                         <footer className="mt-6 text-center text-sm text-neutral-500">
                              {mode === "signin" ? (
                                   <>
                                        New to the platform?{" "}
                                        <button
                                             onClick={() => switchMode("signup")}
                                             disabled={isLoading}
                                             className="font-semibold text-neutral-900 dark:text-white underline underline-offset-4 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                                        >
                                             Create a tenant
                                        </button>
                                   </>
                              ) : (
                                   <>
                                        Already have a workspace?{" "}
                                        <button
                                             onClick={() => switchMode("signin")}
                                             disabled={isLoading}
                                             className="font-semibold text-neutral-900 dark:text-white underline underline-offset-4 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                                        >
                                             Sign in
                                        </button>
                                   </>
                              )}
                         </footer>
                    </div>

               </main>

               {/* RIGHT COLUMN: BRAND SHOWCASE */}
               <section className="hidden lg:col-span-7 bg-neutral-50 dark:bg-neutral-950 border-l border-neutral-200 dark:border-neutral-800 lg:flex flex-col justify-center items-center p-12 relative overflow-hidden">
                    <div className="absolute top-1/4 left-1/4 w-72 h-72 rounded-full bg-neutral-200/40 dark:bg-neutral-900/40 blur-3xl -z-10" />
                    <div className="w-full max-w-md rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-[var(--color-background)] p-6 shadow-xl space-y-6">
                         <div className="flex items-center justify-between border-b border-neutral-100 dark:border-neutral-900 pb-4">
                              <div className="space-y-1">
                                   <span className="text-[10px] font-mono tracking-widest uppercase text-neutral-400">How it works</span>
                                   <h2 className="text-sm font-bold">One workspace per company</h2>
                              </div>
                              <div className="flex gap-1">
                                   <span className="h-1.5 w-1.5 rounded-full bg-neutral-300 dark:bg-neutral-700" />
                                   <span className="h-1.5 w-1.5 rounded-full bg-neutral-300 dark:bg-neutral-700" />
                                   <span className="h-1.5 w-1.5 rounded-full bg-neutral-900 dark:bg-white animate-pulse" />
                              </div>
                         </div>

                         <div className="space-y-3">
                              <div className="rounded-xl border border-neutral-200/60 dark:border-neutral-800/60 bg-neutral-50/50 dark:bg-neutral-900/30 p-3 flex items-center justify-between">
                                   <div className="flex items-center gap-3">
                                        <div className="h-2 w-2 rounded-full bg-emerald-500" />
                                        <span className="text-xs font-mono text-neutral-600 dark:text-neutral-400">Company A workspace</span>
                                   </div>
                                   <span className="text-[10px] font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 px-2 py-0.5 rounded-sm">Separate</span>
                              </div>

                              <div className="rounded-xl border border-neutral-200/60 dark:border-neutral-800/60 bg-neutral-50/50 dark:bg-neutral-900/30 p-3 flex items-center justify-between opacity-70">
                                   <div className="flex items-center gap-3">
                                        <div className="h-2 w-2 rounded-full bg-blue-500" />
                                        <span className="text-xs font-mono text-neutral-600 dark:text-neutral-400">Company B workspace</span>
                                   </div>
                                   <span className="text-[10px] font-semibold bg-blue-500/10 text-blue-600 dark:text-blue-400 px-2 py-0.5 rounded-sm">Separate</span>
                              </div>
                         </div>
                         <p className="text-xs text-neutral-400 leading-relaxed text-center pt-2">
                              This is an example. All companies share one database, and every record is filtered by company.
                         </p>
                    </div>
               </section>
          </div>
     );
}

export default function AuthPage() {
     return (
          <Suspense
               fallback={
                    <div className="min-h-screen flex items-center justify-center bg-[var(--color-background)]">
                         <div className="h-6 w-6 animate-spin rounded-full border-2 border-neutral-800 dark:border-white border-t-transparent" />
                    </div>
               }
          >
               <AuthFormContent />
          </Suspense>
     );
}
```

### `app/auth/setup/page.tsx` (replace)

```tsx
// app/auth/setup/page.tsx
"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useRouter } from "next/navigation";
import { signOut, useSession } from "next-auth/react";

function CompanySetupContent() {
     const router = useRouter();
     const { data: session, status, update } = useSession();
     const [isLoading, setIsLoading] = useState(false);
     const [error, setError] = useState<string | null>(null);

     // Redirect if not authenticated or already has company
     useEffect(() => {
          if (status === "unauthenticated") {
               router.push("/auth?mode=signin");
               return;
          }

          // If user already has a company, redirect to dashboard
          if (status === "authenticated" && session?.user?.companyId) {
               router.push("/dashboard");
               return;
          }
     }, [status, session, router]);

     const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
          e.preventDefault();
          setIsLoading(true);
          setError(null);

          const formData = new FormData(e.currentTarget);
          const name = formData.get("companyName") as string;
          const currency = formData.get("currency") as string;
          const country = formData.get("country") as string;

          try {
               const response = await fetch("/api/company/setup", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ name, currency, country }),
               });

               const data = await response.json();

               if (!response.ok) {
                    throw new Error(data.error || "Failed to set up company");
               }

               // Rewrites the login cookie with the new companyId
               await update();
               window.location.assign("/dashboard");
          } catch (err) {
               setError(err instanceof Error ? err.message : "An unexpected error occurred");
               setIsLoading(false);
          }
     };

     if (status === "loading") {
          return (
               <div className="min-h-screen flex items-center justify-center bg-[var(--color-background)]">
                    <div className="h-6 w-6 animate-spin rounded-full border-2 border-neutral-800 dark:border-white border-t-transparent" />
               </div>
          );
     }

     // Show loading while redirecting
     if (status === "authenticated" && session?.user?.companyId) {
          return (
               <div className="min-h-screen flex items-center justify-center bg-[var(--color-background)]">
                    <div className="h-6 w-6 animate-spin rounded-full border-2 border-neutral-800 dark:border-white border-t-transparent" />
               </div>
          );
     }

     return (
          <div className="min-h-screen flex items-center justify-center bg-[var(--color-background)] p-4">
               <div className="w-full max-w-md">
                    <div className="text-center mb-8">
                         <div className="flex items-center justify-center gap-2 mb-4">
                              <div className="h-8 w-8 rounded-md bg-neutral-900 dark:bg-white" />
                              <span className="text-lg font-bold tracking-tight">MultiTenant SaaS</span>
                         </div>
                         <h1 className="text-2xl font-bold tracking-tight mb-2">
                              Set up your company
                         </h1>
                         <p className="text-sm text-neutral-500 dark:text-neutral-400">
                              Tell us about your business to get started
                         </p>
                    </div>

                    {error && (
                         <div className="mb-4 p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800">
                              <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
                         </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-5">
                         {/* Company Name */}
                         <div className="space-y-1.5">
                              <label htmlFor="companyName" className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                                   Company Name
                              </label>
                              <input
                                   id="companyName"
                                   name="companyName"
                                   type="text"
                                   placeholder="Acme Corp"
                                   required
                                   disabled={isLoading}
                                   className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/50 px-3.5 py-2.5 text-sm outline-hidden focus:border-neutral-900 dark:focus:border-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                              />
                         </div>

                         {/* Currency */}
                         <div className="space-y-1.5">
                              <label htmlFor="currency" className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                                   Currency
                              </label>
                              <select
                                   id="currency"
                                   name="currency"
                                   required
                                   disabled={isLoading}
                                   className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/50 px-3.5 py-2.5 text-sm outline-hidden focus:border-neutral-900 dark:focus:border-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                              >
                                   <option value="">Select currency</option>
                                   <option value="USD">USD - US Dollar</option>
                                   <option value="EUR">EUR - Euro</option>
                                   <option value="GBP">GBP - British Pound</option>
                                   <option value="CAD">CAD - Canadian Dollar</option>
                                   <option value="AUD">AUD - Australian Dollar</option>
                                   <option value="PKR">PKR - Pakistani Rupee</option>
                              </select>
                         </div>

                         {/* Country */}
                         <div className="space-y-1.5">
                              <label htmlFor="country" className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                                   Country
                              </label>
                              <input
                                   id="country"
                                   name="country"
                                   type="text"
                                   placeholder="United States"
                                   required
                                   disabled={isLoading}
                                   className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/50 px-3.5 py-2.5 text-sm outline-hidden focus:border-neutral-900 dark:focus:border-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                              />
                         </div>

                         <button
                              type="submit"
                              disabled={isLoading}
                              className="w-full rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-black py-3 text-sm font-semibold shadow-xs hover:opacity-90 active:scale-[0.99] transition-all mt-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                         >
                              {isLoading ? "Setting up..." : "Complete Setup"}
                         </button>

                         <button
                              type="button"
                              onClick={() => signOut({ callbackUrl: "/auth?mode=signin" })}
                              className="w-full text-sm text-neutral-500 underline underline-offset-4 cursor-pointer"
                         >
                              Sign out
                         </button>
                    </form>
               </div>
          </div>
     );
}

export default function CompanySetupPage() {
     return (
          <Suspense
               fallback={
                    <div className="min-h-screen flex items-center justify-center bg-[var(--color-background)]">
                         <div className="h-6 w-6 animate-spin rounded-full border-2 border-neutral-800 dark:border-white border-t-transparent" />
                    </div>
               }
          >
               <CompanySetupContent />
          </Suspense>
     );
}
```

## Step 8. Add safe client and invoice APIs

- Every query includes `companyId`.
- Only an owner or admin can delete a client.
- The server calculates invoice totals and gives each invoice its number.

### `app/api/clients/route.ts` (new file)

```ts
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
```

### `app/api/clients/[id]/route.ts` (new file)

```ts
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
```

### `app/lib/invoices.ts` (new file)

```ts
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
```

### `app/api/invoices/route.ts` (new file)

```ts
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
```

## Step 9. Fix the dashboard

- Clients and Invoices now have real pages that read your database.
- The Home page keeps your design, with a label saying its numbers are sample data.
- Broken links are fixed. The Quick Actions links in the sidebar now open those pages.

### `app/dashboard/layout.tsx` (replace)

```tsx
// app/dashboard/layout.tsx
'use client';

import { useState, useEffect, type ElementType } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useSession, signOut } from 'next-auth/react';

// Icon imports
import {
     HomeIcon,
     DocumentTextIcon,
     UserGroupIcon,
     BellIcon,
     MagnifyingGlassIcon,
     ChevronDownIcon,
     PlusIcon,
     ArrowRightOnRectangleIcon,
} from '@heroicons/react/24/outline';
import {
     HomeIcon as HomeIconSolid,
     DocumentTextIcon as DocumentTextIconSolid,
     UserGroupIcon as UserGroupIconSolid,
} from '@heroicons/react/24/solid';

interface NavItem {
     name: string;
     href: string;
     icon: ElementType;
     iconActive: ElementType;
     current: boolean;
}

export default function DashboardLayout({
     children,
}: {
     children: React.ReactNode;
}) {
     const pathname = usePathname();
     const router = useRouter();
     const { data: session, status } = useSession();
     const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
     const [searchQuery, setSearchQuery] = useState('');

     // If the session ends, go to the login page
     useEffect(() => {
          if (status === 'unauthenticated') {
               router.push('/auth?mode=signin');
          }
     }, [status, router]);

     // Navigation items with active states
     const navigation: NavItem[] = [
          {
               name: 'Home',
               href: '/dashboard',
               icon: HomeIcon,
               iconActive: HomeIconSolid,
               current: pathname === '/dashboard',
          },
          {
               name: 'Invoices',
               href: '/dashboard/invoices',
               icon: DocumentTextIcon,
               iconActive: DocumentTextIconSolid,
               current: pathname === '/dashboard/invoices',
          },
          {
               name: 'Clients',
               href: '/dashboard/clients',
               icon: UserGroupIcon,
               iconActive: UserGroupIconSolid,
               current: pathname === '/dashboard/clients',
          },
     ];

     // Loading state
     if (status === 'loading') {
          return (
               <div className="min-h-screen flex items-center justify-center bg-bg-page">
                    <div className="text-center">
                         <div className="inline-block animate-spin rounded-full h-12 w-12 border-4 border-accent border-t-transparent"></div>
                         <p className="mt-4 text-text-muted text-font-size-body">Loading your dashboard...</p>
                    </div>
               </div>
          );
     }

     // If not authenticated, show nothing (will redirect)
     if (status === 'unauthenticated') {
          return null;
     }

     // Get user initials for avatar
     const getUserInitials = () => {
          if (!session?.user?.name) return 'U';
          return session.user.name
               .split(' ')
               .map((part) => part[0])
               .join('')
               .slice(0, 2)
               .toUpperCase();
     };

     const handleLogout = async () => {
          await signOut({
               callbackUrl: '/auth?mode=signin',
               redirect: true
          });
     };

     return (
          <div className="min-h-screen bg-bg-page">
               {/* Mobile Header */}
               <div className="lg:hidden bg-bg-surface border-b border-border-default px-4 py-3 flex items-center justify-between">
                    <span className="text-font-size-headline font-bold text-text-primary tracking-tight">
                         MultiTenant<span className="text-accent">SaaS</span>
                    </span>
                    <button
                         onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                         className="p-2 rounded-lg hover:bg-bg-subtle transition-colors"
                    >
                         <svg className="w-6 h-6 text-text-body" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                         </svg>
                    </button>
               </div>

               <div className="flex h-screen overflow-hidden">
                    {/* Sidebar */}
                    <aside className={`
          ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'}
          lg:translate-x-0
          fixed lg:sticky top-0 left-0
          w-72 h-full bg-bg-surface border-r border-border-default
          flex flex-col justify-between shrink-0
          transition-transform duration-300 ease-in-out
          z-50
        `}>
                         {/* Top Section */}
                         <div className="flex flex-col flex-1 overflow-y-auto">
                              {/* Branding */}
                              <div className="pt-8 pb-6 px-6 border-b border-border-subtle">
                                   <div className="flex items-center justify-between">
                                        <span className="text-font-size-headline font-bold text-text-primary tracking-tight">
                                             MultiTenant<span className="text-accent">SaaS</span>
                                        </span>
                                        <button
                                             onClick={() => setIsMobileMenuOpen(false)}
                                             className="p-1.5 rounded-lg hover:bg-bg-subtle transition-colors lg:hidden"
                                        >
                                             <svg className="w-5 h-5 text-text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                             </svg>
                                        </button>
                                   </div>
                                   <p className="text-font-size-caption text-text-muted mt-1">
                                        Enterprise Management
                                   </p>
                              </div>

                              {/* Search */}
                              <div className="px-4 py-4">
                                   <div className="relative">
                                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                             <MagnifyingGlassIcon className="h-5 w-5 text-text-muted" />
                                        </div>
                                        <input
                                             type="search"
                                             placeholder="Search..."
                                             value={searchQuery}
                                             onChange={(e) => setSearchQuery(e.target.value)}
                                             className="w-full pl-10 pr-4 py-2 text-font-size-ui bg-bg-subtle border border-border-default rounded-lg focus:outline-none focus:ring-2 focus:ring-focus-ring focus:border-transparent transition-all"
                                        />
                                        <kbd className="absolute inset-y-0 right-0 pr-3 flex items-center text-font-size-caption text-text-muted bg-bg-subtle">
                                             ⌘K
                                        </kbd>
                                   </div>
                              </div>

                              {/* Navigation */}
                              <nav className="flex-1 px-4 py-2 space-y-1" aria-label="Main Navigation">
                                   <div className="text-font-size-caption text-text-muted px-3 py-2 font-medium tracking-wide uppercase">
                                        Main Menu
                                   </div>
                                   {navigation.map((item) => {
                                        const Icon = item.current ? item.iconActive : item.icon;
                                        return (
                                             <Link
                                                  key={item.name}
                                                  href={item.href}
                                                  className={`
                      group flex items-center px-3 py-2.5 rounded-lg text-font-size-ui font-medium
                      transition-all duration-200 relative
                      ${item.current
                                                            ? 'bg-accent-muted text-accent'
                                                            : 'text-text-body hover:bg-bg-subtle hover:text-text-primary'
                                                       }
                    `}
                                             >
                                                  <Icon className={`
                      mr-3 h-5 w-5 flex-shrink-0
                      ${item.current ? 'text-accent' : 'text-text-muted group-hover:text-text-body'}
                    `} />
                                                  {item.name}
                                                  {item.current && (
                                                       <span className="absolute right-3 w-1.5 h-8 bg-accent rounded-full" />
                                                  )}
                                             </Link>
                                        );
                                   })}

                                   <div className="pt-4 mt-4 border-t border-border-subtle">
                                        <div className="text-font-size-caption text-text-muted px-3 py-2 font-medium tracking-wide uppercase">
                                             Quick Actions
                                        </div>
                                        <Link href="/dashboard/invoices" className="w-full flex items-center px-3 py-2.5 rounded-lg text-font-size-ui text-text-body hover:bg-bg-subtle transition-colors">
                                             <PlusIcon className="mr-3 h-5 w-5 text-text-muted" />
                                             View Invoices
                                        </Link>
                                        <Link href="/dashboard/clients" className="w-full flex items-center px-3 py-2.5 rounded-lg text-font-size-ui text-text-body hover:bg-bg-subtle transition-colors">
                                             <UserGroupIcon className="mr-3 h-5 w-5 text-text-muted" />
                                             View Clients
                                        </Link>
                                   </div>
                              </nav>
                         </div>

                         {/* Footer - User Profile & Settings */}
                         <div className="border-t border-border-default bg-bg-subtle p-4">
                              <div className="flex items-center gap-3 mb-3">
                                   <div className="relative">
                                        <div className="w-10 h-10 rounded-full bg-accent flex items-center justify-center text-text-inverse font-medium text-font-size-ui ring-2 ring-white">
                                             {getUserInitials()}
                                        </div>
                                        <span className="absolute bottom-0 right-0 block h-2.5 w-2.5 rounded-full bg-green-400 ring-2 ring-white" />
                                   </div>
                                   <div className="flex-1 min-w-0">
                                        <p className="text-font-size-ui font-medium text-text-primary truncate">
                                             {session?.user?.name || 'User'}
                                        </p>
                                        <p className="text-font-size-caption text-text-muted truncate">
                                             {session?.user?.email || 'No email'}
                                        </p>
                                   </div>
                                   <button className="p-1.5 rounded-lg hover:bg-bg-card transition-colors">
                                        <ChevronDownIcon className="h-5 w-5 text-text-muted" />
                                   </button>
                              </div>

                              <div className="flex items-center justify-end pt-2 border-t border-border-subtle">
                                   <button
                                        onClick={handleLogout}
                                        className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-bg-card transition-colors text-font-size-ui text-text-muted hover:text-red-600"
                                   >
                                        <ArrowRightOnRectangleIcon className="h-4 w-4" />
                                        Logout
                                   </button>
                              </div>
                         </div>
                    </aside>

                    {/* Main Content */}
                    <main className="flex-1 min-w-0 overflow-y-auto bg-bg-page">
                         {/* Top Bar */}
                         <div className="sticky top-0 z-40 bg-bg-page/80 backdrop-blur-md border-b border-border-default px-6 py-4 flex items-center justify-between">
                              <div className="flex items-center gap-4">
                                   <h1 className="text-font-size-headline font-semibold text-text-primary">
                                        Dashboard
                                   </h1>
                                   <span className="px-2.5 py-0.5 rounded-full bg-accent-muted text-accent text-font-size-caption font-medium">
                                        v2.0
                                   </span>
                              </div>

                              <div className="flex items-center gap-3">
                                   <button className="relative p-2 rounded-lg hover:bg-bg-subtle transition-colors">
                                        <BellIcon className="h-5 w-5 text-text-body" />
                                        <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-accent-secondary ring-2 ring-bg-page" />
                                   </button>
                                   <button className="p-2 rounded-lg hover:bg-bg-subtle transition-colors">
                                        <svg className="h-5 w-5 text-text-body" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                             <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
                                        </svg>
                                   </button>
                              </div>
                         </div>

                         {/* Page Content */}
                         <div className="p-6">
                              {children}
                         </div>
                    </main>
               </div>

               {/* Mobile overlay */}
               {isMobileMenuOpen && (
                    <div
                         className="fixed inset-0 bg-black/20 backdrop-blur-sm lg:hidden z-40"
                         onClick={() => setIsMobileMenuOpen(false)}
                    />
               )}
          </div>
     );
}
```

### `app/dashboard/page.tsx` (replace)

```tsx
// app/dashboard/page.tsx
import HomeView from "../components/dashboard/HomeView";

export default function DashboardPage() {
  return (
    <div className="space-y-4">
      <p className="rounded-lg border border-border-default bg-bg-surface px-4 py-2 text-sm text-text-muted">
        The numbers on this page are sample data. Clients and Invoices show real data.
      </p>
      <HomeView />
    </div>
  );
}
```

### `app/dashboard/clients/page.tsx` (new file)

```tsx
// app/dashboard/clients/page.tsx  (server component: real data)
import { prisma } from "@/app/lib/prisma";
import { requireTenant } from "@/app/lib/tenant";

export default async function ClientsPage() {
  const { companyId } = await requireTenant();
  const clients = await prisma.client.findMany({
    where: { companyId },
    select: { id: true, name: true, email: true, phone: true },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-bold text-text-primary">Clients</h2>

      {clients.length === 0 ? (
        <p className="text-text-muted">No clients yet.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border-default bg-bg-card">
          <table className="w-full text-left text-sm">
            <thead className="bg-bg-subtle text-text-muted">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Phone</th>
              </tr>
            </thead>
            <tbody>
              {clients.map((client) => (
                <tr key={client.id} className="border-t border-border-default">
                  <td className="px-4 py-3 text-text-primary">{client.name}</td>
                  <td className="px-4 py-3">{client.email}</td>
                  <td className="px-4 py-3">{client.phone ?? "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
```

### `app/dashboard/invoices/page.tsx` (new file)

```tsx
// app/dashboard/invoices/page.tsx  (server component: real data)
import { prisma } from "@/app/lib/prisma";
import { requireTenant } from "@/app/lib/tenant";

// All six currencies in the schema use 2 decimal places
const formatMoney = (minor: bigint, currency: string) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency }).format(
    Number(minor) / 100
  );

export default async function InvoicesPage() {
  const { companyId } = await requireTenant();
  const invoices = await prisma.invoice.findMany({
    where: { companyId },
    select: {
      id: true,
      invoiceNumber: true,
      status: true,
      currency: true,
      totalMinor: true,
      dueDate: true,
      client: { select: { name: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-bold text-text-primary">Invoices</h2>

      {invoices.length === 0 ? (
        <p className="text-text-muted">No invoices yet.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border-default bg-bg-card">
          <table className="w-full text-left text-sm">
            <thead className="bg-bg-subtle text-text-muted">
              <tr>
                <th className="px-4 py-3">Number</th>
                <th className="px-4 py-3">Client</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Due date</th>
                <th className="px-4 py-3 text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((invoice) => (
                <tr key={invoice.id} className="border-t border-border-default">
                  <td className="px-4 py-3 text-text-primary">
                    {invoice.invoiceNumber}
                  </td>
                  <td className="px-4 py-3">{invoice.client.name}</td>
                  <td className="px-4 py-3">{invoice.status}</td>
                  <td className="px-4 py-3">
                    {invoice.dueDate.toISOString().slice(0, 10)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {formatMoney(invoice.totalMinor, invoice.currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
```

### `app/components/dashboard/HomeView.tsx` (replace)

```tsx
// app/components/dashboard/HomeView.tsx
'use client';

import { useState } from 'react';
import {
     ArrowTrendingUpIcon,
     CurrencyDollarIcon,
     UserGroupIcon,
     DocumentTextIcon,
     ArrowUpIcon,
     ArrowDownIcon,
     CircleStackIcon,
     EyeIcon,
     ArrowDownTrayIcon,
} from '@heroicons/react/24/outline';
import { useSession } from 'next-auth/react';
interface MetricCard {
     title: string;
     value: string | number;
     change: number;
     icon: React.ElementType;
     color: string;
}

interface RecentActivity {
     id: string;
     type: 'invoice' | 'client' | 'payment';
     description: string;
     timestamp: string;
     amount?: string;
     status?: 'paid' | 'pending' | 'overdue';
}

export default function HomeView() {
     const [timeRange, setTimeRange] = useState('weekly');
     const { data: session } = useSession()
     // Metric Cards Data
     const metrics: MetricCard[] = [
          {
               title: 'Total Revenue',
               value: '$48,295',
               change: 12.5,
               icon: CurrencyDollarIcon,
               color: 'text-accent',
          },
          {
               title: 'Active Clients',
               value: '847',
               change: 8.2,
               icon: UserGroupIcon,
               color: 'text-blue-500',
          },
          {
               title: 'Invoices Sent',
               value: '1,293',
               change: -2.4,
               icon: DocumentTextIcon,
               color: 'text-purple-500',
          },
          {
               title: 'Conversion Rate',
               value: '23.8%',
               change: 4.1,
               icon: ArrowTrendingUpIcon,
               color: 'text-emerald-500',
          },
     ];

     // Recent Activities Data
     const activities: RecentActivity[] = [
          {
               id: '1',
               type: 'invoice',
               description: 'Invoice #INV-2024-001 created for TechCorp Inc.',
               timestamp: '2 hours ago',
               amount: '$4,250.00',
               status: 'pending',
          },
          {
               id: '2',
               type: 'payment',
               description: 'Payment received from DesignStudio Ltd.',
               timestamp: '4 hours ago',
               amount: '$1,875.00',
               status: 'paid',
          },
          {
               id: '3',
               type: 'client',
               description: 'New client: CloudSync Solutions',
               timestamp: '1 day ago',
          },
          {
               id: '4',
               type: 'invoice',
               description: 'Invoice #INV-2024-002 overdue for CyberSphere',
               timestamp: '2 days ago',
               amount: '$6,800.00',
               status: 'overdue',
          },
     ];

     return (
          <div className="space-y-6">
               {/* Page Header */}
               <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div>
                         <h2 className="text-font-size-headline-lg font-bold text-text-primary">
                              Welcome back, {session?.user?.name} 👋
                         </h2>
                         <p className="text-font-size-body text-text-muted mt-1">
                              Here&apos;s what&apos;s happening with your business today
                         </p>
                    </div>
                    <div className="flex items-center gap-3">
                         <select
                              value={timeRange}
                              onChange={(e) => setTimeRange(e.target.value)}
                              className="px-3 py-1.5 bg-bg-surface border border-border-default rounded-lg text-font-size-ui text-text-body focus:outline-none focus:ring-2 focus:ring-focus-ring transition-all"
                         >
                              <option value="daily">Today</option>
                              <option value="weekly">This Week</option>
                              <option value="monthly">This Month</option>
                              <option value="yearly">This Year</option>
                         </select>
                         <button className="px-4 py-1.5 bg-accent hover:bg-accent-hover text-text-inverse rounded-lg text-font-size-ui font-medium transition-colors">
                              Export Report
                         </button>
                    </div>
               </div>

               {/* Metrics Grid */}
               <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                    {metrics.map((metric, index) => {
                         const Icon = metric.icon;
                         const isPositive = metric.change > 0;
                         return (
                              <div key={index} className="bg-bg-card rounded-xl border border-border-default p-5 hover:shadow-md transition-shadow">
                                   <div className="flex items-start justify-between">
                                        <div className="space-y-1">
                                             <p className="text-font-size-caption text-text-muted font-medium">
                                                  {metric.title}
                                             </p>
                                             <p className="text-font-size-headline font-bold text-text-primary">
                                                  {metric.value}
                                             </p>
                                        </div>
                                        <div className={`p-2.5 rounded-lg bg-bg-subtle ${metric.color}`}>
                                             <Icon className="h-5 w-5" />
                                        </div>
                                   </div>
                                   <div className="flex items-center gap-1.5 mt-3">
                                        <span className={`inline-flex items-center text-font-size-caption font-medium ${isPositive ? 'text-emerald-600' : 'text-red-600'}`}>
                                             {isPositive ? (
                                                  <ArrowUpIcon className="h-3.5 w-3.5 mr-0.5" />
                                             ) : (
                                                  <ArrowDownIcon className="h-3.5 w-3.5 mr-0.5" />
                                             )}
                                             {Math.abs(metric.change)}%
                                        </span>
                                        <span className="text-font-size-caption text-text-muted">
                                             vs last period
                                        </span>
                                   </div>
                              </div>
                         );
                    })}
               </div>

               {/* Charts & Activity Row */}
               <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Revenue Chart */}
                    <div className="lg:col-span-2 bg-bg-card rounded-xl border border-border-default p-5">
                         <div className="flex items-center justify-between mb-4">
                              <div>
                                   <h3 className="text-font-size-ui font-semibold text-text-primary">
                                        Revenue Overview
                                   </h3>
                                   <p className="text-font-size-caption text-text-muted">
                                        Weekly revenue trends
                                   </p>
                              </div>
                              <button className="p-1.5 rounded-lg hover:bg-bg-subtle transition-colors">
                                   <CircleStackIcon className="h-5 w-5 text-text-muted" />
                              </button>
                         </div>
                         <div className="h-48 flex items-center justify-center bg-bg-subtle rounded-lg border border-border-subtle">
                              <p className="text-text-muted text-font-size-caption">
                                   📊 Chart visualization placeholder
                              </p>
                         </div>
                    </div>

                    {/* Recent Activity */}
                    <div className="bg-bg-card rounded-xl border border-border-default p-5">
                         <div className="flex items-center justify-between mb-4">
                              <div>
                                   <h3 className="text-font-size-ui font-semibold text-text-primary">
                                        Recent Activity
                                   </h3>
                                   <p className="text-font-size-caption text-text-muted">
                                        Latest updates
                                   </p>
                              </div>
                              <button className="text-font-size-caption text-accent hover:text-accent-hover font-medium transition-colors">
                                   View All
                              </button>
                         </div>
                         <div className="space-y-3">
                              {activities.map((activity) => (
                                   <div key={activity.id} className="flex items-start gap-3 p-2.5 rounded-lg hover:bg-bg-subtle transition-colors">
                                        <div className={`
                  w-1.5 h-1.5 rounded-full mt-2 flex-shrink-0
                  ${activity.status === 'paid' ? 'bg-emerald-500' : ''}
                  ${activity.status === 'pending' ? 'bg-amber-500' : ''}
                  ${activity.status === 'overdue' ? 'bg-red-500' : ''}
                  ${!activity.status ? 'bg-blue-500' : ''}
                `} />
                                        <div className="flex-1 min-w-0">
                                             <p className="text-font-size-body-sm text-text-body line-clamp-2">
                                                  {activity.description}
                                             </p>
                                             <div className="flex items-center gap-2 mt-1">
                                                  <span className="text-font-size-caption text-text-muted">
                                                       {activity.timestamp}
                                                  </span>
                                                  {activity.amount && (
                                                       <>
                                                            <span className="w-1 h-1 rounded-full bg-text-muted" />
                                                            <span className="text-font-size-caption font-medium text-text-primary">
                                                                 {activity.amount}
                                                            </span>
                                                       </>
                                                  )}
                                             </div>
                                        </div>
                                        {activity.status && (
                                             <span className={`
                    px-2 py-0.5 rounded-full text-font-size-caption font-medium flex-shrink-0
                    ${activity.status === 'paid' ? 'bg-emerald-100 text-emerald-700' : ''}
                    ${activity.status === 'pending' ? 'bg-amber-100 text-amber-700' : ''}
                    ${activity.status === 'overdue' ? 'bg-red-100 text-red-700' : ''}
                  `}>
                                                  {activity.status}
                                             </span>
                                        )}
                                   </div>
                              ))}
                         </div>
                    </div>
               </div>

               {/* Quick Actions */}
               <div className="bg-bg-card rounded-xl border border-border-default p-5">
                    <h3 className="text-font-size-ui font-semibold text-text-primary mb-3">
                         Quick Actions
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                         {['Create Invoice', 'Add Client', 'View Reports', 'Manage Team'].map((action) => (
                              <button
                                   key={action}
                                   className="p-3 rounded-lg border border-border-default hover:border-accent hover:bg-accent-muted transition-all group"
                              >
                                   <p className="text-font-size-body-sm font-medium text-text-body group-hover:text-accent transition-colors">
                                        {action}
                                   </p>
                              </button>
                         ))}
                    </div>
               </div>
          </div>
     );
}
```

## Step 10. Fix the home page, styles and README

- Claims your code does not support are removed, such as separate databases and custom subdomains.
- Your `text-font-size-*` classes now have real style rules, so some text sizes will look different.

### `app/page.tsx` (replace)

```tsx
// app/page.tsx
"use client";

import React from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";

export default function HomePage() {
  const { status } = useSession();

  // Show loading state
  if (status === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--color-background)]">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-neutral-800 dark:border-white border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--color-background)] text-[var(--color-foreground)] font-sans antialiased selection:bg-neutral-500/30">
      {/* 1. NAVIGATION BAR */}
      <header className="sticky top-0 z-50 w-full border-b border-neutral-200 dark:border-neutral-800 bg-[var(--color-background)]/80 backdrop-blur-md transition-colors">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
          <div className="flex items-center gap-2">
            <div className="h-6 w-6 rounded-md bg-neutral-900 dark:bg-white" />
            <span className="text-lg font-bold tracking-tight">MultiTenant</span>
          </div>

          <div className="flex items-center gap-4">
            {status === "authenticated" ? (
              <Link
                href="/dashboard"
                className="rounded-lg bg-neutral-900 text-white dark:bg-white dark:text-black px-4 py-2 text-sm font-medium shadow-xs hover:opacity-90 transition-opacity"
              >
                Dashboard
              </Link>
            ) : (
              <>
                <Link
                  href="/auth?mode=signin"
                  className="text-sm font-medium hover:opacity-80 transition-opacity"
                >
                  Sign In
                </Link>
                <Link
                  href="/auth?mode=signup"
                  className="rounded-lg bg-neutral-900 text-white dark:bg-white dark:text-black px-4 py-2 text-sm font-medium shadow-xs hover:opacity-90 transition-opacity"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* 2. HERO SECTION */}
      <main className="mx-auto max-w-7xl px-6 pt-20 pb-16 text-center lg:pt-32">
        <span className="inline-flex items-center rounded-full bg-neutral-100 dark:bg-neutral-900 px-3 py-1 text-xs font-medium border border-neutral-200 dark:border-neutral-800 tracking-wide">
          Built with Next.js and Prisma
        </span>

        <h1 className="mt-6 text-4xl font-extrabold tracking-tight sm:text-5xl md:text-6xl max-w-4xl mx-auto balance leading-tight">
          Manage clients and invoices with{" "}
          <span className="bg-gradient-to-r from-neutral-500 via-neutral-800 to-neutral-900 dark:from-neutral-400 dark:via-neutral-200 dark:to-neutral-100 bg-clip-text text-transparent">
            separate workspaces.
          </span>
        </h1>

        <p className="mx-auto mt-6 max-w-2xl text-base sm:text-lg text-neutral-600 dark:text-neutral-400 leading-relaxed">
          Create a workspace for your company and keep its clients and invoices separate from other companies.
        </p>

        <div className="mt-10 flex items-center justify-center gap-4">
          {status === "authenticated" ? (
            <Link
              href="/dashboard"
              className="rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-black px-6 py-3 text-sm font-semibold shadow-md hover:opacity-95 transition-all transform hover:-translate-y-0.5"
            >
              Go to Dashboard
            </Link>
          ) : (
            <Link
              href="/auth?mode=signup"
              className="rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-black px-6 py-3 text-sm font-semibold shadow-md hover:opacity-95 transition-all transform hover:-translate-y-0.5"
            >
              Create Workspace
            </Link>
          )}
        </div>
      </main>
    </div>
  );
}
```

### `app/globals.css` (replace)

```css
@import "tailwindcss";

/* ---------------------------------------------------------------------------
   GLOBAL COLOR SYSTEM   Light & Dark Theme
   Enterprise-grade, WCAG-aware. Clean Slate + Professional Teal Accent.

   Usage:
   • Primary CTA: bg-accent, hover:bg-accent-hover, active:bg-accent-active, text-text-inverse
   • Text on teal (accent): always white (--text-inverse: #ffffff) in light and dark.
   • Secondary CTA (outline): border-accent text-accent, hover:bg-accent-muted
   • Links: text-accent, hover:text-accent-hover
   --------------------------------------------------------------------------- */

:root {
  --font-primary: var(--font-work-sans);
  --font-secondary: var(--font-work-sans);
  color-scheme: light;
  /* Backgrounds & surfaces */
  --bg-page: #f1f5f9;          /* Light slate grey dashboard canvas */
  --bg-surface: #ffffff;       /* Pure white sidebar and main containers */
  --bg-card: #ffffff;          /* White freelancer/metric cards */
  --bg-subtle: #f8fafc;        /* Soft neutral gray for sub-headers and active backgrounds */
  --border-default: #e2e8f0;   /* Light gray borders separating content modules */
  --border-subtle: #f1f5f9;    /* Faint dividers */
  --border-strong: #cbd5e1;    /* Pronounced border for input elements & filters */
  --text-primary: #0f172a;     /* Deep slate for primary page headings and titles */
  --text-body: #334155;        /* Medium slate for body content and metric labels */
  --text-muted: #64748b;       /* Cool gray for descriptive text and metadata */
  --text-disabled: #94a3b8;    /* Muted gray for inactive or disabled states */
  --text-inverse: #ffffff;     /* White text on dark/colored badges and primary CTAs */
  --accent-primary: #0d9488;   /* Professional primary teal brand color */
  --accent-hover: #0f766e;     /* Deep teal for interactive hover feedback */
  --accent-active: #115e59;    /* Dark teal for active clicks */
  --accent-muted: rgba(13, 148, 136, 0.1); /* Subtle transparent teal backdrop */
  --accent-secondary: #f59e0b; /* Amber/Orange for reviews and notification badge alerts */
  --focus-ring: #0d9488;       /* Cohesive brand focus indicators */
}

@media (prefers-color-scheme: light) {
  :root:not([data-theme="dark"]) {
    color-scheme: light;
    --bg-page: #f1f5f9;
    --bg-surface: #ffffff;
    --bg-card: #ffffff;
    --bg-subtle: #f8fafc;
    --border-default: #e2e8f0;
    --border-subtle: #f1f5f9;
    --border-strong: #cbd5e1;
    --text-primary: #0f172a;
    --text-body: #334155;
    --text-muted: #64748b;
    --text-disabled: #94a3b8;
    --text-inverse: #ffffff;
    --accent-primary: #0d9488;
    --accent-hover: #0f766e;
    --accent-active: #115e59;
    --accent-muted: rgba(13, 148, 136, 0.1);
    --accent-secondary: #f59e0b;
    --focus-ring: #0d9488;
  }
}

.work-sans{
  font-family:var(--font-work-sans) ;
}

[data-theme="light"] {
  color-scheme: light;
  --bg-page: #f1f5f9;
  --bg-surface: #ffffff;
  --bg-card: #ffffff;
  --bg-subtle: #f8fafc;
  --border-default: #e2e8f0;
  --border-subtle: #f1f5f9;
  --border-strong: #cbd5e1;
  --text-primary: #0f172a;
  --text-body: #334155;
  --text-muted: #64748b;
  --text-disabled: #94a3b8;
  --text-inverse: #ffffff;
  --accent-primary: #0d9488;
  --accent-hover: #0f766e;
  --accent-active: #115e59;
  --accent-muted: rgba(13, 148, 136, 0.1);
  --accent-secondary: #f59e0b;
  --focus-ring: #0d9488;
}

/* ---------------------------------------------------------------------------
   Spacing scale (4px base)   layout rhythm
   --------------------------------------------------------------------------- */

@theme inline {
  --spacing-0: 0;
  --spacing-1: 0.25rem;   /* 4px */
  --spacing-2: 0.5rem;    /* 8px */
  --spacing-3: 0.75rem;   /* 12px */
  --spacing-4: 1rem;      /* 16px */
  --spacing-5: 1.25rem;   /* 20px */
  --spacing-6: 1.5rem;    /* 24px */
  --spacing-8: 2rem;      /* 32px */
  --spacing-10: 2.5rem;   /* 40px */
  --spacing-12: 3rem;     /* 48px */
  --spacing-16: 4rem;     /* 64px */
  --spacing-20: 5rem;     /* 80px */
  --spacing-24: 6rem;     /* 96px */
  --spacing-page-x: clamp(1rem, 5vw, 2rem);
  --spacing-page-y: 1.5rem;
  --spacing-section: clamp(3rem, 8vw, 5rem);
}

/* ---------------------------------------------------------------------------
   Typography   headline, subheading, body, UI
   --------------------------------------------------------------------------- */

@theme inline {
  --font-sans: var(--font-work-sans), ui-sans-serif, system-ui, sans-serif;
  --font-mono: var(--font-work-sans), ui-monospace, monospace;
  --font-headline: var(--font-work-sans), ui-sans-serif, system-ui, sans-serif;

  --line-height-headline: 1.2;
  --line-height-subheading: 1.35;
  --line-height-body: 1.6;
  --line-height-ui: 1.4;
  --line-height-tight: 1.25;

  --letter-spacing-tight: -0.02em;
  --letter-spacing-normal: 0;
  --letter-spacing-wide: 0.02em;
}

/* ---------------------------------------------------------------------------
   Text size classes used by the components (Tailwind v4 custom utilities)
   --------------------------------------------------------------------------- */

@utility text-font-size-headline-xl {
  font-size: clamp(2rem, 4vw, 3rem);
  line-height: 1.2;
}

@utility text-font-size-headline-lg {
  font-size: clamp(1.5rem, 3vw, 2rem);
  line-height: 1.2;
}

@utility text-font-size-headline {
  font-size: clamp(1.25rem, 2vw, 1.5rem);
  line-height: 1.2;
}

@utility text-font-size-subheading {
  font-size: 1.125rem;
  line-height: 1.35;
}

@utility text-font-size-body {
  font-size: 1rem;
  line-height: 1.6;
}

@utility text-font-size-body-sm {
  font-size: 0.9375rem;
  line-height: 1.6;
}

@utility text-font-size-ui {
  font-size: 0.875rem;
  line-height: 1.4;
}

@utility text-font-size-caption {
  font-size: 0.8125rem;
  line-height: 1.4;
}

/* ---------------------------------------------------------------------------
   Semantic color utilities (Tailwind)
   --------------------------------------------------------------------------- */

@theme inline {
  --color-bg-page: var(--bg-page);
  --color-bg-surface: var(--bg-surface);
  --color-bg-card: var(--bg-card);
  --color-bg-subtle: var(--bg-subtle);
  --color-text-primary: var(--text-primary);
  --color-text-body: var(--text-body);
  --color-text-secondary: var(--text-body);
  --color-text-muted: var(--text-muted);
  --color-text-tertiary: var(--text-muted);
  --color-text-disabled: var(--text-disabled);
  --color-text-inverse: var(--text-inverse);
  --color-border-default: var(--border-default);
  --color-border-subtle: var(--border-subtle);
  --color-border-strong: var(--border-strong);
  --color-accent: var(--accent-primary);
  --color-accent-hover: var(--accent-hover);
  --color-accent-active: var(--accent-active);
  --color-accent-muted: var(--accent-muted);
  --color-accent-secondary: var(--accent-secondary);
  --color-focus-ring: var(--focus-ring);
}

/* ---------------------------------------------------------------------------
   Base styles
   --------------------------------------------------------------------------- */

html {
  scroll-behavior: smooth;
}

body {
  background-color: var(--bg-page);
  color: var(--text-body);
  font-family: var(--font-secondary), sans-serif;
  font-size: 1rem;
  line-height: 1.6;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}
h1, h2, h3, .logo, .hero-title {
  font-family: var(--font-primary), sans-serif;
}
:focus-visible {
  outline: 2px solid var(--focus-ring);
  outline-offset: 2px;
}

@media (prefers-reduced-motion: reduce) {
  html {
    scroll-behavior: auto;
  }
}

/* ---------------------------------------------------------------------------
   Header   nav link underline hover
   --------------------------------------------------------------------------- */

.nav-link-underline {
  position: relative;
}

.nav-link-underline::after {
  content: "";
  position: absolute;
  left: 0;
  bottom: 0;
  height: 2px;
  width: 0;
  background-color: var(--accent-primary);
  transition: width 0.25s ease-out;
}

.nav-link-underline:hover::after,
.nav-link-underline.is-active::after {
  width: 100%;
}

@media (prefers-reduced-motion: reduce) {
  .nav-link-underline::after {
    transition: none;
  }
}

/* ---------------------------------------------------------------------------
   Theme-based logo switching
   --------------------------------------------------------------------------- */

.dark-logo {
  display: block !important;
}

.light-logo {
  display: none !important;
}

[data-theme="light"] .dark-logo {
  display: none !important;
}

[data-theme="light"] .light-logo {
  display: block !important;
}

@media (prefers-color-scheme: light) {
  :root:not([data-theme="dark"]) .dark-logo {
    display: none !important;
  }

  :root:not([data-theme="dark"]) .light-logo {
    display: block !important;
  }
}

.chat-scroll {
  -webkit-overflow-scrolling: touch;
}
.chat-scroll::-webkit-scrollbar {
  width: 6px;
}

.chat-scroll::-webkit-scrollbar-thumb {
  background: rgba(13, 148, 136, 0.15);
}

/* Toggle Switch for Settings */
.toggle {
  position: relative;
  width: 40px;
  height: 20px;
  background-color: #e2e8f0;
  border-radius: 9999px;
  appearance: none;
  cursor: pointer;
  transition: all 0.2s;
}

.toggle:checked {
  background-color: #0d9488;
}

.toggle:before {
  content: '';
  position: absolute;
  width: 16px;
  height: 16px;
  background-color: white;
  border-radius: 50%;
  top: 2px;
  left: 2px;
  transition: all 0.2s;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}

.toggle:checked:before {
  left: 22px;
}

/* Custom Scrollbar for Notifications */
.notifications-scroll {
  scrollbar-width: thin;
  scrollbar-color: #0d9488 #e2e8f0;
}

.notifications-scroll::-webkit-scrollbar {
  width: 6px;
}

.notifications-scroll::-webkit-scrollbar-track {
  background: #e2e8f0;
  border-radius: 10px;
}

.notifications-scroll::-webkit-scrollbar-thumb {
  background: #0d9488;
  border-radius: 10px;
}

.notifications-scroll::-webkit-scrollbar-thumb:hover {
  background: #0f766e;
}
```

### `README.md` (replace)

```markdown
# Multi-Tenant SaaS

Clients and invoices for many companies. All companies share one MongoDB database, and every record is filtered by `companyId`.

Stack: Next.js 16, Prisma 6, MongoDB, next-auth v4, Tailwind 4.

## Setup

1. `cp .env.example .env` and fill in the values.
2. `npm install`
3. `npx prisma validate`
4. `npx prisma db push` (read the data warning below first)
5. `npx prisma db seed` (development only)
6. `npm run dev`

## Data warning

This schema is not compatible with records made by the old schema.
For **test data only**, `npx prisma db push --force-reset` **deletes all data** and starts fresh.
For real data, back up and migrate it before using the new schema.

## Checks before deploy

`npm run lint`, `npm run typecheck`, `npm run build`

## Rules for new code

- Call `requireTenant()` before reading or writing company data.
- Never take `companyId` from the browser.
- Put `companyId` in every query on clients and invoices.
- Stay on Prisma 6. Prisma 7 does not support MongoDB.
```

## Step 11. Install, set up and check

1. Copy `.env.example` to `.env` and fill it in. If your settings are in `.env.local`, move the database line to `.env`, and keep each setting in one place.
2. **Warning:** old records do not fit the new database design. The reset command below **deletes all data**. Use it only for test data, and check `DATABASE_URL` first. For real data, back up and migrate it instead.

```bash
npm install
npx prisma validate
npx prisma db push --force-reset   # TEST DATA ONLY: deletes everything
npx prisma db seed
npm run typecheck
npm run lint
npm run build
npm run dev
```

`npm install` also updates `package-lock.json`. Commit that file too. Then run `npm audit`. If any command shows an error, copy the full error and send it to me.

Then test by hand: sign up two companies, reload the dashboard, and check that neither can see the other's clients.

## Still to build

- Forms to add and edit clients and invoices (the APIs for creating clients and invoices are ready; there is no invoice edit API yet).
- Real numbers on the Home page. `ClientsView.tsx` and `InvoicesView.tsx` are kept for their design, but the new pages do not use them. They may show unused-code warnings.
- Rate limits, email verification and password reset.
- Team management, logo upload and automated tests.
