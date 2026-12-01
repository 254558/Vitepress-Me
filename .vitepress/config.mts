import { defineConfig } from "vitepress";
import tailwindcss from '@tailwindcss/vite'
import fs from 'node:fs/promises'
import path from 'node:path'

// 本地开发时的文章读写接口（仅 npm run dev 可用）
function articleApiPlugin() {
  return {
    name: 'vitepress-article-api',
    configureServer(server: any) {
      const postsDir = path.resolve(process.cwd(), 'posts')

      function sendJson(res: any, status: number, data: unknown) {
        res.statusCode = status
        res.setHeader('Content-Type', 'application/json; charset=utf-8')
        res.end(JSON.stringify(data))
      }

      function resolvePostFile(raw: unknown) {
        const rel = typeof raw === 'string' ? raw : ''
        if (!rel.startsWith('posts/') || !rel.endsWith('.md')) {
          throw new Error('非法文章路径')
        }
        const normalized = path.posix.normalize(rel)
        const filePath = path.resolve(process.cwd(), normalized)
        if (path.dirname(filePath) !== postsDir) {
          throw new Error('非法文章路径')
        }
        return filePath
      }

      function readJsonBody(
        req: any,
        res: any,
        callback: (payload: any) => Promise<void>,
        limit = 2 * 1024 * 1024,
      ) {
        let body = ''
        let tooLarge = false

        req.setEncoding('utf8')
        req.on('data', (chunk: string) => {
          if (tooLarge) return
          body += chunk
          if (body.length > limit) {
            tooLarge = true
            sendJson(res, 413, { error: '内容太大' })
          }
        })

        req.on('end', async () => {
          if (tooLarge || res.writableEnded) return
          try {
            const payload = JSON.parse(body || '{}')
            await callback(payload)
          } catch (error) {
            sendJson(res, 400, {
              error: error instanceof Error ? error.message : '请求失败',
            })
          }
        })
      }

      // 新增文章
      server.middlewares.use('/__new-article', (req: any, res: any) => {
        if (req.method !== 'POST') {
          sendJson(res, 405, { error: 'Method Not Allowed' })
          return
        }

        readJsonBody(req, res, async (payload) => {
          const rawTitle = typeof payload.title === 'string' ? payload.title : ''
          const rawContent =
            typeof payload.content === 'string' ? payload.content : ''

          const safeTitle = rawTitle
            .trim()
            .replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 120)

          if (!safeTitle) throw new Error('标题不能为空')
          if (!rawContent.trim()) throw new Error('正文不能为空')

          const filePath = path.resolve(postsDir, `${safeTitle}.md`)
          if (path.dirname(filePath) !== postsDir) {
            throw new Error('标题不合法')
          }

          await fs.mkdir(postsDir, { recursive: true })

          const exists = await fs
            .access(filePath)
            .then(() => true)
            .catch(() => false)
          if (exists) {
            sendJson(res, 409, { error: '同名文章已存在，请换个标题' })
            return
          }

          const text = rawContent.trim()
          const markdown = /^#\s/.test(text)
            ? `${text}\n`
            : `# ${safeTitle}\n\n${text}\n`

          await fs.writeFile(filePath, markdown, 'utf8')

          sendJson(res, 200, {
            ok: true,
            file: `posts/${safeTitle}.md`,
            url: `/posts/${encodeURIComponent(safeTitle)}.html`,
          })
        })
      })

      // 读取 / 保存 / 删除已有文章
      server.middlewares.use('/__article', (req: any, res: any) => {
        if (req.method === 'GET') {
          ;(async () => {
            try {
              const url = new URL(req.url || '/', 'http://localhost')
              const filePath = resolvePostFile(url.searchParams.get('path'))
              const content = await fs.readFile(filePath, 'utf8')
              sendJson(res, 200, { content })
            } catch (error) {
              const code = (error as NodeJS.ErrnoException)?.code === 'ENOENT' ? 404 : 400
              sendJson(res, code, {
                error: code === 404 ? '文章不存在' : (error as Error).message,
              })
            }
          })()
          return
        }

        if (req.method !== 'POST' && req.method !== 'DELETE') {
          sendJson(res, 405, { error: 'Method Not Allowed' })
          return
        }

        readJsonBody(req, res, async (payload) => {
          const filePath = resolvePostFile(payload.path)
          const exists = await fs
            .access(filePath)
            .then(() => true)
            .catch(() => false)
          if (!exists) {
            sendJson(res, 404, { error: '文章不存在' })
            return
          }

          if (req.method === 'DELETE') {
            await fs.unlink(filePath)
            sendJson(res, 200, { ok: true })
            return
          }

          const content = typeof payload.content === 'string' ? payload.content : ''
          if (!content.trim()) throw new Error('内容不能为空')

          await fs.writeFile(filePath, content, 'utf8')
          sendJson(res, 200, { ok: true })
        })
      })

      // 把导出的长图保存到 public/exports/
      server.middlewares.use('/__export', (req: any, res: any) => {
        if (req.method !== 'POST') {
          sendJson(res, 405, { error: 'Method Not Allowed' })
          return
        }

        readJsonBody(
          req,
          res,
          async (payload) => {
            const title =
              typeof payload.title === 'string' ? payload.title : ''
            const dataUrl =
              typeof payload.dataUrl === 'string' ? payload.dataUrl : ''

            const match = dataUrl.match(/^data:image\/png;base64,(.+)$/)
            if (!match) throw new Error('图片数据不合法')

            const buffer = Buffer.from(match[1] as string, 'base64')
            if (!buffer.length) throw new Error('图片数据为空')
            if (buffer.length > 30 * 1024 * 1024) {
              throw new Error('图片太大')
            }

            const safeTitle =
              title
                .trim()
                .replace(/[\\/:*?"<>|\u0000-\u001f\u200b]/g, ' ')
                .replace(/\s+/g, ' ')
                .trim()
                .slice(0, 120) || 'article'

            const exportsDir = path.resolve(
              process.cwd(),
              'public',
              'exports',
            )
            const filePath = path.resolve(exportsDir, `${safeTitle}.png`)
            if (path.dirname(filePath) !== exportsDir) {
              throw new Error('标题不合法')
            }

            await fs.mkdir(exportsDir, { recursive: true })
            await fs.writeFile(filePath, buffer)

            sendJson(res, 200, {
              ok: true,
              file: `public/exports/${safeTitle}.png`,
              url: `/exports/${encodeURIComponent(`${safeTitle}.png`)}`,
            })
          },
          30 * 1024 * 1024,
        )
      })
    },
  }
}

export default defineConfig({
  lang: "zh-CN",
  title: "知乎",
  description: "个人翻译文章展示",
  appearance: false,
  ignoreDeadLinks: true,
  vite: {
    plugins: [tailwindcss(), articleApiPlugin()],
  },

  themeConfig: {
    outlineTitle: "目录",
    docFooter: {
      prev: "上一篇",
      next: "下一篇",
    },
  },

  markdown: {
    theme: "github-dark",
    lineNumbers: true,
    math: true,
    // 单个换行也渲染成换行，保证中英文各占一行
    config: (md) => {
      md.options.breaks = true
    },
  },
});
