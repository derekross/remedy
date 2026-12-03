import path from "node:path";

import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { loadEnv, type Plugin } from "vite";
import { defineConfig } from "vitest/config";

/**
 * Everything named VITE_* is bundled into the public app. Refuse to start or
 * build if one looks like a secret, so an AI key can never ship to browsers.
 * Secrets belong in checker/.env, read only by the checker service.
 */
function noSecretsInBundle(): Plugin {
  const secretName = /KEY|SECRET|TOKEN|NSEC|PASSWORD|PRIVATE/i;
  const allowedNames = new Set(["VITE_REMEDY_CHECKER_PUBKEYS"]);
  const secretValue = /^(sk-|sk_|nsec1|xox[bp]-|ghp_|github_pat_|AIza)|-----BEGIN/;
  return {
    name: "remedy-no-secrets-in-bundle",
    config(_, { mode }) {
      const env = loadEnv(mode, process.cwd(), "VITE_");
      const bad = Object.entries(env).filter(
        ([name, value]) => (secretName.test(name) && !allowedNames.has(name)) || secretValue.test(value.trim()),
      );
      if (bad.length > 0) {
        throw new Error(
          `Refusing to bundle secret-looking env vars: ${bad.map(([n]) => n).join(", ")}. ` +
            "Anything named VITE_* is public. Put AI keys and nsecs in checker/.env instead.",
        );
      }
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig(() => ({
  server: {
    host: "::",
    port: 8080,
  },
  plugins: [
    noSecretsInBundle(),
    react(),
    tailwindcss(),
  ],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    exclude: [
      '**/node_modules/**',
      '**/dist/**',
      '**/{vite,eslint}.config.*',
      '.agents/**',
    ],
    env: {
      DEBUG_PRINT_LIMIT: '0', // Suppress DOM output that exceeds AI context windows
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
}));