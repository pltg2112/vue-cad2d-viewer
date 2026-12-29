/**
 * @mlightcad/cad-agent-plugin 的占位实现。
 * 它是 @mlightcad/cad-viewer 的可选 peer 依赖：只有启用 AI 助手面板（features.agentPlugin）时才会渲染。
 * 不安装它时，用这个不依赖 vue 的空组件让预构建能解析到模块，避免留下无法解析的裸 import。
 */
export const AgentChatPanel = {
  name: 'AgentChatPanel',
  render: () => null,
}

export default {
  AgentChatPanel,
}
