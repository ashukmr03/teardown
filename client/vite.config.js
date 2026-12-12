import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
// Dev: proxy /api to Express so cookies stay same-origin.
export default defineConfig({ plugins: [react()], server: { port: 5173, proxy: { "/api": "http://localhost:5000" } } });
