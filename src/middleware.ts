import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { auth } from "@/lib/auth";

export async function middleware(request: NextRequest) {
  const session = await auth();
  const token = session?.user
    ? {
        ...session.user,
        role: (session.user as any).role,
      }
    : null;

  const isAuth = !!token;
  const pathname = request.nextUrl.pathname;

  // Public API routes
  const publicApiRoutes = [
    "/api/auth/register",
    "/api/auth/forgot-password",
    "/api/auth/reset-password",
    "/api/auth/[...nextauth]",
    "/api/invite/accept",
  ];

  const isPublicApi = publicApiRoutes.some((route) => {
    if (route.includes("[...nextauth]")) {
      return pathname.startsWith("/api/auth/");
    }
    return pathname === route || pathname.startsWith(route + "/");
  });

  // Protected routes
  const isOnDashboard = pathname.startsWith("/dashboard");
  const isOnLogin = pathname === "/login" || pathname === "/register";
  const isOnAdmin = pathname.startsWith("/admin");
  const isAdmin = token?.role === "ADMIN";

  // Auth redirects for page routes
  if ((isOnDashboard || isOnAdmin) && !isAuth) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (isOnAdmin && !isAdmin) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  if (isAuth && isOnLogin) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  // For authenticated API routes, add family access verification headers
  if (isAuth && pathname.startsWith("/api/")) {
    // The individual API routes handle their own family access checks
    // This middleware provides the user context
    const response = NextResponse.next();
    response.headers.set("x-user-id", token.sub as string);
    response.headers.set("x-user-role", (token.role as string) || "USER");
    return response;
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
