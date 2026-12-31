import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import * as host from '@miorin/dsh-claudelike-ui'
import {
  createTestConfigForm,
  createTestContext,
  installDomEnvironment,
  loadClientBundle,
} from '@miorin/dsh-plugin-test-kit'

const pkgName = '@miorin/dsh-claudelike-ui'
const id = 'dsh-claudelike-ui'

test('Host validates the volatile enabled preference and leaves presentation to the detail page', async () => {
  assert.equal(host.Config({}).enabled.get(), true)
  assert.equal(host.Config({ enabled: false }).enabled.get(), false)
  assert.throws(() => host.Config({ enabled: '0' }), /enabled expected/)

  const fiber = {}
  const settings = []
  host.apply({
    fiber,
    inject(services, callback) {
      if (services[0] !== 'settings') return
      callback({
        effect: run => run(),
        settings: { configure(options, owner) { assert.equal(owner, fiber); settings.push(options) } },
      })
    },
  })
  assert.deepEqual(settings, [{ auto: false }])
})

test('the Client loads lazily and controls the skin only from the plugin detail page', async () => {
  const dom = installDomEnvironment({ fromUrl: import.meta.url })
  const loaded = loadClientBundle(new URL('../client.js', import.meta.url), {
    expectedId: pkgName,
  })
  const roots = loaded.createRootManager()
  try {
    assert.deepEqual(Object.keys(loaded.plugin).sort(), ['apply', 'inject'])
    assert.deepEqual([...loaded.plugin.inject], ['theme', 'slots', 'locale', 'configForms'])

    let activeTokens: Record<string, { light: string; dark: string }> | undefined
    const ctx = createTestContext({
      activeLocale: 'en',
      services: {
        theme: {
          overrideTokens(source: string, tokens: Record<string, { light: string; dark: string }>) {
            assert.equal(source, id)
            assert.equal(activeTokens, undefined)
            activeTokens = tokens
            return () => { activeTokens = undefined }
          },
        },
      },
    })
    const form = ctx.configForms.register(id, createTestConfigForm({ enabled: true }))
    loaded.plugin.apply(ctx)
    assert.equal(form.writes.length, 0)

    const localeDicts = ctx.locale.getNamespace('settings.claudeSkin')
    assert.ok(localeDicts)
    assert.equal(localeDicts.en.title, 'Claude-like UI')
    const styles = () => [...document.head.querySelectorAll('style')]
    assert.equal(ctx.slots.size, 1)
    const entry = ctx.slots.require('plugins.bundle.config')
    assert.equal(entry.options.key, pkgName)
    assert.equal(entry.options.locale, 'settings.claudeSkin')
    assert.equal(typeof entry.component, 'function')

    const summary = roots.mountSlot(entry, { locale: ctx.locale, ownerProps: { view: 'summary' } })
    assert.ok(!summary.container.firstChild)
    const mounted = roots.mountSlot(entry, { locale: ctx.locale, ownerProps: { view: 'page' } })
    const switchEl = mounted.container.querySelector('button[role="switch"]') as HTMLButtonElement | null
    assert.ok(switchEl)
    assert.equal(switchEl.getAttribute('aria-checked'), 'true')
    assert.equal(switchEl.getAttribute('aria-label'), 'Claude-like UI')
    assert.ok(!mounted.container.querySelector('.knobs-note'))
    form.setRejectWrites(true)
    await roots.act(async () => { switchEl.click() })
    assert.equal(mounted.container.querySelector('[role=alert]')?.textContent, localeDicts.en.saveFailed)
    assert.equal(switchEl.getAttribute('aria-checked'), 'true')
    assert.ok(activeTokens)
    form.setRejectWrites(false)
    await roots.act(async () => { switchEl.click() })
    assert.ok(!mounted.container.querySelector('[role=alert]'))
    assert.equal(activeTokens, undefined)
    assert.equal(styles().length, 0)
    assert.deepEqual(form.getSnapshot().user, { enabled: false })
    assert.equal(switchEl.getAttribute('aria-checked'), 'false')
    roots.act(() => form.replaceValue({ enabled: true }))
    assert.ok(activeTokens)
    assert.equal(dom.localStorage.getItem('dsh-claudelike-ui.enabled'), null)
    assert.equal(switchEl.getAttribute('aria-checked'), 'true')

    const palette = {
      '--dsw-alias-bg-base': { light: '#FAF9F5', dark: '#262624' },
      '--dsw-specific-sidebar-fill': { light: '#F5F4ED', dark: '#1F1E1D' },
      '--dsw-alias-brand-primary': { light: '#AD4E32', dark: '#C6613F' },
      '--dsw-alias-button-primary-fill': { light: '#AD4E32', dark: '#B85636' },
      '--dsw-alias-button-primary-hover': { light: '#923E28', dark: '#C6613F' },
      '--dsw-alias-button-info-fill': { light: '#AD4E32', dark: '#C6613F' },
      '--dsw-alias-button-info-hover': { light: '#923E28', dark: '#D97757' },
      '--dsw-alias-label-primary-foreground': { light: '#FFFFFF', dark: '#FFFFFF' },
      '--dsw-alias-switch-thumb': { light: '#FFFFFF', dark: '#C2C0B6' },
      '--dsw-specific-sidebar-tint': {
        light: 'color-mix(in srgb, var(--dsw-specific-sidebar-fill) 45%, transparent)',
        dark: 'color-mix(in srgb, var(--dsw-specific-sidebar-fill) 55%, transparent)',
      },
      '--dsw-specific-sidebar-wash-top': { light: 'rgb(217 119 87 / 0.05)', dark: 'rgb(217 119 87 / 0.05)' },
      '--dsw-specific-sidebar-wash-bottom': { light: 'rgb(176 174 165 / 0.07)', dark: 'rgb(20 20 19 / 0.14)' },
    }
    for (const [token, modes] of Object.entries(palette)) {
      assert.deepEqual({ ...activeTokens[token] }, modes, token)
    }
    const lum = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
        .map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const contrast = (a: string, b: string) => {
      const [la, lb] = [lum(a), lum(b)]
      return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
    }
    for (const mode of ['light', 'dark'] as const) {
      assert.ok(contrast(activeTokens['--dsw-alias-label-primary-foreground'][mode], activeTokens['--dsw-alias-brand-primary'][mode]) >= 3)
      assert.ok(contrast(activeTokens['--dsw-alias-label-primary-foreground'][mode], activeTokens['--dsw-alias-button-primary-fill'][mode]) >= 4.5)
      assert.ok(contrast(activeTokens['--dsw-alias-label-on-color'][mode], activeTokens['--dsw-alias-button-info-fill'][mode]) >= 3)
      assert.ok(contrast(activeTokens['--dsw-alias-label-on-color'][mode], activeTokens['--dsw-alias-button-info-hover'][mode]) >= 3)
    }
    assert.ok(contrast(activeTokens['--dsw-alias-switch-thumb'].dark, activeTokens['--dsw-alias-border-l3'].dark) >= 3)
    for (const { light, dark } of Object.values(activeTokens)) {
      assert.equal(typeof light, 'string')
      assert.equal(typeof dark, 'string')
    }
    assert.equal(styles().length, 1)
    const style = styles().find(item => item.dataset.pluginCss === `${id}/claude-ui.css`)
    assert.ok(style)
    assert.equal(style.dataset.plugin, id)
    const fonts = ['figtree-var-latin.woff2', 'source-serif-4-var-latin.woff2', 'jetbrains-mono-400-latin.woff2']
    const embeddedFonts = [...(style.textContent ?? '').matchAll(/data:font\/woff2;base64,([A-Za-z0-9+/=]+)/g)]
    assert.equal(embeddedFonts.length, fonts.length)
    for (const [index, filename] of fonts.entries()) {
      const font = await readFile(new URL(`../assets/fonts/${filename}`, import.meta.url))
      assert.deepEqual(Buffer.from(embeddedFonts[index][1], 'base64'), font)
    }

    roots.unmountAll()
    ctx.disposeSync()
    ctx.assertClean()
    assert.equal(styles().length, 0)
    assert.equal(activeTokens, undefined)
  } finally {
    roots.unmountAll()
    dom.restore()
  }
})

