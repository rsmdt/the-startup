import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, Timer } from 'claude-code'

import type { Lines, Snapshot } from '../types'
import {
  CONFIG_PATH,
  countChangedLines,
  formatLine,
  modelLabel,
  parseConfig,
  styleLabel,
  unknownPlaceholders,
} from './statusline'

const REFRESH_MS = 60_000
const EDIT_TOOLS = new Set(['Edit', 'Write'])
const COMMAND = 'start-statusline'
const OFF_KEY = 'isOff'

const snapshotAtom = atom({ plugin: 'statusline', key: 'snapshot' } as const, null as Snapshot | null)
const linesAtom = atom({ plugin: 'statusline', key: 'lines' } as const, { added: 0, removed: 0 } as Lines)
const isOffAtom = atom({ plugin: 'statusline', key: 'isOff' } as const, false)

let ticker: Timer | undefined
let refreshing: Promise<void> | undefined
let isRefreshQueued = false
let warnedFormat: string | undefined

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const started = await next(e)
    ticker?.cancel()
    ticker = $.clock.every(REFRESH_MS, () => requestRefresh($))
    const isOff = (await $.store.get(OFF_KEY)) === true
    await update($, isOffAtom, () => isOff)
    await $.command.register({ name: COMMAND, description: 'Turn the status line on or off', argumentHint: 'on|off' })
    requestRefresh($)

    return started
  })

  on('command.run', { command: COMMAND }, async ($, e) => {
    const choice = e.args.trim().toLowerCase()
    if (choice !== 'on' && choice !== 'off') {
      const isOff = await read($, isOffAtom)

      return { text: `Status line is ${isOff ? 'off' : 'on'}. Use /${COMMAND} on or /${COMMAND} off.` }
    }

    const isOff = choice === 'off'
    await $.store.set(OFF_KEY, isOff)
    await update($, isOffAtom, () => isOff)

    return { text: `Status line ${choice}.` }
  })

  on('prompt.submit', ($, e, next) => {
    requestRefresh($)

    return next(e)
  })

  on('turn.complete', ($, e, next) => {
    requestRefresh($)

    return next(e)
  })

  on('tool.call', async ($, e, next) => {
    const answered = await next(e)
    const changed = EDIT_TOOLS.has(e.tool) && 'result' in answered && !answered.isError ? countChangedLines(answered.result) : undefined

    if (changed && (changed.added || changed.removed)) {
      await update($, linesAtom, lines => ({ added: lines.added + changed.added, removed: lines.removed + changed.removed }), {
        lasts: 'transcript',
      })
    }
    if (!e.agentId) requestRefresh($)

    return answered
  })

  on('ui.render', { component: 'StatusLine' }, async ($, e, next) => {
    if (e.props.isManaged || e.props.maxRows === 0 || (await read($, isOffAtom))) return next(e)

    const snapshot = await read($, snapshotAtom)
    if (!snapshot) return next(e)

    const { Box, Text } = $.ui.resolve(e)
    const segments = formatLine(snapshot, await read($, linesAtom))

    return (
      <Box>
        <Text wrap="truncate-end">
          {segments.map(segment => (
            <Text color={segment.tone} italic={segment.isItalic}>
              {segment.text}
            </Text>
          ))}
        </Text>
      </Box>
    )
  })
}

function requestRefresh($: EngineInterface): void {
  if (refreshing) {
    isRefreshQueued = true
    return
  }

  refreshing = refresh($)
    .catch(() => undefined)
    .finally(() => {
      refreshing = undefined
      if (!isRefreshQueued) return

      isRefreshQueued = false
      requestRefresh($)
    })
}

async function refresh($: EngineInterface): Promise<void> {
  const [cwd, home, model, usage, now, settings] = await Promise.all([
    $.session.cwd(),
    $.env.get('HOME'),
    $.session.model(),
    $.session.usage(),
    $.clock.now(),
    $.settings.read(),
  ])
  const [configText, git] = await Promise.all([readConfig($, home), readGit($, cwd)])
  const config = parseConfig(configText, accountPlan(settings))

  warnUnknownPlaceholders($, config.format)
  await update($, snapshotAtom, () => ({
    config,
    cwd,
    home: home ?? '',
    ...git,
    model: modelLabel(model),
    style: styleLabel(settings.outputStyle),
    contextTokens: usage.context.tokens ?? 0,
    contextWindow: usage.context.window,
    costUsd: usage.cost?.usd,
    durationMs: now - usage.startedAt,
  }))
}

async function readConfig($: EngineInterface, home: string | undefined): Promise<string | undefined> {
  if (!home) return undefined

  return $.fs.read(`${home}/${CONFIG_PATH}`).catch(() => undefined)
}

async function readGit($: EngineInterface, cwd: string): Promise<{ branch: string | null; isDirty: boolean }> {
  const copy = await $.vcs.detect({ path: cwd }).catch(() => null)
  if (!copy) return { branch: null, isDirty: false }

  const diff = await $.process.run(['git', 'diff', '--quiet', 'HEAD'], { cwd: copy.root }).catch(() => undefined)

  return { branch: copy.branch ?? 'HEAD', isDirty: diff?.exitCode === 1 }
}

function accountPlan(settings: unknown): string | undefined {
  const values = settings as { subscription?: { plan?: unknown }; plan?: unknown }
  const plan = values.subscription?.plan ?? values.plan

  return typeof plan === 'string' ? plan : undefined
}

function warnUnknownPlaceholders($: EngineInterface, format: string): void {
  if (format === warnedFormat) return

  warnedFormat = format
  const unknown = unknownPlaceholders(format)
  if (unknown.length) $.ui.toast(`statusline.toml names unknown placeholders: ${unknown.join(' ')}`)
}
