import { defineConfig } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";

export default defineConfig({
  plugins: [svelte()],
  // tunnels ngrok (test sur tablette) : n'importe quel compte, gratuit ou non
  server: { allowedHosts: [".ngrok-free.dev", ".ngrok-free.app", ".ngrok.app"] },
});
