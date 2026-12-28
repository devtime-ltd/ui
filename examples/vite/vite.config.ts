import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig(({ command }) => ({
  plugins: [react()],
  resolve: { alias: { "react-native": "react-native-web" } },
  ssr: {
    noExternal: command === "build" ? true : ["react-native-web"],
    optimizeDeps: { include: ["react-native-web"] },
  },
}));
