import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/* 개발할 때는 /api 요청을 backend 서버(8787)로 넘긴다.
   서버는 다른 주소에서 온 요청을 막으므로, 넘길 때 origin 머리글을 지운다. */
export default defineConfig({
  plugins: [react()],
  base: './',
  /* 조금 오래된 휴대폰과 앱 안 브라우저에서도 읽을 수 있는 문법으로 만든다 */
  build: { target: ['chrome92', 'safari15.4'] },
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
