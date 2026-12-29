<script setup lang="ts">
import { computed, markRaw, onBeforeUnmount, onMounted, ref, shallowRef, watch, type Component } from 'vue'
import { detectCadFormat, unsupportedCadFormatTip } from '../utils/format'
import { loadCadViewer, type ViewerRuntimeOptions } from '../cad/loader'

interface Props {
  /** 本地文件对象（优先级最高） */
  file?: File
  /** 或文件来源：URL、ArrayBuffer、Uint8Array；配合 fileName 识别格式 */
  src?: string | ArrayBuffer | Uint8Array
  /** 文件名（含扩展名）；用 src 时必须提供 */
  fileName?: string
  theme?: 'light' | 'dark'
  locale?: 'en' | 'zh'
  showRibbon?: boolean
  showCommandLine?: boolean
  showStats?: boolean
  /** 关闭导出命令与文件菜单里的导出子菜单 */
  disableExport?: boolean
  /** 字体 / 模板资源的基地址；不传时库默认从 cdn.jsdelivr.net 拉取，内网部署时指向自建静态服务 */
  baseUrl?: string
}

const props = withDefaults(defineProps<Props>(), {
  theme: 'light',
  locale: 'zh',
  showRibbon: true,
  showCommandLine: false,
  showStats: false,
  disableExport: false,
})

const emit = defineEmits<{
  loaded: []
  create: [viewer: unknown]
  destroy: []
  error: [message: string]
  unsupported: [fileName: string]
}>()

type Status = 'idle' | 'loading' | 'ready' | 'unsupported' | 'error'

const status = ref<Status>('idle')
const errorMessage = ref('')
const viewerComponent = shallowRef<Component | null>(null)
const activeFile = ref<File | null>(null)
const renderKey = ref(0)

let loadSeq = 0

const effectiveFileName = computed(() => {
  if (props.file?.name) return props.file.name
  if (props.fileName) return props.fileName
  if (typeof props.src === 'string') return props.src.split(/[\\/]/).pop() ?? ''
  return ''
})

async function resolveFile(fileName: string): Promise<File> {
  if (props.file) return props.file

  const src = props.src
  if (src == null) throw new Error('需要提供 file 或 src')

  if (src instanceof Uint8Array) return new File([src.slice() as BlobPart], fileName)
  if (src instanceof ArrayBuffer) return new File([src], fileName)

  const response = await fetch(src)
  if (!response.ok) throw new Error(`下载图纸失败：HTTP ${response.status}`)
  return new File([await response.blob()], fileName)
}

async function load() {
  const seq = ++loadSeq
  viewerComponent.value = null
  activeFile.value = null

  const fileName = effectiveFileName.value
  const format = detectCadFormat(fileName)
  if (format === 'unsupported') {
    status.value = 'unsupported'
    errorMessage.value = unsupportedCadFormatTip(fileName)
    emit('unsupported', fileName)
    return
  }

  status.value = 'loading'
  errorMessage.value = ''

  try {
    const file = await resolveFile(fileName)
    if (seq !== loadSeq) return

    const options: ViewerRuntimeOptions = {
      showRibbon: props.showRibbon,
      showCommandLine: props.showCommandLine,
      showStats: props.showStats,
    }
    // .dwg 会先注册 LibreDWG 转换器（GPL 独立 chunk），再加载查看器本身
    const component = await loadCadViewer(format, options)
    if (seq !== loadSeq) return

    activeFile.value = file
    viewerComponent.value = markRaw(component)
    renderKey.value += 1
    status.value = 'ready'
  } catch (err) {
    if (seq !== loadSeq) return
    status.value = 'error'
    errorMessage.value = err instanceof Error ? err.message : String(err)
    emit('error', errorMessage.value)
  }
}

function handleCreate(viewer: unknown) {
  emit('create', viewer)
  emit('loaded')
}

function handleDestroy() {
  emit('destroy')
}

onMounted(load)
onBeforeUnmount(() => {
  loadSeq++
})
watch(() => [props.file, props.src, props.fileName], load)

defineExpose({ reload: load })
</script>

<template>
  <div class="cad2d-viewer">
    <component
      :is="viewerComponent"
      v-if="viewerComponent && activeFile"
      :key="renderKey"
      :locale="locale"
      :local-file="activeFile"
      :theme="theme"
      :base-url="baseUrl"
      :disable-export="disableExport"
      @create="handleCreate"
      @destroy="handleDestroy"
    />

    <div v-if="status === 'loading'" class="cad2d-viewer__state">
      <p class="cad2d-viewer__state-title">图纸加载中…</p>
    </div>

    <div
      v-else-if="status === 'unsupported' || status === 'error'"
      class="cad2d-viewer__state"
      role="alert"
    >
      <p class="cad2d-viewer__state-title">
        {{ status === 'unsupported' ? '无法预览该文件' : '图纸打开失败' }}
      </p>
      <p class="cad2d-viewer__state-message">{{ errorMessage }}</p>
      <button v-if="status === 'error'" class="cad2d-viewer__retry" type="button" @click="load">
        重试
      </button>
    </div>
  </div>
</template>

<style scoped>
.cad2d-viewer {
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 320px;
  overflow: hidden;
  /*
   * 库的根容器是 .ml-cad-viewer-container { position: fixed; inset: 0 }（按整页应用设计）。
   * fixed 相对视口定位，普通容器关不住；contain: paint 让本容器成为 fixed 后代的包含块
   * 并裁剪到自身范围，查看器就真的铺满自己的容器而不是盖满整页。
   */
  contain: paint;
}

.cad2d-viewer__state {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 24px;
  text-align: center;
  background: #fff;
  color: #303133;
}

.cad2d-viewer__state-title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
}

.cad2d-viewer__state-message {
  margin: 0;
  max-width: 70%;
  font-size: 14px;
  color: #909399;
  word-break: break-word;
}

.cad2d-viewer__retry {
  padding: 6px 16px;
  font-size: 14px;
  color: #409eff;
  cursor: pointer;
  background: transparent;
  border: 1px solid currentColor;
  border-radius: 4px;
}
</style>
