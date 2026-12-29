import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/* 개발할 때는 /api 요청을 backend 서버(8787)로 넘긴다.
   서버는 다른 주소에서 온 요청을 막으므로, 넘길 때 origin 머리글을 지운다. */
export default defineConfig({
  plugins: [react()],
  base: './',
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: process.env.API_TARGET || 'http://localhost:8787',
        configure: proxy => proxy.on('proxyReq', req => req.removeHeader('origin'))
      }
    }
  }
});
