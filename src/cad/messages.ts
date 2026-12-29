import { createI18n } from 'vue-i18n'

export type ViewerLocale = 'en' | 'zh' | 'tr' | 'cs' | 'ar'

/**
 * 宿主 i18n 实例。
 *
 * @mlightcad/cad-viewer 的组件内部调用 vue-i18n 的 useI18n()，解析到的是应用级实例
 * （也就是这里 app.use 装上的宿主实例）。如果宿主语言包里没有库的 main.* / command.* 等键，
 * ribbon、命令名、对话框会直接显示裸 key，并向控制台刷 intlify 警告。
 * 所以查看器运行时加载后，必须把库的语言包并入这里（见 mergeCadViewerMessages）。
 */
export const i18n = createI18n({
  legacy: false,
  locale: 'zh',
  fallbackLocale: 'en',
  messages: {
    en: {},
    zh: {},
  },
})

const HOST_TO_LIB: Record<string, ViewerLocale> = {
  en: 'en',
  zh: 'zh',
  tr: 'tr',
  cs: 'cs',
  ar: 'ar',
}

interface LibI18nLike {
  global?: { messages?: { value?: Record<string, Record<string, unknown>> } }
}

/** 把 @mlightcad/cad-viewer 导出的 i18n 语言包并入宿主 i18n；幂等，可重复调用 */
export function mergeCadViewerMessages(libI18n: unknown): void {
  const source = (libI18n as LibI18nLike | null)?.global?.messages?.value
  if (!source) return

  for (const [hostLocale, libLocale] of Object.entries(HOST_TO_LIB)) {
    const messages = source[libLocale]
    if (messages) {
      // vue-i18n 的 LocaleMessages 类型与库导出的 Record 结构不完全对齐，这里按运行时结构合并
      i18n.global.mergeLocaleMessage(hostLocale, messages as never)
    }
  }
}

export function setViewerLocale(locale: ViewerLocale): void {
  // 宿主默认只声明 en / zh 两套消息，其他语言的库语言包同样已并入，这里放宽类型
  (i18n.global.locale as { value: string }).value = locale
}
