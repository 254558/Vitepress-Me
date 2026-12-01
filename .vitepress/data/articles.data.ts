import { createContentLoader } from 'vitepress'

export interface Article {
  title: string
  url: string
  excerpt: string
}

declare const data: Article[]
export { data }

function stripMarkdown(input: string): string {
  return input
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^>\s?/gm, '')
    .replace(/[*_~]{1,3}/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function buildExcerpt(src: string, title: string): string {
  let body = src
  if (body.startsWith('---')) {
    body = body.replace(/^---[\s\S]*?\n---\s*\n?/, '')
  }
  body = body.replace(/^#\s+.*$/m, '')

  const chunks = body.split(/\n\s*---\s*\n/)
  for (const chunk of chunks) {
    for (const paragraph of chunk.split(/\n{2,}/)) {
      const text = stripMarkdown(paragraph)
      if (text.length < 8 || text === title.trim()) continue
      if (!/[\u4e00-\u9fff]/.test(text)) continue
      return text.length > 140 ? `${text.slice(0, 140)}…` : text
    }
  }

  const fallback = stripMarkdown(body)
  return fallback.length > 140 ? `${fallback.slice(0, 140)}…` : fallback
}

function titleFromUrl(url: string): string {
  const name = url.split('/').filter(Boolean).pop() ?? ''
  const withoutExt = name.replace(/\.html$/, '')
  try {
    return decodeURIComponent(withoutExt)
  } catch {
    return withoutExt
  }
}

export default createContentLoader('posts/*.md', {
  includeSrc: true,
  transform(rawData): Article[] {
    return rawData.map((page) => {
      const src = page.src ?? ''
      const title = (src.match(/^#\s+(.+)$/m)?.[1] ?? titleFromUrl(page.url)).trim()

      return {
        title,
        url: page.url,
        excerpt: buildExcerpt(src, title),
      }
    })
  },
})
