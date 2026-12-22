import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { byLabel, byText, workspaceName, type CustomShotContext, type ShotLocale, type Theme } from '@miorin/dsh-plugin-shots'

const css = ['```css', '.canvas {', '  background: var(--dsw-alias-bg-base);', '  color: var(--dsw-alias-label-primary);', '}', '```']
const demos = {
  zh: {
    title: '主题变量',
    prompt: '说说语义化颜色变量怎样同时支持深浅两种主题。',
    reply: ['## 主题变量', '', '同一个界面角色只用一个语义变量，由主题决定实际颜色。画布在浅色模式下是暖米白，在深色模式下是炭灰。', '', ...css].join('\n'),
  },
  en: {
    title: 'Theme tokens',
    prompt: 'Show me how semantic color tokens support both themes.',
    reply: ['## Theme tokens', '', 'A semantic token gives the same UI role a suitable color in both modes. The canvas uses a warm paper tone in light mode and charcoal in dark mode.', '', ...css].join('\n'),
  },
} as const

/** English keeps the established file names; Chinese adds a locale segment. */
const fileName = (locale: ShotLocale, scheme: string) => locale === 'en' ? `preview-${scheme}.png` : `preview-${locale}-${scheme}.png`

const sendColors = {
  light: { fill: 'rgb(173, 78, 50)', hover: 'rgb(146, 62, 40)' },
  dark: { fill: 'rgb(198, 97, 63)', hover: 'rgb(217, 119, 87)' },
} as const

export default async function run(ctx: CustomShotContext) {
  for (const locale of ctx.locales) {
    const canvases = []
    for (const scheme of ctx.themes) canvases.push(await capture(ctx, locale, scheme))
    if (canvases.some(canvas => canvas === '') || new Set(canvases).size !== canvases.length) throw new Error('The canvas color did not switch')
  }
  return { outDir: 'docs/images' }
}

/** Capture one theme in its own disposable profile and return its canvas color. */
async function capture(ctx: CustomShotContext, locale: ShotLocale, scheme: Theme): Promise<string> {
  const { title: demoTitle, prompt, reply } = demos[locale]
  const scratch = await mkdtemp(join(tmpdir(), 'dsh-claudelike-shots-'))
  try {
    const home = join(scratch, 'home')
    const workspace = join(scratch, locale === 'en' ? 'Theme preview' : workspaceName(locale))
    await mkdir(workspace, { recursive: true })
    await ctx.prepare(home, workspace, ctx.pluginDir, !ctx.prebuilt)
    return await ctx.withEnvironment(
      { home, workspace, pluginDir: ctx.pluginDir },
      { model: { title: demoTitle, reply } },
      scheme,
      locale,
      async url => {
        const page = await ctx.open(url, { scheme, viewport: { width: 1280, height: 760, mobile: false } })
        try {
          const input = '[data-composer-input="true"]'
          const title = '[data-phase="hero"] [class*="_headline"] > [class*="_titleGroup"] > :first-child'
          const send = `(${byLabel('Send message')}) ?? (${byLabel('发送消息')})`
          const consent = `(${byText('Continue', '[role="dialog"] button')}) ?? (${byText('继续', '[role="dialog"] button')})`
          await page.waitFor(`document.querySelector('${input}') && Boolean(document.querySelector('style[data-plugin="dsh-claudelike-ui"]'))`, 30_000)
          await page.waitFor(`Boolean(document.querySelector('${title}'))`, 8000)
          // The preview notice opens a moment after the page, and covers the composer until dismissed.
          const noticed = await page.waitFor(`Boolean(${consent})`, 5000).catch(() => false)
          if (noticed) {
            await page.click(consent)
            await page.waitFor(`document.querySelector('[role="dialog"]') === null`, 10_000)
          }
          await page.waitFor(`document.body.hasAttribute('data-ds-dark-theme') === ${scheme === 'dark'}`, 8000)
          const weight = await page.eval(`getComputedStyle(document.querySelector('${title}')).fontWeight`)
          if (weight !== '300') throw new Error(`${scheme} welcome title has font weight ${String(weight)}, expected 300`)

          await page.typeInto(input, prompt)
          await page.waitFor(`(${send})?.disabled === false`, 8000)
          await page.waitFor(`getComputedStyle(${send}).backgroundColor === '${sendColors[scheme].fill}'`, 8000)
          await page.hover(send)
          await page.waitFor(`getComputedStyle(${send}).backgroundColor === '${sendColors[scheme].hover}'`, 8000)
          await page.click(send)
          await page.waitFor(`document.querySelector('[data-code-wrap] pre')?.textContent.includes('--dsw-alias-bg-base')`, 25_000)
          await page.waitFor(`(${send}) !== null`, 15_000)
          await page.eval('document.activeElement?.blur()')
          await page.session.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1, y: 1 })
          await page.eval('document.fonts.ready.then(() => true)')
          const styles = await page.eval(`(() => {
            const css = getComputedStyle(document.body)
            const bubble = getComputedStyle(document.querySelector('[data-message-bubble]'))
            return { canvas: css.getPropertyValue('--dsw-alias-bg-base').trim(), messageRadius: bubble.borderRadius }
          })()`) as { canvas: string, messageRadius: string }
          if (styles.messageRadius !== '18px') throw new Error(`${scheme} message bubble has radius ${styles.messageRadius}, expected 18px`)
          await page.shot(join(ctx.outputDir, fileName(locale, scheme)))

          const { consoleErrors, exceptions, logErrors } = page.errors()
          const errors = [...exceptions, ...logErrors, ...consoleErrors.filter(message => message.startsWith('error:'))]
          if (errors.length > 0) throw new Error(`Browser errors:\n${errors.join('\n')}`)
          return styles.canvas
        } finally {
          await page.close()
        }
      },
    )
  } finally {
    await rm(scratch, { recursive: true, force: true })
  }
}
