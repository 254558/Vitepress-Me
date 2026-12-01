<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, withBase } from 'vitepress'
import { editorState } from '../composables/editorState'
import ExportImageModal from './ExportImageModal.vue'

interface DockItem {
  key: string
  label: string
  paths: string[]
  primary?: boolean
}

const canCreate = import.meta.env.DEV
const route = useRoute()

const showExportModal = ref(false)
const showDeleteConfirm = ref(false)
const deleting = ref(false)
const deleteError = ref('')
const deleteTitle = ref('')

const currentArticlePath = computed(() => {
  let path = route.path
  try {
    path = decodeURIComponent(path)
  } catch {
    // 保持原样
  }
  const match = path.match(/\/posts\/(.+?)\.html$/)
  return match ? `posts/${match[1]}.md` : null
})

// 图标来自 Pixelarticons (https://pixelarticons.com)
const items: DockItem[] = [
  {
    key: 'home',
    label: '首页',
    paths: [
      'M4 20h16v2H4zm16-10h2v10h-2zM2 10h2v10H2zm2-2h2v2H4zm2-2h2v2H6zm2-2h2v2H8zm2-2h4v2h-4zm4 2h2v2h-2zm2 2h2v2h-2zm2 2h2v2h-2zM8 14h2v6H8zm2-2h4v2h-4zm4 2h2v6h-2z',
    ],
  },
  {
    key: 'new',
    label: '新增文章',
    paths: ['M13 11h7v2h-7v7h-2v-7H4v-2h7V4h2v7Z'],
    primary: true,
  },
  {
    key: 'edit',
    label: '编辑',
    paths: [
      'M4 16H6V18H8V20H10V22H2V14H4V16ZM12 20H10V18H12V20ZM14 18H12V16H14V18ZM10 16H8V14H10V16ZM16 16H14V14H16V16ZM6 14H4V12H6V14ZM12 14H10V12H12V14ZM18 14H16V12H18V14ZM8 12H6V10H8V12ZM14 12H12V10H14V12ZM20 12H18V10H20V12ZM10 10H8V8H10V10ZM18 10H16V8H18V10ZM22 10H20V8H22V10ZM12 8H10V6H12V8ZM16 8H14V6H16V8ZM20 8H18V6H20V8ZM14 6H12V4H14V6ZM18 6H16V4H18V6ZM16 4H14V2H16V4Z',
    ],
  },
  {
    key: 'delete',
    label: '删除',
    paths: [
      'M18 22H6V20H18V22ZM9 6H15V4H17V6H22V8H20V20H18V8H6V20H4V8H2V6H7V4H9V6ZM15 4H9V2H15V4Z',
    ],
  },
  {
    key: 'export',
    label: '导出为图片',
    paths: [
      'M21 15v4h-2v-4zm-2 4v2H5v-2zM5 15v4H3v-4zm8-12v14h-2V3z',
      'M7 11v2h10v-2zm2 2v2h2v-2zm4 0v2h2v-2z',
      'M15 11v2h2v-2z',
    ],
  },
  {
    key: 'save',
    label: '保存',
    paths: [
      'M10 18H8v-2h2v2Zm-2-2H6v-2h2v2Zm4-2v2h-2v-2h2Zm-6 0H4v-2h2v2Zm8 0h-2v-2h2v2Zm2-2h-2v-2h2v2Zm2-2h-2V8h2v2Zm2-2h-2V6h2v2Z',
    ],
    primary: true,
  },
  {
    key: 'cancel',
    label: '取消',
    paths: [
      'M7 19H5V17H7V19ZM19 19H17V17H19V19ZM9 15V17H7V15H9ZM17 17H15V15H17V17ZM11 15H9V13H11V15ZM15 15H13V13H15V15ZM13 13H11V11H13V13ZM11 11H9V9H11V11ZM15 11H13V9H15V11ZM9 9H7V7H9V9ZM17 9H15V7H17V9ZM7 7H5V5H7V7ZM19 7H17V5H19V7Z',
    ],
  },
]