test('a skin turned off before the move stays off until re-enabled from the detail page', async () => {
  const key = 'dsh-claudelike-ui.enabled'
  const dom = installDomEnvironment({ fromUrl: import.meta.url, initialStorage: { [key]: '0' } })
  const loaded = loadClientBundle(new URL('../client.js', import.meta.url), { expectedId: pkgName })
  const roots = loaded.createRootManager()
  let mounts = 0
  const ctx = createTestContext({ services: {
    theme: { overrideTokens() { mounts++; return () => {} } },
  } })
  try {
    loaded.plugin.apply(ctx)
    const panel = roots.mountSlot(ctx.slots.require('plugins.bundle.config'), {
      locale: ctx.locale, ownerProps: { view: 'page' },
    })
    const toggle = panel.container.querySelector<HTMLButtonElement>('button[role="switch"]')
    assert.ok(toggle)
    assert.equal(toggle.getAttribute('aria-checked'), 'false')
    assert.equal(mounts, 0)
    assert.equal(toggle.disabled, true)
    const form = ctx.configForms.get(id)
    await roots.act(async () => {
      form.publish({ status: 'ready', value: { enabled: true }, base: { enabled: true }, revision: 9 })
    })
    assert.deepEqual(form.writes, [{ kind: 'mutate', expectedRevision: 9,
      ops: [{ op: 'set', path: ['enabled'], value: false }],
    }])
    assert.equal(dom.localStorage.getItem(key), null)
    assert.equal(mounts, 0)
    assert.equal(toggle.disabled, false)
    await roots.act(async () => { toggle.click() })
    assert.equal(mounts, 1)
    assert.equal(form.getSnapshot().user.enabled, true)
    assert.equal(dom.localStorage.getItem(key), null)
  } finally {
    roots.unmountAll()
    ctx.disposeSync()
    ctx.assertClean()
    dom.restore()
  }
})

test('explicit Host choices beat an old off switch and corrupt keys never seed the profile', () => {
  const key = 'dsh-claudelike-ui.enabled'
  const dom = installDomEnvironment({ fromUrl: import.meta.url })
  try {
    for (const value of ['0', 'invalid']) {
      dom.localStorage.setItem(key, value)
      const ctx = createTestContext({ services: { theme: { overrideTokens: () => () => {} } } })
      const form = ctx.configForms.register(id, createTestConfigForm({ enabled: true }, {
        user: value === '0' ? { enabled: true } : {},
      }))
      loadClientBundle(new URL('../client.js', import.meta.url), { expectedId: pkgName }).plugin.apply(ctx)
      assert.ok(document.querySelector('style[data-plugin]'))
      assert.equal(form.writes.length, 0)
      ctx.disposeSync()
      ctx.assertClean()
    }
  } finally {
    dom.restore()
  }
})
