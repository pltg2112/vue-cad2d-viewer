/**
 * @mlightcad/cad-agent-plugin/register 的占位实现。
 * cad-viewer 的注册流程是 try { ... } catch {}：这里显式抛错，让它判定 agent 插件不可用
 * （features.agentPlugin 保持 false），不会出现一个没有实际功能的 AI 助手入口。
 */
const unavailable = () => {
  throw new Error('@mlightcad/cad-agent-plugin is not installed')
}

export const setAgentPaletteOpener = unavailable
export const mergeAgentI18nIntoVueI18n = unavailable
export const registerLazyAgentPlugin = unavailable
