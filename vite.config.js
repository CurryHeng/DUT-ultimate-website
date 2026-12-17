import { fileURLToPath, URL } from "node:url";
import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => ({
  resolve: {
    alias: loadEnv(mode, process.cwd(), "VITE_").VITE_FRISBEE_API
      ? { "./cloudbase.js": fileURLToPath(new URL("./frisbee-client.js", import.meta.url)) }
      : {},
  },
  server: {
    port: 5173,
  },
  preview: {
    port: 4173,
  },
  build: {
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL("./index.html", import.meta.url)),
        admin: fileURLToPath(new URL("./admin.html", import.meta.url)),
        photos: fileURLToPath(new URL("./photos.html", import.meta.url)),
        debut: fileURLToPath(new URL("./debut.html", import.meta.url)),
        recruit: fileURLToPath(new URL("./recruit.html", import.meta.url)),
        qrcodes: fileURLToPath(new URL("./qrcodes.html", import.meta.url)),
      },
    },
  },
}));
