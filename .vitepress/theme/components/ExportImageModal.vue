<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import {
  downloadImage,
  renderArticleImage,
} from '../utils/exportArticleImage'
import type { ExportedImage } from '../utils/exportArticleImage'

const emit = defineEmits<{
  close: []
}>()

const image = ref<ExportedImage | null>(null)
const loading = ref(true)
const error = ref('')
const savedUrl = ref('')
const savedFile = ref('')

async function generate() {
  loading.value = true
  error.value = ''
  try {
    image.value = renderArticleImage()

    // 本地开发时顺便保存一份到 public/exports/
    if (import.meta.env.DEV && image.value) {
      try {
        const res = await fetch('/__export', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: image.value.title,
            dataUrl: image.value.dataUrl,
          }),
        })
        const data = await res.json().catch(() => ({}))
        if (res.ok && data.url) {
          savedUrl.value = data.url
          savedFile.value = data.file || ''
        }
      } catch {
        // 保存失败时不影响手动下载
      }
    }
  } catch (e) {
    error.value = e instanceof Error ? e.message : '生成图片失败'
  } finally {
    loading.value = false
  }
}

function download() {
  if (image.value) {
    downloadImage(image.value, savedUrl.value || undefined)
  }
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') emit('close')
}

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  document.body.style.overflow = 'hidden'
  window.setTimeout(generate, 60)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  document.body.style.overflow = ''
})
</script>

<template>
  <Teleport to="body">
    <div class="zh-export-mask" @click.self="emit('close')">
      <div class="zh-export" role="dialog" aria-modal="true" aria-label="导出为图片">
        <h2 class="zh-export-title">导出为图片</h2>
        <p class="zh-export-hint">
          适合手机观看的长图。本地开发时会自动保存一份到 public/exports/。
        </p>

        <p v-if="loading" class="zh-export-loading">正在生成图片…</p>
        <p v-if="error" class="zh-export-error">{{ error }}</p>

        <div v-if="image" class="zh-export-preview">
          <img :src="image.dataUrl" :alt="image.title" />
        </div>

        <p v-if="image" class="zh-export-meta">
          {{ image.width }} × {{ image.height }} px
        </p>

        <p v-if="savedFile" class="zh-export-saved">
          已保存到 {{ savedFile }}
          <a :href="savedUrl" target="_blank" rel="noreferrer">打开图片</a>
        </p>

        <div class="zh-export-actions">
          <button type="button" class="zh-export-cancel" @click="emit('close')">
            取消
          </button>
          <button
            type="button"
            class="zh-export-save"
            :disabled="!image"
            @click="download"
          >
            下载图片
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.zh-export-mask {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: rgba(18, 18, 18, 0.45);
}

.zh-export {
  display: flex;
  flex-direction: column;
  width: 760px;
  max-width: 100%;
  max-height: calc(100vh - 48px);
  padding: 24px 28px;
  background: #fff;
  box-shadow: 0 12px 40px rgba(18, 18, 18, 0.2);
}

.zh-export-title {
  margin: 0 0 6px;
  color: #121212;
  font-size: 22px;
  font-weight: 700;
}

.zh-export-hint {
  margin: 0 0 16px;
  color: #8590a6;
  font-size: 13px;
}

.zh-export-loading {
  margin: 0 0 16px;
  color: #8590a6;
  font-size: 14px;
}

.zh-export-error {
  margin: 0 0 12px;
  color: #f1403c;
  font-size: 13px;
}

.zh-export-preview {
  flex: 1;
  min-height: 200px;
  max-height: 58vh;
  overflow-y: auto;
  background: #f6f6f6;
}

.zh-export-preview img {
  display: block;
  width: 100%;
  height: auto;
}

.zh-export-meta {
  margin: 10px 0 0;
  color: #8590a6;
  font-size: 12px;
  text-align: right;
}

.zh-export-saved {
  margin: 8px 0 0;
  color: #8590a6;
  font-size: 12px;
  word-break: break-all;
}

.zh-export-saved a {
  margin-left: 6px;
  color: #0084ff;
  text-decoration: none;
}

.zh-export-saved a:hover {
  text-decoration: underline;
}

.zh-export-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 16px;
}

.zh-export-cancel,
.zh-export-save {
  height: 36px;
  padding: 0 20px;
  border-radius: 4px;
  font-size: 14px;
  cursor: pointer;
}

.zh-export-cancel {
  border: 1px solid #dcdfe6;
  background: #fff;
  color: #444;
}

.zh-export-cancel:hover {
  border-color: #c2c8d1;
}

.zh-export-save {
  border: 0;
  background: #0084ff;
  color: #fff;
  font-weight: 500;
}

.zh-export-save:hover:not(:disabled) {
  background: #0077e6;
}

.zh-export-save:disabled {
  opacity: 0.6;
  cursor: default;
}
</style>
