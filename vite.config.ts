import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react-swc";
import tailwindcss from "@tailwindcss/vite";
import type { Plugin } from "vite";
import { POST as aiCvPost } from "./api/ai-cv";
import { POST as trackVisitPost } from "./api/track-visit";

function readRequestBody(req: NodeJS.ReadableStream): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => chunks.push(chunk));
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
    ]) {
      if (env[key] && !process.env[key]) {
        process.env[key] = env[key];
      }
    }
  };

  return {
    name: "local-api-dev",
    configureServer(server) {
      server.middlewares.use("/api/ai-cv", async (req, res, next) => {
        if (req.method !== "POST") {
          return next();
        }
        syncServerEnv();
        try {
          const body = await readRequestBody(req);
          const headers: Record<string, string> = {
            "Content-Type": "application/json",
          };
          const authHeader = req.headers.authorization;
          if (typeof authHeader === "string") {
            headers.authorization = authHeader;
          }
          const clientKeyHeader = req.headers["x-ai-client-key"];
          if (typeof clientKeyHeader === "string") {
            headers["x-ai-client-key"] = clientKeyHeader;
          }
          const forwarded = req.headers["x-forwarded-for"] || req.socket?.remoteAddress;
          if (typeof forwarded === "string") {
            headers["x-forwarded-for"] = forwarded;
          }
          const webReq = new Request("http://localhost:5173/api/ai-cv", {
            method: "POST",
            headers,
            body,
          });
          const webRes = await aiCvPost(webReq);
          res.statusCode = webRes.status;
          res.setHeader("Content-Type", webRes.headers.get("Content-Type") || "application/json");
          res.end(await webRes.text());
        } catch (err) {
          res.statusCode = 500;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify({ error: err instanceof Error ? err.message : "Local API error" }));
        }
      });

      server.middlewares.use("/api/track-visit", async (req, res, next) => {
        if (req.method !== "POST") {
          return next();
        }
        try {
          const body = await readRequestBody(req);
          const headers: Record<string, string> = {
            "Content-Type": "application/json",
          };
          for (const key of ["authorization", "user-agent", "accept-language", "x-forwarded-for"] as const) {
            const val = req.headers[key];
            if (typeof val === "string") {
              headers[key] = val;
            }
          }
          if (!headers["x-forwarded-for"] && req.socket?.remoteAddress) {
            headers["x-forwarded-for"] = req.socket.remoteAddress;
          }
          const webReq = new Request("http://localhost:5173/api/track-visit", {
            method: "POST",
            headers,
            body,
          });
          const webRes = await trackVisitPost(webReq);
          res.statusCode = webRes.status;
          res.setHeader("Content-Type", webRes.headers.get("Content-Type") || "application/json");
          res.end(await webRes.text());
        } catch (err) {
          res.statusCode = 500;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify({ ok: false, fallbackRpc: true, error: err instanceof Error ? err.message : "Local API error" }));
        }
      });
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
