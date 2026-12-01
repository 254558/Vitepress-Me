<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'

const props = defineProps<{ path: string }>()
const emit = defineEmits<{
  close: []
  saved: []
}>()

const content = ref('')
const loading = ref(true)
const saving = ref(false)
const error = ref('')
const textarea = ref<HTMLTextAreaElement | null>(null)

async function load() {
  loading.value = true
  error.value = ''
  try {
    const res = await fetch(
      `/__article?path=${encodeURIComponent(props.path)}`,
    )
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      throw new Error(data.error || '读取失败')
    }
    content.value = data.content ?? ''
  } catch (e) {
    error.value = e instanceof Error ? e.message : '读取失败'
  } finally {
    loading.value = false
    if (!error.value) {
      requestAnimationFrame(() => textarea.value?.focus())
    }
  }
}

async function save() {
  if (saving.value || loading.value) return
  error.value = ''
  if (!content.value.trim()) {
    error.value = '内容不能为空'
    return
  }

  saving.value = true
  try {
    const res = await fetch('/__article', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: props.path, content: content.value }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      throw new Error(data.error || '保存失败')
    }
    emit('saved')
  } catch (e) {
    error.value = e instanceof Error ? e.message : '保存失败'
  } finally {
    saving.value = false
  }
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    emit('close')
    return
  }
  if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
    event.preventDefault()
    void save()
  }
}

onMounted(() => {
  void load()
  window.addEventListener('keydown', onKeydown)
  document.body.style.overflow = 'hidden'
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  document.body.style.overflow = ''
})
</script>

<template>
  <Teleport to="body">
    <div class="zh-modal-mask" @click.self="emit('close')">
      <div class="zh-modal" role="dialog" aria-modal="true" aria-label="编辑文章">
        <h2 class="zh-modal-title">编辑文章</h2>
        <p class="zh-modal-hint">{{ path }} · 保存后直接写入文件</p>

        <p v-if="loading" class="zh-modal-loading">正在读取文章…</p>
        <textarea
          v-else
          ref="textarea"
          v-model="content"
          class="zh-modal-textarea"
          spellcheck="false"
        ></textarea>

        <p v-if="error" class="zh-modal-error">{{ error }}</p>

        <div class="zh-modal-actions">
          <button type="button" class="zh-modal-cancel" @click="emit('close')">
            取消
          </button>
          <button
            type="button"
            class="zh-modal-save"
            :disabled="saving || loading"
            @click="save"
          >
            {{ saving ? '保存中…' : '保存' }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.zh-modal-mask {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: rgba(18, 18, 18, 0.45);
}

.zh-modal {
  width: 860px;
  max-width: 100%;
  max-height: calc(100vh - 48px);
  overflow-y: auto;
  padding: 24px 28px;
  border-radius: 6px;
  background: #fff;
  box-shadow: 0 12px 40px rgba(18, 18, 18, 0.2);
}

.zh-modal-title {
  margin: 0 0 6px;
  color: #121212;
  font-size: 22px;
  font-weight: 700;
}

.zh-modal-hint {
  margin: 0 0 18px;
  color: #8590a6;
  font-size: 13px;
}

.zh-modal-loading {
  margin: 0 0 16px;
  color: #8590a6;
  font-size: 14px;
}

.zh-modal-textarea {
  display: block;
  width: 100%;
  height: 460px;
  padding: 12px 14px;
  border: 1px solid #dcdfe6;
  border-radius: 4px;
  outline: none;
  background: #fff;
  color: #121212;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 14px;
  line-height: 1.7;
  resize: vertical;
  transition: border-color 0.2s;
}

.zh-modal-textarea:focus {
  border-color: #0084ff;
}

.zh-modal-error {
  margin: 12px 0 0;
  color: #f1403c;
  font-size: 13px;
}

.zh-modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 16px;
}

.zh-modal-cancel,
.zh-modal-save {
  height: 36px;
  padding: 0 20px;
  border-radius: 4px;
  font-size: 14px;
  cursor: pointer;
}

.zh-modal-cancel {
  border: 1px solid #dcdfe6;
  background: #fff;
  color: #444;
}

.zh-modal-cancel:hover {
  border-color: #c2c8d1;
}

.zh-modal-save {
  border: 0;
  background: #0084ff;
  color: #fff;
  font-weight: 500;
}

.zh-modal-save:hover:not(:disabled) {
  background: #0077e6;
}

.zh-modal-save:disabled {
  opacity: 0.6;
  cursor: default;
}
</style>
