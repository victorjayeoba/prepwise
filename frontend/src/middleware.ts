import { NextRequest, NextResponse } from "next/server";
import { verifyToken } from "@/lib/auth";

const publicPaths = ["/auth", "/api/auth"];

function isPublic(pathname: string) {
  if (pathname === "/") return true;
  return publicPaths.some((p) => pathname === p || pathname.startsWith(p + "/"));
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const token = req.cookies.get("token")?.value;
  const isAuthenticated = token ? (await verifyToken(token)) !== null : false;

  // Authenticated user trying to visit /auth → send to dashboard
  if (isAuthenticated && pathname.startsWith("/auth")) {
    return NextResponse.redirect(new URL("/dashboard", req.url));
  }

  if (!isAuthenticated && !isPublic(pathname)) {
    // API callers get a JSON 401; pages redirect to sign-in
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.redirect(new URL("/auth", req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all paths except:
     * - _next/static, _next/image (Next.js internals)
     * - favicon.ico, icons/, image/, landing_asset/ (static assets)
     */
    "/((?!_next/static|_next/image|favicon\.ico|icons/|image/|landing_asset/).*)",
  ],
};
