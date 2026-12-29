<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { Cad2dViewer } from '../src/index'

const SAMPLES = [
  { file: 'flange-sample.dxf', label: 'flange-sample.dxf — 法兰盘平面图（内置解析器）' },
]

const file = ref<File | null>(null)
const sample = ref(SAMPLES[0].file)
const log = ref('选择样例或本地文件开始预览')

function setState(state: string, text: string) {
  log.value = text
  document.body.dataset.state = state
}

async function loadSample(name: string) {
  sample.value = name
  setState('downloading', `正在下载样例：${name}`)
  const response = await fetch(`/samples/${name}`)
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  const blob = await response.blob()
  file.value = new File([blob], name)
  setState('loading', `正在打开：${name}`)
}

function onSampleChange(event: Event) {
  const name = (event.target as HTMLSelectElement).value
  void loadSample(name).catch((err: Error) => setState('error', `下载样例失败：${err.message}`))
}

function onFileChange(event: Event) {
  const picked = (event.target as HTMLInputElement).files?.[0]
  if (!picked) return
  setState('loading', `正在打开：${picked.name}（${(picked.size / 1024).toFixed(0)} KB）`)
  file.value = picked
}

onMounted(() => {
  void loadSample(SAMPLES[0].file).catch((err: Error) =>
    setState('error', `下载样例失败：${err.message}`),
  )
})
</script>

<template>
  <main class="page">
    <header class="page__bar">
      <strong>vue-cad2d-viewer</strong>
      <select :value="sample" title="示例图纸" @change="onSampleChange">
        <option v-for="item in SAMPLES" :key="item.file" :value="item.file">
          {{ item.label }}
        </option>
      </select>
      <input type="file" accept=".dwg,.dxf" @change="onFileChange" />
      <span class="page__log">{{ log }}</span>
    </header>

    <section class="page__viewer">
      <Cad2dViewer
        v-if="file"
        :file="file"
        theme="light"
        locale="zh"
        @loaded="setState('ready', `加载完成：${file?.name}`)"
        @error="(message) => setState('error', `打开失败：${message}`)"
        @unsupported="setState('unsupported', '不支持的文件格式，当前支持 .dwg / .dxf')"
      />
      <p v-else class="page__hint">正在准备示例图纸…</p>
    </section>
  </main>
</template>

<style>
html,
body,
#app {
  height: 100%;
  margin: 0;
}

/*
 * @mlightcad/cad-viewer 的样式里带了一条全局 `body { display: flex }`（它按整页演示应用编写），
 * body 变成 flex 容器后 #app 会被收缩成内容宽度。用更高特异性把它改回块级，保证 #app 铺满视口。
 */
html body {
  display: block;
  overflow: hidden;
  font-family: system-ui, -apple-system, 'Segoe UI', sans-serif;
  background: #f5f6f8;
  color: #303133;
}

#app {
  width: 100%;
}

.page {
  display: flex;
  flex-direction: column;
  height: 100%;
}

.page__bar {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 12px;
  padding: 10px 16px;
  font-size: 13px;
  background: #fff;
  border-bottom: 1px solid #e4e7ed;
}

.page__bar strong {
  color: #409eff;
}

.page__bar select,
.page__bar input {
  font: inherit;
}

.page__bar select {
  padding: 3px 6px;
  border: 1px solid #dcdfe6;
  border-radius: 4px;
}

.page__log {
  margin-left: auto;
  overflow: hidden;
  color: #909399;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.page__viewer {
  position: relative;
  flex: 1 1 auto;
  min-height: 0;
}

.page__hint {
  padding: 24px;
  color: #909399;
}
</style>
