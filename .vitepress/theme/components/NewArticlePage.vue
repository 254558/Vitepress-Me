<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { withBase } from 'vitepress'
import { editorState } from '../composables/editorState'
import { serializeEditorBody } from '../utils/editorMarkdown'

const canCreate = import.meta.env.DEV

const title = ref('')
const titleInput = ref<HTMLInputElement | null>(null)
const bodyEditor = ref<HTMLElement | null>(null)

const placeholder = '开始写正文…'

function ensureFirstBlock() {
  const editor = bodyEditor.value
  if (!editor || editor.childNodes.length > 0) return

  const block = document.createElement('div')
  block.appendChild(document.createElement('br'))
  editor.appendChild(block)

  const range = document.createRange()
  range.setStart(block, 0)
  range.collapse(true)
  const selection = window.getSelection()
  selection?.removeAllRanges()
  selection?.addRange(range)
}

function focusBody() {
  ensureFirstBlock()
  bodyEditor.value?.focus()
}

function cancel() {
  window.location.href = withBase('/')
}

async function save() {
  if (editorState.saving || !canCreate) return

  const articleTitle = title.value.trim()
  const content = bodyEditor.value
    ? serializeEditorBody(bodyEditor.value)
    : ''

  editorState.error = ''
  if (!articleTitle) {
    editorState.error = '请填写标题'
    titleInput.value?.focus()
    return
  }
  if (!content.trim()) {
    editorState.error = '请填写正文'
    bodyEditor.value?.focus()
    return
  }

  editorState.saving = true
  try {
    const res = await fetch('/__new-article', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: articleTitle, content }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      throw new Error(data.error || '保存失败')
    }
    window.location.href = data.url
  } catch (e) {
    editorState.error = e instanceof Error ? e.message : '保存失败'
  } finally {
    editorState.saving = false
  }
}

function onPaste(event: ClipboardEvent) {
  event.preventDefault()
  const text = event.clipboardData?.getData('text/plain') ?? ''
  document.execCommand('insertText', false, text)
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    event.preventDefault()
    cancel()
    return
  }
  if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
    event.preventDefault()
    void save()
  }
}

function onSaveRequest() {
  void save()
}

function onCancelRequest() {
  cancel()
}

onMounted(() => {
  if (canCreate) {
    editorState.active = true
    editorState.mode = 'create'
    editorState.saving = false
    editorState.error = ''
  }

  window.addEventListener('zh-editor-save', onSaveRequest)
  window.addEventListener('zh-editor-cancel', onCancelRequest)
  window.addEventListener('keydown', onKeydown)
  window.addEventListener('paste', onPaste, true)

  nextTick(() => titleInput.value?.focus())
})

onBeforeUnmount(() => {
  editorState.active = false
  editorState.saving = false
  editorState.error = ''

  window.removeEventListener('zh-editor-save', onSaveRequest)
  window.removeEventListener('zh-editor-cancel', onCancelRequest)
  window.removeEventListener('keydown', onKeydown)
  window.removeEventListener('paste', onPaste, true)
})
</script>

<template>
  <div class="zh-new-page">
    <div class="zh-new-card">
      <input
        ref="titleInput"
        v-model="title"
        class="zh-new-title"
        type="text"
        placeholder="文章标题（同时作为文件名）"
        @keydown.enter.prevent="focusBody"
      />
      <p class="zh-new-hint">
        Enter 分段 · Shift + Enter 换行（中文一行、英文一行）
      </p>
      <div
        ref="bodyEditor"
        class="zh-new-body"
        contenteditable="true"
        spellcheck="false"
        :data-placeholder="placeholder"
        @focus="ensureFirstBlock"
      ></div>
    </div>
  </div>
</template>

<style scoped>
.zh-new-page {
  padding: 24px 40px 120px;
  font-family: 'Avenir Next', 'Proxima Nova', -apple-system, BlinkMacSystemFont,
    'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', 'Helvetica Neue',
    Arial, sans-serif;
}

.zh-new-card {
  min-height: 70vh;
  padding: 32px;
  background: #fff;
  box-shadow: 0 1px 2px rgba(18, 18, 18, 0.06);
}

.zh-new-title {
  display: block;
  width: 100%;
  margin: 0 0 8px;
  padding: 0;
  border: 0;
  outline: none;
  background: transparent;
  color: #121212;
  font-family: inherit;
  font-size: 32px;
  font-weight: 700;
  line-height: 1.35;
}

.zh-new-title::placeholder {
  color: #c2c8d1;
  font-weight: 700;
}

.zh-new-hint {
  margin: 0 0 20px;
  color: #c2c8d1;
  font-size: 13px;
  line-height: 1.6;
}

.zh-new-body {
  min-height: 60vh;
  outline: none;
  color: #121212;
  font-size: 21px;
  line-height: 1.8;
  word-break: break-word;
}

.zh-new-body > * {
  margin: 22px 0;
}

.zh-new-body > *:first-child {
  margin-top: 0;
}

.zh-new-body:empty::before {
  content: attr(data-placeholder);
  color: #c2c8d1;
  pointer-events: none;
}

.zh-new-body strong {
  font-weight: 400;
}
</style>
