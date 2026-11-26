import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const ROLE_ALLOWED_ROUTES: Record<number, string[]> = {
  1: [
    "/dashboard",
    "/users",
    "/role",
    "/fcmtoken",
    "/sourcetype",
    "/turnoffstatus",
    "/emergencystatus",
    "/problemstatus",
    "/meterstatus",
    "/typerepair",
    "/syncdata",
  ],
  2: [
    "/dashboard",
    "/users",
    "/turnoff",
    "/turnoffassign",
    "/emergency",
    "/emergencyassign",
    "/cutpower",
    "/cutpowerassign",
    "/problemdoc",
    "/registermeter",
    "/chat",
    "/chathistory",
    "/bs",
    "/branch",
    "/repairdistrict",
    "/problemtype",
    "/voltage",
    "/topic",
    "/messageauto",
    "/turnoffreport",
    "/emergencyreport",
    "/cutpowerreport",
    "/problemreport",
    "/registermeterreport",
    "/ratingreport",
    "/equipmentreport",
  ],
  3: [
    "/dashboard",
    "/turnoff",
    "/turnoffassign",
    "/emergency",
    "/emergencyassign",
    "/cutpower",
    "/cutpowerassign",
    "/problemdoc",
    "/registermeter",
    "/chat",
    "/bs",
    "/branch",
    "/repairdistrict",
    "/problemtype",
    "/voltage",
    "/turnoffreport",
    "/emergencyreport",
    "/cutpowerreport",
    "/problemreport",
    "/registermeterreport",
    "/equipmentreport",
  ],
  4: [
    "/dashboard",
    "/turnoff",
    "/turnoffassign",
    "/emergency",
    "/emergencyassign",
    "/cutpower",
    "/cutpowerassign",
    "/problemdoc",
    "/registermeter",
    "/chat",
    "/bs",
    "/problemtype",
    "/voltage",
    "/topic",
    "/messageauto",
    "/turnoffreport",
    "/emergencyreport",
    "/cutpowerreport",
    "/problemreport",
    "/registermeterreport",
    "/equipmentreport",
  ],
  5: [
    "/dashboard",
    "/turnoff",
    "/turnoffassign",
    "/emergency",
    "/emergencyassign",
    "/cutpower",
    "/cutpowerassign",
    "/problemdoc",
    "/registermeter",
    // "/payment",
    "/equipment",
    "/turnoffreport",
    "/emergencyreport",
    "/cutpowerreport",
    "/problemreport",
    "/registermeterreport",
    "/equipmentreport",
  ],
  6: [
    "/dashboard",
    "/turnoff",
    "/turnoffassign",
    "/emergency",
    "/emergencyassign",
    "/cutpower",
    "/cutpowerassign",
    "/problemdoc",
    "/registermeter",
    "/turnoffreport",
    "/emergencyreport",
    "/cutpowerreport",
    "/problemreport",
    "/registermeterreport",
    "/equipmentreport",
  ],
  8: ["/activity"],
  9: ["/dashpayment", "/payment", "/bs"],
  10: ["/dashpayment", "/payment", "/bs"],
  11: ["/userapp"],
};

// 2. Define default page for each role ID
const ROLE_DEFAULT_PAGES: Record<number, string> = {
  1: "/dashboard",
  2: "/dashboard",
  3: "/dashboard",
  4: "/dashboard",
  5: "/dashboard",
  6: "/dashboard",
  8: "/activity",
  9: "/dashpayment",
  10: "/dashpayment",
  11: "/userapp",
};

const GUARDED_ROUTES_SET = new Set([
  "/dashboard",
  "/users",
  "/role",
  "/fcmtoken",
  "/sourcetype",
  "/turnoffstatus",
  "/emergencystatus",
  "/problemstatus",
  "/meterstatus",
  "/syncdata",
  "/turnoff",
  "/turnoffassign",
  "/emergency",
  "/emergencyassign",
  "/cutpower",
  "/cutpowerassign",
  "/problemdoc",
  "/registermeter",
  "/chat",
  "/chathistory",
  "/bs",
  "/activity",
  "/branch",
  "/repairdistrict",
  "/problemtype",
  "/voltage",
  "/equipment",
  "/typerepair",
  "/topic",
  "/messageauto",
  "/dashpayment",
  "/payment",
  "/turnoffreport",
  "/emergencyreport",
  "/cutpowerreport",
  "/problemreport",
  "/registermeterreport",
  "/ratingreport",
  "/equipmentreport",
  "/userapp",
]);

