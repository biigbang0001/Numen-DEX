import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  envDir: '..',
  plugins: [react()],
  build: {
    license: { fileName: 'THIRD-PARTY-LICENSES.txt' },
    rolldownOptions: {
      output: {
        assetFileNames(asset) {
          return asset.names.includes('LICENSE') ? 'LICENSE.txt' : 'assets/[name]-[hash][extname]'
        },
      },
    },
  },
})
