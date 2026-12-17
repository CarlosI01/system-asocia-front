import { fileURLToPath, URL } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  server: {
    // 0.0.0.0 expone el servidor en todas las interfaces para abrirlo desde el
    // móvil usando la IP privada del PC (http://192.168.x.x:5173).
    host: '0.0.0.0',
    // strictPort evita que Vite salte a 5174 (el backend solo autoriza CORS
    // desde los puertos 5173 y 5174).
    port: 5173,
    strictPort: true,
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})