const ROLE_ALLOWED_ROUTES_SET: Record<number, Set<string>> = Object.fromEntries(
  Object.entries(ROLE_ALLOWED_ROUTES).map(([role, routes]) => [
    role,
    new Set(routes),
  ]),
);

const AUTH_ROUTES_SET = new Set(["/signin", "/signup", "/resetpassword"]);

// Helper function to decode JWT payload without external libraries (fully Edge compatible)
function getJwtPayload(token: string) {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const base64Url = parts[1];
    const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split("")
        .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
        .join(""),
    );
    return JSON.parse(jsonPayload);
  } catch (error) {
    return null;
  }
}

const PUBLIC_EXEMPT_ROUTES = new Set([
  "/sw.js",
  "/manifest.json",
  "/manifest.webmanifest",
  "/offline",
  "/favicon.ico",
  "/icon.png",
  "/ECC.png",
]);

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 0. Allow public PWA assets, offline page, and static asset folders
  if (
    PUBLIC_EXEMPT_ROUTES.has(pathname) ||
    pathname.startsWith("/icons/") ||
    pathname.startsWith("/fonts/")
  ) {
    return NextResponse.next();
  }

  const baseSegment = "/" + (pathname.split("/")[1] || "");

  // Retrieve the JWT token from the HTTP-only cookie
  const token = request.cookies.get("token")?.value;

  // Extract payload from token and verify expiration
  let payload: any = null;
  if (token) {
    payload = getJwtPayload(token);
    // If the token is expired, treat as unauthenticated
    if (payload && payload.exp && Date.now() >= payload.exp * 1000) {
      payload = null;
    }
  }

  const isAuthenticated = !!payload;
  const roleId = payload?.roleId ? Number(payload.roleId) : null;

  // 1. Handle auth routes (/signin, /signup, /resetpassword)
  if (AUTH_ROUTES_SET.has(pathname)) {
    if (isAuthenticated && roleId && ROLE_DEFAULT_PAGES[roleId]) {
      // Redirect logged-in users away from signin/signup/resetpassword to their default homepage
      return NextResponse.redirect(
        new URL(ROLE_DEFAULT_PAGES[roleId], request.url),
      );
    }
    return NextResponse.next();
  }

  // 2. Handle root route (/)
  if (pathname === "/") {
    if (isAuthenticated && roleId && ROLE_DEFAULT_PAGES[roleId]) {
      return NextResponse.redirect(
        new URL(ROLE_DEFAULT_PAGES[roleId], request.url),
      );
    }
    return NextResponse.redirect(new URL("/signin", request.url));
  }

  // 3. Handle guarded routes
  if (GUARDED_ROUTES_SET.has(baseSegment)) {
    if (!isAuthenticated) {
      // Not logged in -> redirect to /signin
      return NextResponse.redirect(new URL("/signin", request.url));
    }

    if (roleId === null || !ROLE_ALLOWED_ROUTES_SET[roleId]) {
      // Logged in but has invalid/no role -> clear session / redirect to signin
      const response = NextResponse.redirect(new URL("/signin", request.url));
      response.cookies.delete("token");
      return response;
    }

    // Check if user's role is allowed on this specific route prefix
    if (!ROLE_ALLOWED_ROUTES_SET[roleId].has(baseSegment)) {
      // Unauthorized -> redirect to standard unauthorized page
      return NextResponse.redirect(new URL("/unauthorized", request.url));
    }
  }

  // 4. Handle any other page (e.g., /profile, /settings, /error404, /unauthorized)
  // These are standard pages that require authentication, except for /error404 and /unauthorized which can be open
  if (pathname !== "/error404" && pathname !== "/unauthorized") {
    if (!isAuthenticated) {
      return NextResponse.redirect(new URL("/signin", request.url));
    }
  }

  return NextResponse.next();
}

// See Next.js Middleware Matcher docs
export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - icon.png, ECC.png (branding)
     * - sw.js, manifest.json, manifest.webmanifest (PWA essentials)
     * - offline (PWA offline fallback)
     * - icons/ (PWA icons directory)
     * - common static files
     */
    "/((?!api|_next/static|_next/image|favicon\\.ico|icon\\.png|ECC\\.png|sw\\.js|manifest\\.json|manifest\\.webmanifest|offline|icons/|.*\\.(?:png|svg|jpg|jpeg|gif|webp|ico|woff|woff2)$).*)",
  ],
};
