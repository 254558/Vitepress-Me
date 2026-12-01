// https://vitepress.dev/guide/custom-theme
import { h } from 'vue'
import type { Theme } from 'vitepress'
import DefaultTheme from 'vitepress/theme'
import './style.css'
import './tailwind.css'
import ZhihuHome from './components/ZhihuHome.vue'
import FloatingDock from './components/FloatingDock.vue'
import InlineArticleEditor from './components/InlineArticleEditor.vue'
import NewArticlePage from './components/NewArticlePage.vue'

export default {
  extends: DefaultTheme,
  Layout: () => {
    return h(DefaultTheme.Layout, null, {
      // 文章页原地编辑器（由 Dock 的编辑按钮触发）
      'doc-before': () => h(InlineArticleEditor),
      // 底部 macOS 风格 Dock
      'layout-bottom': () => h(FloatingDock),
    })
  },
  enhanceApp({ app }) {
    app.component('ZhihuHome', ZhihuHome)
    app.component('NewArticlePage', NewArticlePage)
  },
} satisfies Theme
