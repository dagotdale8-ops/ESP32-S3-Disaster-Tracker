import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { api } from './server/gateway.ts';

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'tracker-api',
      configureServer(server) {
        server.middlewares.use(api());
      },
    },
  ],
  base: './',
});
