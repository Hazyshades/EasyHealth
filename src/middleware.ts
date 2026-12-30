import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { shouldRefreshAuthCookies } from "@/lib/auth/session-cookie";
import { isDemoRoute } from "@/lib/demo";
import { applyPublicShareResponsePolicy } from "@/lib/share-links/public-response-policy";
import { requireTrustedIngress } from "@/lib/share-links/trusted-ingress";

export async function middleware(request: NextRequest) {
  if (isDemoRoute(request.nextUrl.pathname)) {
    const response = process.env.INTERACTIVE_DEMO_ENABLED === "true"
      ? NextResponse.next()
      : new NextResponse(null, { status: 404 });
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  }

  if (request.nextUrl.pathname.startsWith("/share/")) {
    const ingress = requireTrustedIngress(request);
    if (!ingress.ok) {
      const response = NextResponse.json(
        { error: "Share service unavailable" },
        { status: 503 },
      );
      applyPublicShareResponsePolicy(response);
      return response;
    }
    const response = NextResponse.next({ request });
    applyPublicShareResponsePolicy(response);
    return response;
  }

  if (!shouldRefreshAuthCookies(request.cookies.getAll()).refresh) {
    return NextResponse.next();
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
        },
      },
    },
  );

  await supabase.auth.getUser();
  return response;
}

export const runtime = "nodejs";

export const config = {
  matcher: [
    "/demo",
    "/app",
    "/app/:path*",
    "/onboarding",
    "/onboarding/:path*",
    "/share/:path*",
  ],
};
