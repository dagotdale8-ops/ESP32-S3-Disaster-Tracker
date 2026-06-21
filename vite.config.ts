import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  // Relative base so asset paths work when served from ESP32 SPIFFS at any host
  base: './',
  optimizeDeps: {
    exclude: ['lucide-react'],
  },
});
