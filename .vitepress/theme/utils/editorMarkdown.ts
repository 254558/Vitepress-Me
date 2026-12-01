function inlineMarkdown(node: Node): string {
  let out = ''

  for (const child of Array.from(node.childNodes)) {
    if (child.nodeType === Node.TEXT_NODE) {
      out += (child.textContent ?? '').replace(/\u200b/g, '')
      continue
    }
    if (child.nodeType !== Node.ELEMENT_NODE) continue

    const el = child as HTMLElement
    if (el.classList.contains('header-anchor')) continue

    const tag = el.tagName
    if (tag === 'BR') {
      out += '\n'
    } else if (tag === 'STRONG' || tag === 'B') {
      out += `**${inlineMarkdown(el)}**`
    } else if (tag === 'EM' || tag === 'I') {
      out += `*${inlineMarkdown(el)}*`
    } else if (tag === 'CODE') {
      out += `\`${el.textContent ?? ''}\``
    } else if (tag === 'A') {
      const href = el.getAttribute('href') || ''
      const text = inlineMarkdown(el)
      out += href && !href.startsWith('#') ? `[${text}](${href})` : text
    } else {
      out += inlineMarkdown(el)
    }
  }

  return out
}

function nextLine(el: Element): string {
  return inlineMarkdown(el)
    .split('\n')
    .map((line) => line.trim())
    .join('\n')
    .trim()
}

function blockMarkdown(el: Element): string {
  const tag = el.tagName

  if (tag === 'HR') return '---'
  if (tag === 'H1') return `# ${nextLine(el)}`
  if (tag === 'H2') return `## ${nextLine(el)}`
  if (tag === 'H3') return `### ${nextLine(el)}`

  if (tag === 'PRE') {
    return `\`\`\`\n${el.textContent?.replace(/\n$/, '') ?? ''}\n\`\`\``
  }

  if (tag === 'UL' || tag === 'OL') {
    return Array.from(el.children)
      .map((li) => `- ${nextLine(li)}`)
      .join('\n')
  }

  if (tag === 'BLOCKQUOTE') {
    return nextLine(el)
      .split('\n')
      .map((line) => `> ${line}`)
      .join('\n')
  }

  return nextLine(el)
}

const BLOCK_TAGS = new Set([
  'DIV',
  'P',
  'H1',
  'H2',
  'H3',
  'H4',
  'UL',
  'OL',
  'LI',
  'BLOCKQUOTE',
  'PRE',
  'HR',
])

function nodeInlineMarkdown(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return (node.textContent ?? '').replace(/\u200b/g, '')
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return ''

  const el = node as HTMLElement
  if (el.classList.contains('header-anchor')) return ''
  if (el.tagName === 'BR') return '\n'
  return inlineMarkdown(el)
}

export function serializeEditorMarkdown(contentRoot: Element): string {
  const blocks: string[] = []
  let inlineNodes: Node[] = []

  // 把连续的顶层行内节点（文本 / br / strong 等）合并成一个段落，
  // 避免 contenteditable 在第一段没有 div 包裹时被拆成多段。
  const flushInline = () => {
    if (!inlineNodes.length) return
    const text = inlineNodes.map(nodeInlineMarkdown).join('')
    const block = text
      .split('\n')
      .map((line) => line.trim())
      .join('\n')
      .trim()
    if (block) blocks.push(block)
    inlineNodes = []
  }

  for (const node of Array.from(contentRoot.childNodes)) {
    if (node.nodeType === Node.TEXT_NODE) {
      inlineNodes.push(node)
      continue
    }
    if (node.nodeType !== Node.ELEMENT_NODE) continue

    const el = node as HTMLElement
    if (el.classList.contains('header-anchor')) continue

    if (BLOCK_TAGS.has(el.tagName)) {
      flushInline()
      const block = blockMarkdown(el)
      if (block.trim()) {
        blocks.push(block)
      } else if (el.tagName === 'DIV' || el.tagName === 'P') {
        // 保留空段落（Enter 两次形成的空白行），避免保存后间距变窄
        blocks.push('&nbsp;')
      }
    } else {
      inlineNodes.push(el)
    }
  }

  flushInline()

  // 去掉末尾多余的空段落
  while (blocks[blocks.length - 1] === '&nbsp;') blocks.pop()

  return `${blocks.join('\n\n')}\n`
}

/** 只序列化内容，不追加末尾换行（新建文章时用） */
export function serializeEditorBody(contentRoot: Element): string {
  return serializeEditorMarkdown(contentRoot).replace(/\n$/, '')
}
