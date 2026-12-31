import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-settings'
// Bundled from @deepseek-ai/schemastery 3.21.1-alpha.1, src/index.ts.
import z from '@deepseek-ai/schemastery'
import { disableAutoSettingsForm } from '@miorin/dsh-plugin-knobs-ui/host'

export const Config = z.object({
  enabled: z.boolean().default(true).volatile(),
})

export function apply(ctx: Pick<Context, 'fiber' | 'inject'>): void {
  disableAutoSettingsForm(ctx)
}
