import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { cadViewerAssets } from './src/vite-plugin/cadAssets'

// 作为组件库打包：Vue 外置；@mlightcad 查看器与 LibreDWG 转换器靠动态 import 自动拆成独立 chunk
export default defineConfig({
  plugins: [vue(), cadViewerAssets()],
  resolve: {
    alias: [
      {
        find: /^@mlightcad\/cad-agent-plugin$/,
        replacement: fileURLToPath(new URL('./src/shims/cad-agent-plugin/index.js', import.meta.url)),
      },
      {
        find: /^@mlightcad\/cad-agent-plugin\/register$/,
        replacement: fileURLToPath(new URL('./src/shims/cad-agent-plugin/register.js', import.meta.url)),
      },
      {
        find: /^@mlightcad\/cad-agent-plugin\/style\.css$/,
        replacement: fileURLToPath(new URL('./src/shims/cad-agent-plugin/style.css', import.meta.url)),
      },
    ],
  },
  build: {
    lib: {
      entry: fileURLToPath(new URL('./src/index.ts', import.meta.url)),
      name: 'VueCad2dViewer',
      formats: ['es'],
      fileName: 'vue-cad2d-viewer',
    },
    rollupOptions: {
      external: ['vue', 'vue-i18n'],
    },
  },
})
