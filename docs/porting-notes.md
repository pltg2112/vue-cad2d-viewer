# 接入要点与踩坑记录

记录把 `@mlightcad/cad-viewer` 1.7.3 接入一个独立的 Vite + Vue 3 应用时踩到的坑与对应处理。

## 1. 依赖

`@mlightcad/cad-viewer` 把以下包声明为 peerDependencies，必须由宿主安装（版本对齐 1.7.3 / 1.15.7）：

`@mlightcad/cad-simple-viewer`、`@mlightcad/data-model`、`@mlightcad/three-renderer`、`@mlightcad/pdf-renderer`、
`@mlightcad/cad-pdf-plugin`、`@mlightcad/cad-svg-plugin`、`@mlightcad/cad-html-plugin`、`@mlightcad/mtext-parser`、
`@mlightcad/mtext-renderer`、`@mlightcad/three-viewcube`、`@mlightcad/ui-components`、`element-plus`、`vue-i18n`、
`@vueuse/core`、`lodash-es`、`three@0.172.0`、`vue`。`@mlightcad/cad-agent-plugin` 是可选 peer，未安装时用
`src/shims/cad-agent-plugin/` 的占位模块做 alias（`/register` 导出会显式抛错，库里 catch 后判定插件不可用）。

## 2. 样式与布局的全局副作用

- 库的根容器 `.ml-cad-viewer-container` 是 `position: fixed; inset: 0`（按整页应用设计）。嵌入到普通容器时，
  给外包容器加 `contain: paint`，让它成为 fixed 后代的包含块并裁剪到自身范围，查看器就会铺满自己的容器。
  同时容器必须有确定的高度（`height: 100%` + 父级 flex 撑开）。
- 库打包进来的 CSS 带有一条全局 `body { display: flex }`。如果宿主 `#app` 是 body 的普通子元素，body 变成 flex 容器后
  `#app` 会被收缩成内容宽度（实测 1440 视口下只剩 959px），查看器只能铺到 959px。宿主需要一条更高特异性的覆盖：

  ```css
  html body { display: block; }
  #app { width: 100%; }
  ```

  另外库 CSS 还包含 element-plus 的全量样式与 `html.dark` 变量，宿主若已用自己的 element-plus 主题，注意样式顺序。

## 3. i18n：必须把库语言包并入宿主实例

库组件内部调用 vue-i18n 的 `useI18n()`，解析到的是**应用级实例**（宿主 `app.use` 装上的那个）。
宿主语言包里没有库的 `main.*` / `command.*` 等键时，Ribbon、命令名、对话框会直接显示裸 key 并刷 `[intlify] Not found` 警告。

做法（`src/cad/messages.ts`）：

1. 宿主创建自己的 `createI18n({ legacy: false, ... })`，用 `app.use(i18n)` 安装；
2. 动态加载 `@mlightcad/cad-viewer` 后，读取它导出的 `i18n.global.messages.value`（按 `zh` / `en` / `tr` / `cs` / `ar`），
   用 `hostI18n.global.mergeLocaleMessage(locale, messages)` 合并进去；合并幂等。

## 4. Worker 与 wasm 静态资源

库约定从页面下的 `assets/` 取这些文件，宿主必须提供：

| 文件 | 来源 | 用途 |
| --- | --- | --- |
| `mtext-renderer-worker.js` | `@mlightcad/cad-simple-viewer/dist/` | 多行文字（MText）渲染 |
| `libredwg-parser-worker.js` | `@mlightcad/libredwg-converter/dist/` | DWG 解析（仅 DWG） |
| `libredwg-web.wasm` | `@mlightcad/libredwg-converter/dist/` | 同上；worker 按 `new URL('libredwg-web.wasm', import.meta.url)` 找同目录的 wasm，**必须与 worker 同目录** |

`src/vite-plugin/cadAssets.ts` 做了两件事：dev 服务器用中间件按 `/assets/<name>` 提供，build 时 `closeBundle` 拷到
`<outDir>/assets/`。注册 DWG 转换器时把 worker 地址按 `new URL('assets/...', document.baseURI)` 转成绝对地址，
这样应用部署在子路径下也能找到。

## 5. DWG 转换器的注册

```ts
const manager = AcDbDatabaseConverterManager.instance
manager.register(
  AcDbFileType.DWG,
  new AcDbLibreDwgConverter({
    convertByEntityType: false,
    useWorker: true,
    parserWorkerUrl: new URL(`assets/${LIBREDWG_PARSER_WORKER_FILE}`, document.baseURI).href,
  }),
)
```

`LIBREDWG_PARSER_WORKER_FILE` 从 `@mlightcad/cad-simple-viewer` 导出。注册是幂等的（已有 DWG 转换器直接返回），
并发调用共用一个 Promise，失败后允许重试。参见 `docs/gpl-isolation.md` 的许可说明。

## 6. 字体与打开进度

- 未传 `baseUrl` 时库默认从 `https://cdn.jsdelivr.net/gh/mlightcad/cad-data` 拉字体清单与 SHX/字体文件；内网部署要自建 `cad-data` 静态服务并传 `baseUrl`。
- 打开图纸的进度遮罩（`.ml-ccl-overlay`）默认会等文字字体的延迟任务全部完成才隐藏。无头 Chrome 实测首次打开时，
  几个字体文件（simsun.woff 等合计十几 MB）从 CDN 下载花了 7–9 秒，遮罩约 10 秒后才消失；预缓存/自建字体后可明显缩短。
- `loaded` 事件在查看器组件 `create` 时触发，早于遮罩消失；需要精确等待渲染完成时，以遮罩消失或命令结果为准。

## 7. 极简手写 DXF 与视图缩放

用脚本手写的最小 DXF（只有 HEADER/TABLES/ENTITIES、坐标量级只有 100 左右）能正常解析和渲染，但首次打开时视图没有
"缩放到范围"，画得只有几十像素。把示例图纸坐标放大到真实毫米量级（外框 1200×900）后显示正常；真实 CAD 导出的
DXF/DWG（如 975 单位宽、带完整表与块的图纸）打开即正确铺满。

## 8. 验证方式

- `npm run typecheck`、`npm run build`、`npm run build:lib`；
- 无头 Chrome + SwiftShader 打开构建产物：断言状态 `ready`、画布尺寸、Ribbon/工具栏节点数、遮罩消失，
  并对比 DXF 与 DWG 两轮页面的网络请求来确认 GPL chunk 只在 DWG 时加载。
