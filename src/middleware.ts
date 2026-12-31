import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { auth } from "@/lib/auth";

export const runtime = "nodejs";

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
  const matchesRoute = (route: string) =>
    pathname === route || pathname.startsWith(`${route}/`);

  const protectedRoutes = [
    "/dashboard",
    "/family",
    "/accounts",
    "/transactions",
    "/reports",
    "/profile",
    "/admin",
    "/users",
    "/families",
  ];
  const adminRoutes = ["/admin", "/users", "/families"];
  const publicPageRoutes = ["/invite", "/forgot-password", "/reset-password"];

  const isPublicPage = publicPageRoutes.some(matchesRoute);
  const isProtectedRoute = protectedRoutes.some(matchesRoute);
  const isAdminRoute = adminRoutes.some(matchesRoute);
  const isOnLogin = pathname === "/login" || pathname === "/register";
  const isAdmin = token?.role === "ADMIN";

  // Public page routes (accessible to both guests and authenticated users)
  if (isPublicPage) {
    return NextResponse.next();
  }

  // Auth redirects for page routes
  if (isProtectedRoute && !isAuth) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (isAdminRoute && !isAdmin) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  if (isAuth && isOnLogin) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  // For authenticated API routes, add user context headers
  if (isAuth && pathname.startsWith("/api/")) {
    const response = NextResponse.next();
    response.headers.set("x-user-id", (session as any).user.id);
    response.headers.set("x-user-role", token.role || "USER");
    return response;
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
