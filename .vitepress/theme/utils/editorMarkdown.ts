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

export function serializeEditorMarkdown(contentRoot: Element): string {
  const blocks: string[] = []

  for (const node of Array.from(contentRoot.childNodes)) {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = (node.textContent ?? '').replace(/\u200b/g, '').trim()
      if (text) blocks.push(text)
      continue
    }
    if (node.nodeType !== Node.ELEMENT_NODE) continue

    const el = node as HTMLElement
    if (el.classList.contains('header-anchor')) continue

    const block = blockMarkdown(el)
    if (block.trim()) blocks.push(block)
  }

  return `${blocks.join('\n\n')}\n`
}

/** 只序列化内容，不追加末尾换行（新建文章时用） */
export function serializeEditorBody(contentRoot: Element): string {
  return serializeEditorMarkdown(contentRoot).replace(/\n$/, '')
}
