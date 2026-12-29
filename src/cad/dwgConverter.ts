/**
 * DWG 解析器注册 —— GPL-3.0 隔离边界。
 *
 * @mlightcad/cad-viewer 1.7.3 起不再内置任何 DWG 解析器：
 * - .dxf 由 @mlightcad/data-model 内置的解析器处理（MIT），不需要注册任何东西；
 * - .dwg 必须由宿主注册一个转换器。这里用的是 @mlightcad/libredwg-converter 3.15.7
 *   及其依赖 @mlightcad/libredwg-web（GPL-3.0）。
 *
 * 隔离做法：
 * 1. 本文件只在打开 .dwg 时被动态 import（见 loader.ts），dxf-only 的使用方不会加载它；
 * 2. libredwg-converter / libredwg-web 只在本文件里动态 import，构建时由 manualChunks
 *    单独打成 libredwg-gpl chunk（见 vite.config.ts），与主包和 MIT 查看器代码分开；
 * 3. 解析在 Web Worker 中执行：worker 脚本与 wasm 由 cadViewerAssets 插件按 /assets/
 *    提供（worker 内部按自身 URL 找同目录的 libredwg-web.wasm，所以两个文件必须放在一起）。
 *
 * 许可提示：分发包含本模块的产物时，请同时遵守 GPL-3.0 的义务，见 docs/gpl-isolation.md。
 */
import type { AcDbDatabaseConverterManager as ConverterManagerType } from '@mlightcad/data-model'

let pending: Promise<void> | null = null

/** 幂等注册 DWG 转换器；并发调用共用同一个 Promise，失败后允许重试 */
export function ensureDwgConverter(): Promise<void> {
  pending ??= register().catch((err) => {
    pending = null
    throw err
  })
  return pending
}

async function register(): Promise<void> {
  const [dataModel, simpleViewer, libredwg] = await Promise.all([
    import('@mlightcad/data-model'),
    import('@mlightcad/cad-simple-viewer'),
    import('@mlightcad/libredwg-converter'),
  ])

  const manager = dataModel.AcDbDatabaseConverterManager.instance as ConverterManagerType | undefined
  if (!manager) throw new Error('AcDbDatabaseConverterManager 不可用，无法注册 DWG 解析器')
  if (manager.get(dataModel.AcDbFileType.DWG)) return

  const workerUrl = new URL(
    `assets/${simpleViewer.LIBREDWG_PARSER_WORKER_FILE}`,
    document.baseURI,
  ).href

  manager.register(
    dataModel.AcDbFileType.DWG,
    new libredwg.AcDbLibreDwgConverter({
      convertByEntityType: false,
      useWorker: true,
      parserWorkerUrl: workerUrl,
    }),
  )
}
