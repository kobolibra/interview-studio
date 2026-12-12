import{defineConfig}from'vite';import react from'@vitejs/plugin-react';
export default defineConfig({plugins:[react()],build:{rollupOptions:{output:{manualChunks(id){if(id.includes('@google/genai'))return 'google-genai';if(id.includes('/dexie/')||id.includes('/zod/'))return 'local-data';}}}}});
