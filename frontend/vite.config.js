import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5173 },
  build: {
    // Default is "assets/", which clashes with our /assets page route on some
    // static hosts (refreshing /assets could hit the folder instead of the app).
    assetsDir: 'static',
  },
});
