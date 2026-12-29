import { copyFileSync, createReadStream, existsSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import type { Plugin, ResolvedConfig } from 'vite'

/**
 * 二维查看器的运行期静态资源插件。
 *
 * @mlightcad 查看器把两个 Worker 以及一个 wasm 当成宿主提供的静态资源，路径约定为页面下的 `assets/`：
 *
 * 1. `mtext-renderer-worker.js`（来自 @mlightcad/cad-simple-viewer/dist）：
 *    多行文字（MText）渲染 worker，查看器在需要排文字时按 `./assets/` 相对路径加载；
 * 2. `libredwg-parser-worker.js` + `libredwg-web.wasm`（来自 @mlightcad/libredwg-converter/dist）：
 *    仅 DWG 用到。worker 内部按 `new URL('libredwg-web.wasm', import.meta.url)` 找同目录的 wasm，
 *    所以这两个文件必须落在同一个目录下。
 *
 * 插件做两件事：
 * - dev：`configureServer` 中间件按 /assets/<文件名> 直接提供这些文件；
 * - build：`closeBundle` 时把它们拷到 `<outDir>/assets/`。
 *
 * 页面不在站点根目录时，宿主给查看器传入绝对地址（默认用 `new URL('assets/...', document.baseURI)` 解析），
 * 因此这里只保证文件落在 outDir 的 assets/ 下即可。
 */
export interface CadAssetsOptions {
  /** 输出到 outDir 下的子目录，默认 'assets' */
  assetsDir?: string
}

interface AssetEntry {
  name: string
  file: string
  type: string
}

function resolveDistDir(pkg: string): string {
  const require = createRequire(import.meta.url)
  return path.dirname(require.resolve(pkg))
}

export function cadViewerAssets(options: CadAssetsOptions = {}): Plugin {
  const assetsDir = options.assetsDir ?? 'assets'
  let outDir = 'dist'

  function listAssets(): AssetEntry[] {
    const simpleViewerDist = resolveDistDir('@mlightcad/cad-simple-viewer')
    const libredwgDist = resolveDistDir('@mlightcad/libredwg-converter')
    return [
      {
        name: 'mtext-renderer-worker.js',
        file: path.join(simpleViewerDist, 'mtext-renderer-worker.js'),
        type: 'text/javascript',
      },
      {
        name: 'libredwg-parser-worker.js',
        file: path.join(libredwgDist, 'libredwg-parser-worker.js'),
        type: 'text/javascript',
      },
      {
        name: 'libredwg-web.wasm',
        file: path.join(libredwgDist, 'libredwg-web.wasm'),
        type: 'application/wasm',
      },
    ]
  }

  return {
    name: 'cad2d-viewer:assets',

    configResolved(config: ResolvedConfig) {
      outDir = path.resolve(config.root, config.build.outDir)
    },

    configureServer(server) {
      const assets = new Map(listAssets().map((entry) => [`/${assetsDir}/${entry.name}`, entry]))
      server.middlewares.use((req, res, next) => {
        const entry = assets.get((req.url ?? '').split('?')[0])
        if (!entry) return next()
        if (!existsSync(entry.file)) {
          res.statusCode = 404
          res.end(`missing asset: ${entry.name}`)
          return
        }
        res.setHeader('Content-Type', entry.type)
        createReadStream(entry.file).pipe(res)
      })
    },

    closeBundle() {
      const targetDir = path.join(outDir, assetsDir)
      mkdirSync(targetDir, { recursive: true })
      for (const entry of listAssets()) {
        if (!existsSync(entry.file)) {
          throw new Error(`[cad2d-viewer] 找不到资源文件：${entry.file}`)
        }
        copyFileSync(entry.file, path.join(targetDir, entry.name))
      }
    },
  }
}
