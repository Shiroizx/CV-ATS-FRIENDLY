import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react-swc";
import tailwindcss from "@tailwindcss/vite";
import type { Plugin } from "vite";
import { POST as aiCvPost } from "./api/ai-cv";
import {
  DELETE as adminQrDomainsDelete,
  GET as adminQrDomainsGet,
  POST as adminQrDomainsPost,
  PUT as adminQrDomainsPut,
} from "./api/admin-qr-domains";
import {
  handleAdminGuidesDelete,
  handleAdminGuidesGet,
  handleAdminGuidesPost,
  handleAdminGuidesPut,
} from "./api/_adminGuidesHandler";
import { handlePanduanSeoGet, handleSitemapGet } from "./api/_panduanPublicHandlers";
import { POST as trackVisitPost } from "./api/track-visit";
import { POST as verifyQrPasswordPost } from "./api/verify-qr-password";
import { POST as authLoginPost } from "./api/auth-login";

const DEFAULT_MAX_DEV_BODY_BYTES = 256 * 1024;
const ADMIN_GUIDES_MAX_DEV_BODY_BYTES = 1536 * 1024;

function readRequestBody(
  req: NodeJS.ReadableStream,
  maxBytes = DEFAULT_MAX_DEV_BODY_BYTES
): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    req.on("data", (chunk: Buffer) => {
      totalBytes += chunk.length;
      if (totalBytes > maxBytes) {
        reject(new Error("Payload terlalu besar."));
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function localApiDevPlugin(env: Record<string, string>): Plugin {
  const syncServerEnv = () => {
    for (const key of [
      "GEMINI_API_KEY",
      "SUPABASE_URL",
      "VITE_SUPABASE_URL",
      "SUPABASE_ANON_KEY",
      "VITE_SUPABASE_ANON_KEY",
      "SUPABASE_SERVICE_ROLE_KEY",
      "TURNSTILE_SECRET_KEY",
      "UPSTASH_REDIS_REST_URL",
      "UPSTASH_REDIS_REST_TOKEN",
    ]) {
      if (env[key] && !process.env[key]) {
        process.env[key] = env[key];
      }
    }
  };

  return {
    name: "local-api-dev",
    configureServer(server) {
      const mountApiRoute = (
        route: string,
        handlers: Partial<Record<"GET" | "POST" | "PUT" | "DELETE", (request: Request) => Promise<Response>>>,
        maxBytes = DEFAULT_MAX_DEV_BODY_BYTES
      ) => {
        server.middlewares.use(route, async (req, res, next) => {
          const method = (req.method || "GET").toUpperCase() as "GET" | "POST" | "PUT" | "DELETE";
          const handler = handlers[method];
          if (!handler) {
            return next();
          }
          syncServerEnv();
          try {
            const hasBody = method === "POST" || method === "PUT" || method === "DELETE";
            const body = hasBody ? await readRequestBody(req, maxBytes) : undefined;
            const headers: Record<string, string> = {};
            if (hasBody) {
              headers["Content-Type"] = "application/json";
            }
            for (const key of [
              "authorization",
              "user-agent",
              "accept-language",
              "origin",
              "referer",
              "x-ai-client-key",
            ] as const) {
              const val = req.headers[key];
              if (typeof val === "string") {
                headers[key] = val;
              }
            }
            if (req.socket?.remoteAddress) {
              headers["x-real-ip"] = req.socket.remoteAddress;
            }
            const reqUrl = req.originalUrl || req.url || route;
            const fullUrl = reqUrl.startsWith("http") ? reqUrl : `http://localhost:5173${reqUrl}`;
            const webReq = new Request(fullUrl, {
              method,
              headers,
              ...(body && body.length > 0 ? { body } : {}),
            });
            const webRes = await handler(webReq);
            res.statusCode = webRes.status;
            res.setHeader("Content-Type", webRes.headers.get("Content-Type") || "application/json");
            res.end(await webRes.text());
          } catch (err) {
            res.statusCode = 500;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ ok: false, error: err instanceof Error ? err.message : "Local API error" }));
          }
        });
      };

      mountApiRoute("/api/ai-cv", { POST: aiCvPost });
      mountApiRoute("/api/track-visit", { POST: trackVisitPost });
      mountApiRoute("/api/verify-qr-password", { POST: verifyQrPasswordPost });
      mountApiRoute("/api/auth-login", { POST: authLoginPost });
      mountApiRoute(
        "/api/admin-qr-domains",
        {
          GET: adminQrDomainsGet,
          POST: adminQrDomainsPost,
          PUT: adminQrDomainsPut,
          DELETE: adminQrDomainsDelete,
        },
        ADMIN_GUIDES_MAX_DEV_BODY_BYTES
      );
      mountApiRoute(
        "/api/admin-guides",
        {
          GET: handleAdminGuidesGet,
          POST: handleAdminGuidesPost,
          PUT: handleAdminGuidesPut,
          DELETE: handleAdminGuidesDelete,
        },
        ADMIN_GUIDES_MAX_DEV_BODY_BYTES
      );
      mountApiRoute("/api/sitemap", { GET: handleSitemapGet });
      mountApiRoute("/api/panduan-seo", { GET: handlePanduanSeoGet });
    },
  };
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return {
    plugins: [react(), tailwindcss(), localApiDevPlugin(env)],
    optimizeDeps: {
      include: [
        "@react-pdf/renderer",
        "qr-code-styling",
        "gsap",
        "gsap/ScrollTrigger",
        "@gsap/react",
        "motion/react",
        "lottie-react",
        "lucide-react",
      ],
    },
    server: {
      host: true, // Listen on all local IPs
    },
  };
});
