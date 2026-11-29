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
