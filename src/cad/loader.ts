import type { Component } from 'vue'
import { mergeCadViewerMessages } from './messages'
import { ensureDwgConverter } from './dwgConverter'
import type { CadFormat } from '../utils/format'

export interface ViewerRuntimeOptions {
  /** 是否显示顶部 Ribbon 工具栏（默认 true；只读看图可关掉） */
  showRibbon?: boolean
  /** 是否显示命令行（默认 false） */
  showCommandLine?: boolean
  /** 是否显示性能统计（默认 false） */
  showStats?: boolean
}

export class ViewerUnavailableError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ViewerUnavailableError'
  }
}

let viewerPromise: Promise<Component> | null = null

async function importViewer(): Promise<Component> {
  const mod = await import('@mlightcad/cad-viewer')
  if (!mod.MlCadViewer) {
    throw new ViewerUnavailableError('@mlightcad/cad-viewer 未导出 MlCadViewer 组件')
  }
  // 库组件走 useI18n() 取宿主实例的文案：不合并语言包会显示裸 key
  mergeCadViewerMessages(mod.i18n)
  return mod.MlCadViewer as unknown as Component
}

/**
 * 按需加载二维查看器：
 * - .dwg 先注册 LibreDWG 转换器（GPL-3.0 独立 chunk，只有 DWG 会加载）
 * - 再动态导入 @mlightcad/cad-viewer（大包，独立 chunk）
 * - 应用界面设置（AcApSettingManager 是全局单例，每次加载都按当前 props 覆盖）
 */
export async function loadCadViewer(
  format: CadFormat,
  options: ViewerRuntimeOptions = {},
): Promise<Component> {
  if (format === 'dwg') {
    await ensureDwgConverter()
  }

  if (!viewerPromise) {
    viewerPromise = importViewer().catch((err) => {
      viewerPromise = null
      throw err
    })
  }
  const component = await viewerPromise

  const { AcApSettingManager } = await import('@mlightcad/cad-simple-viewer')
  const settings = AcApSettingManager.instance
  if (settings) {
    settings.isShowRibbon = options.showRibbon ?? true
    settings.isShowCommandLine = options.showCommandLine ?? false
    settings.isShowStats = options.showStats ?? false
  }

  return component
}
