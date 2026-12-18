import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// The site is served from https://mattiassjobergconsidse.github.io/brew/
export default defineConfig({
  base: "/brew/",
  plugins: [react(), tailwindcss()],
  server: { port: 5173 },
  preview: { port: 4173 },
});
