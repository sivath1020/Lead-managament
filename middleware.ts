import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { decrypt } from "@/app/lib/auth";

export async function middleware(request: NextRequest) {
  const sessionCookie = request.cookies.get("session")?.value;
  const payload = await decrypt(sessionCookie);
  const path = request.nextUrl.pathname;

  // Public paths
  if (path === "/login" || path.startsWith("/api/auth/login") || path.startsWith("/api/integrations") || path === "/sw.js" || path.startsWith("/api/internal")) {
    if (payload && path !== "/api/integrations/task-pro/notifications" && !path.startsWith("/api/internal")) {
      // Redirect logged-in users away from login page
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
    return NextResponse.next();
  }

  // Protected paths
  if (!payload) {
    if (path.startsWith("/api/")) {
      return NextResponse.json(
        { error: "Session expired. Please log in again." },
        { status: 401 }
      );
    }
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // RBAC checks for specific paths
  if (path.startsWith("/admin") || path.startsWith("/api/admin")) {
    if (payload.role !== "ADMIN" && payload.role !== "Admin" && payload.role !== "SUB_ADMIN" && payload.role !== "Sub Admin") {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
  }

  if (path.startsWith("/api/users") || path.startsWith("/api/branches")) {
    if (payload.role !== "ADMIN" && payload.role !== "Admin" && payload.role !== "SUB_ADMIN" && payload.role !== "Sub Admin" && payload.role !== "TEAM_LEADER" && payload.role !== "MANAGER" && payload.role !== "Manager") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }
  }

  if (path.startsWith("/dashboard/reports")) {
    if (payload.role !== "ADMIN" && payload.role !== "Admin" && payload.role !== "SUB_ADMIN" && payload.role !== "Sub Admin" && payload.role !== "MANAGER" && payload.role !== "Manager" && payload.role !== "TEAM_LEADER" && payload.role !== "EMPLOYEE") {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
  }

  if (path.startsWith("/api/reports")) {
    if (payload.role !== "ADMIN" && payload.role !== "Admin" && payload.role !== "SUB_ADMIN" && payload.role !== "Sub Admin" && payload.role !== "MANAGER" && payload.role !== "Manager" && payload.role !== "TEAM_LEADER" && payload.role !== "EMPLOYEE") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|sw\\.js|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};