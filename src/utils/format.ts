export type CadFormat = 'dwg' | 'dxf' | 'unsupported'

export const SUPPORTED_CAD_FORMATS = ['dwg', 'dxf'] as const

/** 按扩展名（不区分大小写）识别图纸格式；不认识返回 unsupported */
export function detectCadFormat(fileName: string): CadFormat {
  const ext = extensionOf(fileName)
  if (ext === 'dwg' || ext === 'dxf') return ext
  return 'unsupported'
}

export function isSupportedCadFile(fileName: string): boolean {
  return detectCadFormat(fileName) !== 'unsupported'
}

/** 不支持格式时的降级提示文案 */
export function unsupportedCadFormatTip(fileName: string): string {
  const ext = extensionOf(fileName)
  return ext
    ? `暂不支持预览 .${ext} 文件，当前支持 .dwg / .dxf`
    : '无法识别文件格式，当前支持 .dwg / .dxf'
}

function extensionOf(fileName: string): string {
  const name = String(fileName ?? '')
  const slash = Math.max(name.lastIndexOf('/'), name.lastIndexOf('\\'))
  const base = name.slice(slash + 1)
  const dot = base.lastIndexOf('.')
  if (dot <= 0 || dot === base.length - 1) return ''
  return base.slice(dot + 1).toLowerCase()
}
