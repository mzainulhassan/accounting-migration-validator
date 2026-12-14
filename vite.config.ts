import { defineConfig } from "vitest/config";
import type { Plugin } from "vite";
import react from "@vitejs/plugin-react";

/**
 * Adds a Content-Security-Policy to the production build. `connect-src 'self'` means the page
 * cannot send data to any other site, which backs up the "your file is never uploaded" promise.
 * Skipped in dev because the dev server needs inline scripts.
 */
function csp(): Plugin {
  const policy = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "worker-src 'self' blob:",
    "connect-src 'self'",
    "form-action 'none'",
    "base-uri 'none'",
  ].join("; ");
  return {
    name: "csp",
    apply: "build",
    transformIndexHtml: (html) =>
      html.replace("<head>", `<head>\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`),
  };
}

// base "./" lets the built site work on GitHub Pages or any sub-path.
export default defineConfig({
  base: "./",
  build: { assetsInlineLimit: 0 }, // keep fonts as files so the CSP can stay "self" only
  plugins: [react(), csp()],
  test: { environment: "node", include: ["tests/**/*.test.ts"] },
});
