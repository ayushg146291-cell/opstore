import { createStart, createMiddleware } from "@tanstack/react-start";

import { renderErrorPage } from "./lib/error-page";

const errorMiddleware = createMiddleware().server(async ({ next }) => {
  try {
    return await next();
  } catch (error) {
    if (error != null && typeof error === "object" && "statusCode" in error) {
      throw error;
    }
    console.error(error);
    return new Response(renderErrorPage(), {
      status: 500,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }
});

/**
 * Global CSRF guard: every non-GET/HEAD request must carry an Origin (or
 * Referer) that matches the request Host. TanStack server functions and
 * server routes are same-origin by design, so a legitimate call always
 * qualifies. Cross-site form/XHR CSRF is rejected before the handler runs.
 */
const csrfMiddleware = createMiddleware().server(async ({ next, request }) => {
  const method = request.method.toUpperCase();
  if (method !== "GET" && method !== "HEAD" && method !== "OPTIONS") {
    const host = request.headers.get("host") ?? "";
    const origin = request.headers.get("origin") ?? request.headers.get("referer") ?? "";
    if (host && origin) {
      try {
        const src = new URL(origin);
        if (src.host.toLowerCase() !== host.toLowerCase()) {
          return new Response("Cross-origin request blocked", { status: 403 });
        }
      } catch {
        return new Response("Invalid Origin header", { status: 403 });
      }
    } else if (!origin) {
      // No Origin/Referer at all on a state-changing request → block.
      return new Response("Missing Origin header", { status: 403 });
    }
  }
  return await next();
});

export const startInstance = createStart(() => ({
  requestMiddleware: [csrfMiddleware, errorMiddleware],
}));
