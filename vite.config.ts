import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import tailwindcss from "@tailwindcss/vite";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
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
});
