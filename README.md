# vue-cad2d-viewer

把开源二维 CAD 查看器 **mlightcad**（MIT，`@mlightcad/cad-viewer` 1.7.3）封装成 **Vue 3 组件**：
DXF 走内置解析器，DWG 仅在打开时按需注册 **LibreDWG 转换器（GPL-3.0）**，并与主包、MIT 查看器代码分 chunk 隔离。

![法兰盘示例 DXF 在 playground 中的渲染效果](docs/screenshots/flange-sample-dxf.png)

## 它解决什么问题

| 问题 | 处理 | 位置 |
| --- | --- | --- |
| 查看器是 ~1.3MB 的大包，不该进首屏 | 动态 `import('@mlightcad/cad-viewer')`，单独 chunk 按需加载 | `src/cad/loader.ts` |
| 1.7.3 起不再内置 DWG 解析器，`@mlightcad/libredwg-converter` 又是 **GPL-3.0** | 只在打开 `.dwg` 时动态注册 LibreDWG 转换器，产物里是仅 DWG 路径可达的独立 chunk；DXF 全程不加载它 | `src/cad/dwgConverter.ts`、`docs/gpl-isolation.md` |
| 两个 Worker + wasm 要由宿主按 `/assets/` 提供，且 worker 与 wasm 必须同目录 | Vite 插件：dev 中间件按路径提供，build 时拷进 `<outDir>/assets/` | `src/vite-plugin/cadAssets.ts` |
| 库组件走 `useI18n()` 取宿主实例文案，不合并语言包会显示裸 key | 动态加载查看器后把库语言包并入宿主 i18n 实例 | `src/cad/messages.ts` |
| 可选 peer 依赖 `cad-agent-plugin` 未安装时预构建报裸 import | 用不依赖 vue 的占位模块做 alias | `src/shims/cad-agent-plugin/` |
| 库根容器 `position: fixed` 会盖满整页；库样式带 `body{display:flex}` 会收缩 `#app` | 封装容器 `contain: paint`；文档给出 `html body{display:block}` 覆盖写法 | `src/components/Cad2dViewer.vue`、`docs/porting-notes.md` |
| 不支持格式 / 加载失败 / 慢加载覆盖新结果 | 状态机 `idle → loading → ready \| unsupported \| error`，自增加载序号防竞态 | `src/components/Cad2dViewer.vue` |

## 快速开始

```bash
git clone https://github.com/pltg2112/vue-cad2d-viewer.git
cd vue-cad2d-viewer
npm install
npm run dev        # playground: http://127.0.0.1:5174，自动加载 flange-sample.dxf
```

playground 可切换示例 DXF 或选择本地 `.dwg` / `.dxf` 文件（DWG 需要你自己准备一个图纸文件）。

```bash
npm run typecheck  # vue-tsc
npm run build      # 构建 playground -> playground/dist
npm run preview    # 预览构建产物（http://127.0.0.1:4174）
npm run build:lib  # 作为组件库打包（vue / vue-i18n 外置）
npm run gen-sample # 重新生成示例 DXF
```

## 实测

- `npm run typecheck`、`npm run build`、`npm run build:lib`：通过
- 无头 Chrome（SwiftShader 软件 WebGL）打开构建产物 playground：
  - `flange-sample.dxf` → `ready`，查看器铺满 1440×853 容器，画布 1440×700，Ribbon 62 个项、竖排工具栏 14 个项
  - 上传本地 `水瓶.dwg`（252KB）→ `ready`，画布 1440×700（经 LibreDWG Worker 解析）
- **GPL 隔离实测**（对比两轮页面的网络请求）：
  - 只打开 DXF：请求列表只有 MIT 查看器相关 chunk，**没有** `lib-*.js`（libredwg-converter）、`libredwg-parser-worker.js`、`libredwg-web.wasm`
  - 打开 DWG：才额外请求 `lib-Dg4dVi7a.js` + `libredwg-parser-worker.js` + `libredwg-web.wasm`
- 截图见 `docs/screenshots/`

## 使用

```vue
<script setup lang="ts">
import { Cad2dViewer } from 'vue-cad2d-viewer'
</script>

<template>
  <Cad2dViewer
    :file="file"                <!-- File 对象；或传 src + fileName -->
    theme="light"
    locale="zh"
    :show-ribbon="true"
    @loaded="onLoaded"
    @create="(viewer) => (viewerRef = viewer)"
    @error="(message) => showError(message)"
    @unsupported="(name) => showTip(name)"
  />
</template>
```

宿主入口要安装本包导出的 i18n 实例（查看器文案并入这里）：

