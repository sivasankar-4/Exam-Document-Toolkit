import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ command, mode }) => {
  if (command === 'build' && mode === 'production') {
    const value = loadEnv(mode, '.', 'VITE_').VITE_API_BASE_URL?.trim();
    if (!value) throw new Error('VITE_API_BASE_URL must be set for production builds.');
    let url: URL;
    try { url = new URL(value); } catch { throw new Error('VITE_API_BASE_URL is not a valid URL.'); }
    if (url.protocol !== 'https:') throw new Error('VITE_API_BASE_URL must use HTTPS in production.');
    if (url.username || url.password) throw new Error('VITE_API_BASE_URL must not contain credentials.');
    if (url.search || url.hash) throw new Error('VITE_API_BASE_URL must not contain a query string or fragment.');
    if (url.pathname.replace(/\/+$/, '') !== '/api') throw new Error('VITE_API_BASE_URL pathname must be exactly /api.');
  }
  return {
  plugins: [react()],
  server: {
    port: 5173,
    host: true,
  },
  };
});