const dockItems = computed<DockItem[]>(() => {
  // 编辑状态：Dock 只显示保存 / 取消
  if (editorState.active) {
    return items
      .filter((item) => ['save', 'cancel'].includes(item.key))
      .map((item) =>
        item.key === 'save'
          ? {
              ...item,
              label: editorState.saving
                ? '保存中…'
                : editorState.mode === 'create'
                  ? '发布'
                  : '保存',
            }
          : item,
      )
  }

  return items.filter((item) => {
    if (item.key === 'save' || item.key === 'cancel') return false
    if (item.key === 'new' && !canCreate) return false
    if (item.key === 'edit' || item.key === 'delete') {
      return canCreate && currentArticlePath.value !== null
    }
    if (item.key === 'export') {
      return currentArticlePath.value !== null
    }
    return true
  })
})

function goHome() {
  const home = withBase('/')
  if (window.location.pathname === home) {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  } else {
    window.location.href = home
  }
}

function openDeleteConfirm() {
  const heading =
    typeof document !== 'undefined'
      ? document.querySelector('.vp-doc h1')
      : null
  deleteTitle.value = heading?.textContent?.trim() || '这篇文章'
  deleteError.value = ''
  showDeleteConfirm.value = true
}

async function deleteArticle() {
  const articlePath = currentArticlePath.value
  if (!articlePath || deleting.value) return

  deleting.value = true
  deleteError.value = ''

  try {
    const res = await fetch('/__article', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: articlePath }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      throw new Error(data.error || '删除失败')
    }
    window.location.href = withBase('/')
  } catch (e) {
    deleteError.value = e instanceof Error ? e.message : '删除失败'
  } finally {
    deleting.value = false
  }
}

function onClick(key: string) {
  if (key === 'save') {
    if (!editorState.saving) {
      window.dispatchEvent(new CustomEvent('zh-editor-save'))
    }
    return
  }
  if (key === 'cancel') {
    window.dispatchEvent(new CustomEvent('zh-editor-cancel'))
    return
  }
  if (key === 'home') goHome()
  else if (key === 'new') {
    window.location.href = withBase('/new.html')
  }
  else if (key === 'edit') {
    window.dispatchEvent(new CustomEvent('zh-edit-article'))
  }
  else if (key === 'delete') openDeleteConfirm()
  else if (key === 'export') showExportModal.value = true
}

let toastTimer: number | undefined
watch(
  () => editorState.error,
  (message) => {
    if (!message) return
    window.clearTimeout(toastTimer)
    toastTimer = window.setTimeout(() => {
      editorState.error = ''
    }, 3000)
  },
)

</script>

