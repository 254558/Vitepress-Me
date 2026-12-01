// https://vitepress.dev/guide/custom-theme
import { h } from 'vue'
import { withBase } from 'vitepress'
import type { Theme } from 'vitepress'
import DefaultTheme from 'vitepress/theme'
import './style.css'
import './tailwind.css'
import ZhihuHome from './components/ZhihuHome.vue'
import FloatingDock from './components/FloatingDock.vue'

export default {
  extends: DefaultTheme,
  Layout: () => {
    return h(DefaultTheme.Layout, null, {
      // 文章页顶部返回首页（自用极简，无导航栏）
      'doc-before': () =>
        h('a', { class: 'zh-back-home', href: withBase('/') }, '← 返回首页'),
      // 底部 macOS 风格 Dock
      'layout-bottom': () => h(FloatingDock),
    })
  },
  enhanceApp({ app }) {
    app.component('ZhihuHome', ZhihuHome)
  },
} satisfies Theme
