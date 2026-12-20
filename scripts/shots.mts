import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { byLabel, byText, type CustomShotContext } from '@miorin/dsh-plugin-shots'

const prompt = 'Show me how semantic color tokens support both themes.'
const reply = [
  '## Theme tokens',
  '',
  'A semantic token gives the same UI role a suitable color in both modes. The canvas uses a warm paper tone in light mode and charcoal in dark mode.',
  '',
  '```css',
  '.canvas {',
  '  background: var(--dsw-alias-bg-base);',
  '  color: var(--dsw-alias-label-primary);',
  '}',
  '```',
].join('\n')

export default async function run(ctx: CustomShotContext) {
  const scratch = await mkdtemp(join(tmpdir(), 'dsh-claudelike-shots-'))
  try {
    const home = join(scratch, 'home')
    const workspace = join(scratch, 'Theme preview')
    await mkdir(workspace, { recursive: true })
    await ctx.prepare(home, workspace, ctx.pluginDir, !ctx.prebuilt)
    await ctx.withEnvironment(
      { home, workspace, pluginDir: ctx.pluginDir },
      { model: { title: 'Theme tokens', reply } },
      'light',
      'en',
      async url => {
        const page = await ctx.open(url, { scheme: 'light', viewport: { width: 1280, height: 760, mobile: false } })
        try {
          const input = '[data-composer-input="true"]'
          const title = '[data-phase="hero"] [class*="_headline"] > [class*="_titleGroup"] > :first-child'
          const send = `(${byLabel('Send message')}) ?? (${byLabel('发送消息')})`
          const consent = `(${byText('Continue', '[role="dialog"] button')}) ?? (${byText('继续', '[role="dialog"] button')})`
          await page.waitFor(`document.querySelector('${input}') && Boolean(document.querySelector('style[data-plugin="dsh-claudelike-ui"]'))`, 30_000)
          if (await page.eval(`Boolean(${consent})`)) {
            await page.click(consent)
            await page.waitFor(`document.querySelector('[role="dialog"]') === null`, 10_000)
          }
          await page.waitFor(`Boolean(document.querySelector('${title}'))`, 8000)

          async function setScheme(scheme: 'light' | 'dark') {
            await page.session.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] })
            await page.waitFor(`document.body.hasAttribute('data-ds-dark-theme') === ${scheme === 'dark'}`, 8000)
          }

          for (const scheme of ['light', 'dark'] as const) {
            await setScheme(scheme)
            const weight = await page.eval(`getComputedStyle(document.querySelector('${title}')).fontWeight`)
            if (weight !== '300') throw new Error(`${scheme} welcome title has font weight ${weight}, expected 300`)
          }

          await setScheme('light')
          await page.typeInto(input, prompt)
          await page.waitFor(`(${send})?.disabled === false`, 8000)
          const sendColors = {
            light: { fill: 'rgb(173, 78, 50)', hover: 'rgb(146, 62, 40)' },
            dark: { fill: 'rgb(198, 97, 63)', hover: 'rgb(217, 119, 87)' },
          } as const
          for (const scheme of ['light', 'dark'] as const) {
            await setScheme(scheme)
            await page.waitFor(`getComputedStyle(${send}).backgroundColor === '${sendColors[scheme].fill}'`, 8000)
            await page.hover(send)
            await page.waitFor(`getComputedStyle(${send}).backgroundColor === '${sendColors[scheme].hover}'`, 8000)
            await page.session.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1, y: 1 })
          }

          await setScheme('light')
          await page.click(send)
          await page.waitFor(`document.querySelector('[data-code-wrap] pre')?.textContent.includes('--dsw-alias-bg-base')`, 25_000)
          await page.waitFor(`(${send}) !== null`, 15_000)
          await page.eval('document.activeElement?.blur()')
          await page.session.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1, y: 1 })

          const canvases: Record<string, string> = {}
          for (const scheme of ctx.themes) {
            await setScheme(scheme)
            await page.eval('document.fonts.ready.then(() => true)')
            const styles = await page.eval(`(() => {
              const css = getComputedStyle(document.body)
              const bubble = getComputedStyle(document.querySelector('[data-message-bubble]'))
              return { canvas: css.getPropertyValue('--dsw-alias-bg-base').trim(), messageRadius: bubble.borderRadius }
            })()`) as { canvas: string, messageRadius: string }
            if (styles.messageRadius !== '18px') throw new Error(`${scheme} message bubble has radius ${styles.messageRadius}, expected 18px`)
            canvases[scheme] = styles.canvas
            await page.shot(join(ctx.outputDir, `preview-${scheme}.png`))
          }
          if (ctx.themes.length === 2 && (!canvases.light || !canvases.dark || canvases.light === canvases.dark)) {
            throw new Error('The canvas color did not switch')
          }

          const { consoleErrors, exceptions, logErrors } = page.errors()
          const errors = [...exceptions, ...logErrors, ...consoleErrors.filter(message => message.startsWith('error:'))]
          if (errors.length > 0) throw new Error(`Browser errors:\n${errors.join('\n')}`)
        } finally {
          await page.close()
        }
      },
    )
  } finally {
    await rm(scratch, { recursive: true, force: true })
  }
  return { outDir: 'docs/images' }
}
