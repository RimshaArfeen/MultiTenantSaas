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
