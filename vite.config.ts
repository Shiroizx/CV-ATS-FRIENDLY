import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react-swc";
import tailwindcss from "@tailwindcss/vite";
import type { Plugin } from "vite";
import { POST as aiCvPost } from "./api/ai-cv";
import { POST as trackVisitPost } from "./api/track-visit";
import { POST as verifyQrPasswordPost } from "./api/verify-qr-password";
import { POST as authLoginPost } from "./api/auth-login";

const MAX_DEV_BODY_BYTES = 256 * 1024;

function readRequestBody(req: NodeJS.ReadableStream): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    req.on("data", (chunk: Buffer) => {
      totalBytes += chunk.length;
      if (totalBytes > MAX_DEV_BODY_BYTES) {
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
      const mountPostRoute = (
        route: string,
        handler: (request: Request) => Promise<Response>
      ) => {
        server.middlewares.use(route, async (req, res, next) => {
          if (req.method !== "POST") {
            return next();
          }
          syncServerEnv();
          try {
            const body = await readRequestBody(req);
            const headers: Record<string, string> = {
              "Content-Type": "application/json",
            };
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
            const webReq = new Request(`http://localhost:5173${route}`, {
              method: "POST",
              headers,
              body,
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

      mountPostRoute("/api/ai-cv", aiCvPost);
      mountPostRoute("/api/track-visit", trackVisitPost);
      mountPostRoute("/api/verify-qr-password", verifyQrPasswordPost);
      mountPostRoute("/api/auth-login", authLoginPost);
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
