import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5174,
    // In development the API runs separately; in production Express serves the built client.
    proxy: { '/api': 'http://localhost:4001' },
  },
});
