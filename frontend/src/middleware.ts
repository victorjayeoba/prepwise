import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";

const secret = new TextEncoder().encode(process.env.JWT_SECRET!);

const publicPaths = ["/", "/auth", "/api/auth"];

function isPublic(pathname: string) {
  if (pathname === "/") return true;
  return publicPaths.some((p) => p !== "/" && (pathname === p || pathname.startsWith(p + "/")));
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const token = req.cookies.get("token")?.value;

  let isAuthenticated = false;
  if (token) {
    try {
      await jwtVerify(token, secret);
      isAuthenticated = true;
    } catch {
      // invalid/expired token
    }
  }

  // Authenticated user trying to visit /auth → send to dashboard
  if (isAuthenticated && pathname.startsWith("/auth")) {
    return NextResponse.redirect(new URL("/dashboard", req.url));
  }

  // Unauthenticated user trying to access protected route → send to /auth
  if (!isAuthenticated && !isPublic(pathname)) {
    return NextResponse.redirect(new URL("/auth", req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all paths except:
     * - _next/static, _next/image (Next.js internals)
     * - favicon.ico, icons/, images/, image/ (static assets)
     */
    "/((?!_next/static|_next/image|favicon\\.ico|icons/|images/|image/|landing_asset/).*)",
  ],
};
