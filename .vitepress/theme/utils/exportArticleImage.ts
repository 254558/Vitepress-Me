interface ContentItem {
  type: 'heading' | 'body' | 'empty'
  text: string
}

interface LayoutBlock {
  lines: string[]
  font: string
  lineHeight: number
  gapAfter: number
}

export interface ExportedImage {
  dataUrl: string
  width: number
  height: number
  title: string
}

const IMAGE_WIDTH = 900
const PADDING = 64
const CONTENT_WIDTH = IMAGE_WIDTH - PADDING * 2
const SCALE = 2

const TITLE_FONT =
  '700 60px "Avenir Next", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif'
const TITLE_LINE_HEIGHT = 84
const TITLE_GAP = 48

const HEADING_FONT =
  '700 46px "Avenir Next", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif'
const HEADING_LINE_HEIGHT = 66

const BODY_FONT =
  '400 40px "Avenir Next", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif'
const BODY_LINE_HEIGHT = 76

const PARAGRAPH_GAP = 34

function getText(el: Element): string {
  let text = ''
  for (const node of Array.from(el.childNodes)) {
    if (node.nodeType === Node.TEXT_NODE) {
      text += node.textContent ?? ''
      continue
    }
    if (node.nodeType !== Node.ELEMENT_NODE) continue

    const child = node as HTMLElement
    if (child.tagName === 'BR') {
      text += '\n'
    } else if (child.tagName === 'LI') {
      text += `\n${getText(child)}`
    } else if (child.tagName === 'IMG') {
      continue
    } else {
      text += getText(child)
    }
  }
  return text
}

function collectContent(): { title: string; items: ContentItem[] } {
  const doc = document.querySelector('.vp-doc')
  if (!doc) throw new Error('未找到文章内容')

  const title =
    doc.querySelector('h1')?.textContent?.replace(/\u200b/g, '').trim() ||
    document.title
  const items: ContentItem[] = []

  // VitePress 会把正文包在一个 div 里，需要取到真正的块级子元素
  const root =
    doc.children.length === 1 && doc.firstElementChild?.tagName === 'DIV'
      ? doc.firstElementChild
      : doc

  for (const el of Array.from(root.children)) {
    if (el.tagName === 'H1' || el.tagName === 'HR') continue

    const text = getText(el).replace(/\u200b/g, '')
    if (!text.trim()) {
      // 保留空段落（&nbsp; / <br>），导出图片时维持组与组之间的间距
      if (el.tagName === 'P' || el.tagName === 'DIV') {
        items.push({ type: 'empty', text: '' })
      }
      continue
    }

    items.push({
      type: el.tagName === 'H2' || el.tagName === 'H3' ? 'heading' : 'body',
      text,
    })
  }

  return { title, items }
}

function tokenize(text: string): string[] {
  const tokens: string[] = []
  let word = ''

  const flush = () => {
    if (word) {
      tokens.push(word)
      word = ''
    }
  }

  for (const char of text) {
    if (/[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]/.test(char)) {
      flush()
      tokens.push(char)
    } else if (/\s/.test(char)) {
      flush()
      tokens.push(' ')
    } else {
      word += char
    }
  }

  flush()
  return tokens
}

function wrapLine(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  if (!text.trim()) return []

  const lines: string[] = []
  let current = ''

  for (const token of tokenize(text)) {
    if (token === ' ') {
      if (current) current += ' '
      continue
    }

    const candidate = current + token
    if (current.trim() && ctx.measureText(candidate).width > maxWidth) {
      lines.push(current.trim())
      current = token
    } else {
      current = candidate
    }
  }

  if (current.trim()) lines.push(current.trim())
  return lines
}

function layoutArticle() {
  const { title, items } = collectContent()

  const measureCanvas = document.createElement('canvas')
  const ctx = measureCanvas.getContext('2d')
  if (!ctx) throw new Error('当前浏览器不支持 Canvas')

  const blocks: LayoutBlock[] = []

  ctx.font = TITLE_FONT
  blocks.push({
    lines: wrapLine(ctx, title, CONTENT_WIDTH),
    font: TITLE_FONT,
    lineHeight: TITLE_LINE_HEIGHT,
    gapAfter: TITLE_GAP,
  })

  for (const item of items) {
    if (item.type === 'empty') {
      blocks.push({
        lines: [''],
        font: BODY_FONT,
        lineHeight: BODY_LINE_HEIGHT,
        gapAfter: PARAGRAPH_GAP,
      })
      continue
    }

    if (item.type === 'heading') {
      ctx.font = HEADING_FONT
      blocks.push({
        lines: wrapLine(ctx, item.text.trim(), CONTENT_WIDTH),
        font: HEADING_FONT,
        lineHeight: HEADING_LINE_HEIGHT,
        gapAfter: 24,
      })
      continue
    }

    const segments = item.text
      .split('\n')
      .map((segment) => segment.trim())
      .filter(Boolean)

    const lines: string[] = []
    ctx.font = BODY_FONT
    for (const segment of segments) {
      lines.push(...wrapLine(ctx, segment, CONTENT_WIDTH))
    }

    if (lines.length) {
      blocks.push({
        lines,
        font: BODY_FONT,
        lineHeight: BODY_LINE_HEIGHT,
        gapAfter: PARAGRAPH_GAP,
      })
    }
  }

  let height = PADDING * 2
  for (const block of blocks) {
    height += block.lines.length * block.lineHeight + block.gapAfter
  }

  return { title, blocks, height }
}

export function renderArticleImage(): ExportedImage {
  const { title, blocks, height } = layoutArticle()

  const canvas = document.createElement('canvas')
  canvas.width = IMAGE_WIDTH * SCALE
  canvas.height = height * SCALE

  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('当前浏览器不支持 Canvas')

  ctx.scale(SCALE, SCALE)
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, IMAGE_WIDTH, height)
  ctx.textBaseline = 'top'
  ctx.fillStyle = '#121212'

  let y = PADDING

  for (const block of blocks) {
    ctx.font = block.font
    for (const line of block.lines) {
      ctx.fillText(line, PADDING, y)
      y += block.lineHeight
    }
    y += block.gapAfter
  }

  return {
    dataUrl: canvas.toDataURL('image/png'),
    width: IMAGE_WIDTH * SCALE,
    height: height * SCALE,
    title,
  }
}

export function downloadImage(image: ExportedImage, href?: string) {
  const fileName = `${image.title.replace(/[\\/:*?"<>|]/g, '_')}.png`
  const link = document.createElement('a')
  link.href = href || image.dataUrl
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
}