<template>
  <div class="zh-dock">
    <button
      v-for="item in dockItems"
      :key="item.key"
      type="button"
      class="zh-dock-item"
      :class="{ 'is-primary': item.primary }"
      :aria-label="item.label"
      :disabled="item.key === 'save' && editorState.saving"
      @click="onClick(item.key)"
    >
      <svg
        viewBox="0 0 24 24"
        fill="currentColor"
        shape-rendering="crispEdges"
        aria-hidden="true"
      >
        <path v-for="(d, index) in item.paths" :key="index" :d="d" />
      </svg>
      <span class="zh-dock-tip">{{ item.label }}</span>
    </button>

    <ExportImageModal
      v-if="showExportModal"
      @close="showExportModal = false"
    />

    <Teleport to="body">
      <div v-if="editorState.error" class="zh-editor-toast">
        {{ editorState.error }}
      </div>
    </Teleport>

    <Teleport to="body">
      <div
        v-if="showDeleteConfirm"
        class="zh-confirm-mask"
        @click.self="showDeleteConfirm = false"
      >
        <div class="zh-confirm" role="alertdialog" aria-modal="true">
          <h2 class="zh-confirm-title">删除文章</h2>
          <p class="zh-confirm-text">
            确定要删除「{{ deleteTitle }}」吗？文件会从 posts/
            中移除，且无法恢复。
          </p>
          <p v-if="deleteError" class="zh-confirm-error">{{ deleteError }}</p>
          <div class="zh-confirm-actions">
            <button
              type="button"
              class="zh-confirm-cancel"
              @click="showDeleteConfirm = false"
            >
              取消
            </button>
            <button
              type="button"
              class="zh-confirm-delete"
              :disabled="deleting"
              @click="deleteArticle"
            >
              {{ deleting ? '删除中…' : '删除' }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.zh-dock {
  position: fixed;
  top: 50%;
  left: 18px;
  z-index: 50;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 14px 10px;
  border-radius: 22px;
  background: rgba(255, 255, 255, 0.72);
  box-shadow:
    0 12px 32px rgba(18, 18, 18, 0.14),
    inset 0 0 0 1px rgba(255, 255, 255, 0.6);
  backdrop-filter: blur(18px) saturate(1.5);
  -webkit-backdrop-filter: blur(18px) saturate(1.5);
  transform: translateY(-50%);
}

.zh-dock-item {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 48px;
  height: 48px;
  padding: 0;
  border: 0;
  border-radius: 12px;
  background: #fff;
  box-shadow: 0 2px 6px rgba(18, 18, 18, 0.12);
  color: #121212;
  cursor: pointer;
  transition: background 0.2s, color 0.2s;
}

.zh-dock-item:hover {
  background: #f2f5f8;
}

.zh-dock-item:disabled {
  opacity: 0.55;
  cursor: default;
}

.zh-dock-item.is-primary {
  background: #0084ff;
  color: #fff;
}

.zh-dock-item.is-primary:hover {
  background: #0077e6;
}

.zh-dock-item svg {
  width: 24px;
  height: 24px;
  shape-rendering: crispEdges;
}

.zh-dock-tip {
  position: absolute;
  top: 50%;
  left: calc(100% + 10px);
  padding: 4px 8px;
  border-radius: 4px;
  background: rgba(18, 18, 18, 0.85);
  color: #fff;
  font-size: 12px;
  line-height: 18px;
  white-space: nowrap;
  opacity: 0;
  pointer-events: none;
  transform: translateY(-50%);
  transition: opacity 0.15s;
}

.zh-dock-item:hover .zh-dock-tip {
  opacity: 1;
}

/* ---------- 编辑错误提示 ---------- */
.zh-editor-toast {
  position: fixed;
  bottom: 24px;
  left: 50%;
  z-index: 70;
  padding: 10px 16px;
  border: 1px solid rgba(241, 64, 60, 0.35);
  background: #fff;
  color: #f1403c;
  font-size: 13px;
  box-shadow: 0 8px 30px rgba(18, 18, 18, 0.12);
  transform: translateX(-50%);
}

/* ---------- 删除确认弹窗 ---------- */
.zh-confirm-mask {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: rgba(18, 18, 18, 0.45);
}

.zh-confirm {
  width: 440px;
  max-width: 100%;
  padding: 24px 28px;
  border-radius: 6px;
  background: #fff;
  box-shadow: 0 12px 40px rgba(18, 18, 18, 0.2);
}

.zh-confirm-title {
  margin: 0 0 12px;
  color: #121212;
  font-size: 20px;
  font-weight: 700;
}

.zh-confirm-text {
  margin: 0 0 18px;
  color: #444;
  font-size: 14px;
  line-height: 1.7;
}

.zh-confirm-error {
  margin: 0 0 12px;
  color: #f1403c;
  font-size: 13px;
}

.zh-confirm-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}

.zh-confirm-cancel,
.zh-confirm-delete {
  height: 36px;
  padding: 0 20px;
  border-radius: 4px;
  font-size: 14px;
  cursor: pointer;
}

.zh-confirm-cancel {
  border: 1px solid #dcdfe6;
  background: #fff;
  color: #444;
}

.zh-confirm-cancel:hover {
  border-color: #c2c8d1;
}

.zh-confirm-delete {
  border: 0;
  background: #f1403c;
  color: #fff;
  font-weight: 500;
}

.zh-confirm-delete:hover:not(:disabled) {
  background: #d93a36;
}

.zh-confirm-delete:disabled {
  opacity: 0.6;
  cursor: default;
}
</style>
