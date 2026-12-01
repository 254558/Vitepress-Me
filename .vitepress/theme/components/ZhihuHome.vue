<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { withBase } from 'vitepress'
import { data as articles } from '../../data/articles.data'
import type { Article } from '../../data/articles.data'

const PAGE_SIZE = 12
const LOAD_AHEAD = 400

const allArticles = articles as Article[]
const orderedArticles = ref<Article[]>(allArticles)
const visibleCount = ref(PAGE_SIZE)

const visibleArticles = computed(() =>
  orderedArticles.value.slice(0, visibleCount.value),
)

let ticking = false

function shuffle<T>(list: T[]): T[] {
  const result = [...list]
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    const current = result[i] as T
    result[i] = result[j] as T
    result[j] = current
  }
  return result
}

function checkAndLoad() {
  if (visibleCount.value >= orderedArticles.value.length) return

  const scrollBottom = window.scrollY + window.innerHeight
  const pageHeight = document.documentElement.scrollHeight

  if (pageHeight - scrollBottom > LOAD_AHEAD) return

  visibleCount.value = Math.min(
    visibleCount.value + PAGE_SIZE,
    orderedArticles.value.length,
  )
  requestAnimationFrame(checkAndLoad)
}

function onScroll() {
  if (ticking) return
  ticking = true
  requestAnimationFrame(() => {
    ticking = false
    checkAndLoad()
  })
}

onMounted(() => {
  orderedArticles.value = shuffle(allArticles)
  window.addEventListener('scroll', onScroll, { passive: true })
  requestAnimationFrame(checkAndLoad)
})

onBeforeUnmount(() => {
  window.removeEventListener('scroll', onScroll)
})
</script>

<template>
  <div class="zh-home">
    <div class="zh-layout">
      <main class="zh-feed">
        <article
          v-for="article in visibleArticles"
          :key="article.url"
          class="zh-card zh-question"
        >
          <h2 class="zh-question-title">
            <a :href="withBase(article.url)">{{ article.title }}</a>
          </h2>

          <p class="zh-question-excerpt">{{ article.excerpt }}</p>
        </article>

        <p
          v-if="visibleArticles.length >= allArticles.length"
          class="zh-end"
        >
          — 已经到底啦 —
        </p>
      </main>
    </div>
  </div>
</template>

<style scoped>
.zh-home {
  padding: 24px 40px 56px;
  font-family: 'Avenir Next', 'Proxima Nova', -apple-system, BlinkMacSystemFont,
    'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', 'Helvetica Neue',
    Arial, sans-serif;
}

.zh-layout {
  max-width: none;
  margin: 0;
}

.zh-feed {
  width: 100%;
}

.zh-card {
  margin-bottom: 10px;
  background: #fff;
  border-radius: 4px;
  box-shadow: 0 1px 2px rgba(18, 18, 18, 0.06);
}

/* ---------- 文章卡片 ---------- */
.zh-question {
  padding: 18px 24px;
}

.zh-question-title {
  margin: 0 0 10px;
  font-size: 22px;
  font-weight: 700;
  line-height: 1.55;
  color: #121212;
  word-break: break-word;
}

.zh-question-title a {
  color: inherit;
  text-decoration: none;
}

.zh-question-title a:hover {
  color: #175199;
}

.zh-question-excerpt {
  display: -webkit-box;
  margin: 0;
  overflow: hidden;
  color: #121212;
  font-size: 18px;
  line-height: 1.8;
  word-break: break-word;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
}

.zh-end {
  margin: 0;
  padding: 20px 0 0;
  color: #c2c8d1;
  font-size: 13px;
  text-align: center;
}
</style>
