# GPL-3.0 隔离说明

## 涉及的组件

| 包 | 许可 | 作用 | 何时加载 |
| --- | --- | --- | --- |
| `@mlightcad/cad-viewer` / `cad-simple-viewer` / `data-model` / `three-renderer` 等 | MIT | 查看器、渲染、界面、DXF 内置解析器 | 打开 `.dxf` 或 `.dwg` 都加载 |
| `@mlightcad/libredwg-converter` + `@mlightcad/libredwg-web` | **GPL-3.0** | DWG → DXF/中间表示的转换器（含 wasm） | **只有打开 `.dwg` 时** |

`@mlightcad/cad-viewer` 1.7.3 起不再内置 DWG 解析器，由宿主自行注册转换器；DXF 由 `data-model` 内置解析器处理。

## 代码边界

```
Cad2dViewer.vue
  └─ loadCadViewer(format)               src/cad/loader.ts
       ├─ format === 'dwg' → ensureDwgConverter()     src/cad/dwgConverter.ts   ← 唯一引用 LibreDWG 的文件
       │                        └─ 动态 import('@mlightcad/libredwg-converter')  ← 只有这里出现 GPL 包
       └─ 动态 import('@mlightcad/cad-viewer')        MIT 查看器
```

- `dwgConverter.ts` 里对 LibreDWG 的全部引用都是动态 `import()`，且只在 `format === 'dwg'` 时调用；
- 不用 `manualChunks` 强行指定 chunk：Rollup 会自然把 `libredwg-converter` 拆成一个只被主 chunk 的 DWG 分支动态引用的 chunk；
  实测曾试过 `manualChunks` 把 `libredwg-*` 归组，结果 Rollup 把共享的 `data-model` 等 MIT 模块也并进了该组，
  导致 MIT 查看器 chunk 静态 import GPL chunk —— 已放弃该写法，并靠下面的方法验证。

## 如何验证隔离没有被破坏

构建后检查 `dist/assets` 的模块依赖：

```bash
# 找到含 LibreDWG 标记的 chunk（文件名是哈希，按内容识别）
grep -l "LibreDwg" dist/assets/*.js
# 确认没有任何其他 chunk 静态 import 它
grep -l 'from"\./<那个 chunk 文件名>' dist/assets/*.js
```

运行期验证（无头 Chrome 观察网络请求）：

- 只打开 DXF：请求列表里**不应出现** `lib-*.js`、`libredwg-parser-worker.js`、`libredwg-web.wasm`；
- 打开 DWG：才会出现上述文件。

本仓库实测（2026-12-29）：DXF 路径只请求了 `cad-viewer` / `cad-simple-viewer` / `AcDbDxfEntityFactory` /
`AcDbPolygonMesh` / `AcDbPatSvgRenderer` / `register` 等 MIT chunk；DWG 路径才额外请求 `lib-Dg4dVi7a.js`（libredwg-converter）
与两个 worker/wasm 资源。

## 只做 DXF 预览的宿主

不需要 DWG 时，删除 `src/cad/dwgConverter.ts` 以及 `src/cad/loader.ts` 中的 `ensureDwgConverter` 导入与调用即可；
`src/index.ts` 里也不再导出它。构建产物中不会再出现任何 `libredwg-*` 代码。

## 分发时的义务

只要产物里包含 `libredwg-gpl` chunk 或 `libredwg-parser-worker.js` / `libredwg-web.wasm`，整体分发就需要遵守 GPL-3.0：
随附 GPL-3.0 许可文本与对应源码获取方式（`@mlightcad/libredwg-converter@3.15.7`、`@mlightcad/libredwg-web@0.8.0` 的 npm 包源码）。
隔离成独立 chunk 并不改变 GPL 对"包含该代码的产物"的约束，只是让 DXF-only 使用方可以不引入它。
