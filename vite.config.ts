import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { cadViewerAssets } from './src/vite-plugin/cadAssets'

// playground 开发 / 构建配置
export default defineConfig({
  root: 'playground',
  plugins: [vue(), cadViewerAssets()],
  resolve: {
    alias: [
      // 可选 peer 依赖 @mlightcad/cad-agent-plugin 的占位（不装它时避免预构建产生无法解析的裸 import）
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
      { find: '@', replacement: fileURLToPath(new URL('./src', import.meta.url)) },
    ],
  },
  // GPL 隔离不靠 manualChunks：libredwg-* 只被 src/cad/dwgConverter.ts 里对 .dwg 的动态 import 引用，
  // Rollup 会自然把它单独拆成一个仅 DWG 路径可达的 chunk；硬写 manualChunks 反而会把共享的
  // data-model / cad-simple-viewer 并进该 chunk，导致 MIT 查看器 chunk 静态依赖 GPL chunk。
  server: {
    port: 5174,
  },
  preview: {
    port: 4174,
  },
})