```ts
import { createApp } from 'vue'
import { i18n } from 'vue-cad2d-viewer'
import App from './App.vue'

createApp(App).use(i18n).mount('#app')
```

Vite 配置启用静态资源插件：

```ts
import { cadViewerAssets } from 'vue-cad2d-viewer/vite'

export default {
  plugins: [vue(), cadViewerAssets()],
}
```

### Props

| Prop | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| `file` | `File` | - | 本地文件对象（优先级最高） |
| `src` | `string \| ArrayBuffer \| Uint8Array` | - | 或文件来源；URL / 字节流 |
| `fileName` | `string` | - | 用 `src` 时必填，用于识别 `.dwg` / `.dxf` |
| `theme` | `'light' \| 'dark'` | `'light'` | 初始主题 |
| `locale` | `'en' \| 'zh'` | `'zh'` | 界面语言 |
| `showRibbon` | `boolean` | `true` | 是否显示顶部 Ribbon 工具栏 |
| `showCommandLine` | `boolean` | `false` | 是否显示命令行 |
| `showStats` | `boolean` | `false` | 是否显示性能统计 |
| `disableExport` | `boolean` | `false` | 关闭导出命令与导出子菜单 |
| `baseUrl` | `string` | 库默认 CDN | 字体 / 模板资源基地址；内网部署指向自建 `cad-data` 静态服务 |

事件：`loaded`、`create(viewer)`、`destroy`、`error(message)`、`unsupported(fileName)`。

### 字体与离线部署

查看器默认从 `https://cdn.jsdelivr.net/gh/mlightcad/cad-data` 拉取字体与模板（库的 `baseUrl` 默认值）。
内网/离线部署时把 `cad-data` 放到自己的静态服务，并给组件传 `baseUrl`（已透传到库的 `MlCadViewer`）。
首次打开图纸时，打开进度遮罩会等文字字体的延迟任务完成才消失——字体走 CDN 时首屏可能要等数秒。

## GPL-3.0 隔离（DWG 转换器）

`@mlightcad/libredwg-converter` 及其依赖 `@mlightcad/libredwg-web` 是 **GPL-3.0**；查看器本体（`cad-viewer`、
`cad-simple-viewer`、`data-model` 等）是 MIT。本仓库的处理：

- `.dxf` 由 `data-model` 内置解析器处理，**不加载任何 LibreDWG 代码**；
- `.dwg` 先 `await ensureDwgConverter()`：在 `src/cad/dwgConverter.ts` 里动态 import LibreDWG 并注册，再加载查看器；
- 构建产物里 LibreDWG 是独立 chunk，只被主 chunk 的 DWG 分支动态引用，MIT 查看器 chunk 不静态依赖它（见 `docs/gpl-isolation.md`）。

分发含 DWG 功能的产物时需履行 GPL-3.0 义务；只要 DXF 的宿主可删掉 `src/cad/dwgConverter.ts` 及
`loader.ts` 中对它的调用，产物里就不会打包任何 GPL 代码。

## 目录

```
src/
  index.ts                         导出组件、格式工具、i18n、loader
  components/Cad2dViewer.vue       Vue 封装：格式门控、状态机、按需加载、竞态防护
  cad/loader.ts                    动态加载查看器、合并语言包、应用界面设置
  cad/dwgConverter.ts              仅 DWG 路径：动态注册 LibreDWG 转换器（GPL 隔离边界）
  cad/messages.ts                  宿主 i18n 实例 + 库语言包合并
  utils/format.ts                  .dwg / .dxf 识别与降级提示
  vite-plugin/cadAssets.ts         Worker / wasm 静态资源：dev 中间件 + build 拷贝
  shims/cad-agent-plugin/          可选 peer 依赖的占位实现
playground/                        playground：示例 DXF + 本地文件选择
playground/public/samples/         flange-sample.dxf（由 scripts/gen-sample-dxf.mjs 生成）
scripts/gen-sample-dxf.mjs         生成示例 DXF（纯 ASCII R12）
docs/porting-notes.md              接入要点与踩坑记录
docs/gpl-isolation.md              GPL 隔离做法与验证方法
docs/screenshots/                  无头 Chrome 实测截图
```

## 许可

本仓库封装层代码为 [MIT](LICENSE)。第三方依赖：`@mlightcad/*` 为 MIT（`@mlightcad/libredwg-converter` /
`@mlightcad/libredwg-web` 为 GPL-3.0）、`element-plus` MIT、`three` MIT、`vue-i18n` MIT。分发时请保留各依赖的许可声明。
