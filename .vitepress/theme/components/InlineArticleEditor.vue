<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { editorState } from '../composables/editorState'
import { serializeEditorMarkdown } from '../utils/editorMarkdown'

const editing = ref(false)

let root: HTMLElement | null = null
let originalHTML = ''
let originalPath = ''

function getContentRoot(): HTMLElement | null {
  const doc = document.querySelector('.vp-doc')
  if (!doc) return null
  const wrapper =
    doc.children.length === 1 && doc.firstElementChild?.tagName === 'DIV'
      ? (doc.firstElementChild as HTMLElement)
      : (doc as HTMLElement)
  return wrapper
}

function currentArticlePath(): string | null {
  let pagePath = window.location.pathname
  try {
    pagePath = decodeURIComponent(pagePath)
  } catch {
    // 保持原样
  }
  const match = pagePath.match(/\/posts\/(.+?)\.html$/)
  return match ? `posts/${match[1]}.md` : null
}

function startEdit() {
  if (editing.value) return

  const articlePath = currentArticlePath()
  const contentRoot = getContentRoot()
  if (!articlePath || !contentRoot) return

  originalPath = articlePath
  root = contentRoot
  originalHTML = contentRoot.innerHTML

  contentRoot.setAttribute('contenteditable', 'true')
  contentRoot.classList.add('zh-wysiwyg-editing')
  contentRoot
    .querySelectorAll('.header-anchor')
    .forEach((el) => el.setAttribute('contenteditable', 'false'))

  editing.value = true
  editorState.active = true
  editorState.mode = 'edit'
  editorState.saving = false
  editorState.error = ''

  nextTick(() => {
    contentRoot.focus({ preventScroll: true })
  })
}

function stopEdit(restore: boolean) {
  if (!editing.value) return

  if (root) {
    root.removeAttribute('contenteditable')
    root.classList.remove('zh-wysiwyg-editing')
    root
      .querySelectorAll('.header-anchor')
      .forEach((el) => el.removeAttribute('contenteditable'))
    if (restore) root.innerHTML = originalHTML
  }

  root = null
  originalHTML = ''
  originalPath = ''
  editing.value = false
  editorState.active = false
  editorState.saving = false
  editorState.error = ''
}

async function save() {
  if (!editing.value || !root || editorState.saving) return

  editorState.saving = true
  editorState.error = ''

  try {
    const markdown = serializeEditorMarkdown(root)
    const res = await fetch('/__article', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: originalPath, content: markdown }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      throw new Error(data.error || '保存失败')
    }

    sessionStorage.setItem('zh-edit-scroll', String(window.scrollY))
    stopEdit(false)
    window.location.reload()
  } catch (e) {
    editorState.error = e instanceof Error ? e.message : '保存失败'
  } finally {
    editorState.saving = false
  }
}

function onPaste(event: ClipboardEvent) {
  if (!editing.value) return
  event.preventDefault()
  const text = event.clipboardData?.getData('text/plain') ?? ''
  document.execCommand('insertText', false, text)
}

function onKeydown(event: KeyboardEvent) {
  if (!editing.value) return

  if (event.key === 'Escape') {
    event.preventDefault()
    stopEdit(true)
    return
  }

  if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
    event.preventDefault()
    void save()
  }
}

function onSaveRequest() {
  if (editing.value) void save()
}

function onCancelRequest() {
  if (editing.value) stopEdit(true)
}

onMounted(() => {
  window.addEventListener('zh-edit-article', startEdit)
  window.addEventListener('zh-editor-save', onSaveRequest)
  window.addEventListener('zh-editor-cancel', onCancelRequest)
  window.addEventListener('keydown', onKeydown)
  window.addEventListener('paste', onPaste, true)

  const savedScroll = sessionStorage.getItem('zh-edit-scroll')
  if (savedScroll) {
    sessionStorage.removeItem('zh-edit-scroll')
    requestAnimationFrame(() => {
      window.scrollTo({ top: Number(savedScroll) || 0 })
    })
  }
})

onBeforeUnmount(() => {
  window.removeEventListener('zh-edit-article', startEdit)
  window.removeEventListener('zh-editor-save', onSaveRequest)
  window.removeEventListener('zh-editor-cancel', onCancelRequest)
  window.removeEventListener('keydown', onKeydown)
  window.removeEventListener('paste', onPaste, true)
  stopEdit(true)
})
</script>

<template>
  <span class="zh-editor-mount" aria-hidden="true"></span>
</template>

<style scoped>
.zh-editor-mount {
  display: none;
}
</style>
