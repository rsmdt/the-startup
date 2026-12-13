import type { CommandRunInput, On } from 'claude-code'
import { expect, test } from 'claude-code/testing'

import type { Snapshot } from '../types'
import { countChangedLines, formatDuration, formatLine, modelLabel, parseConfig, unknownPlaceholders } from '../hooks/statusline'

const CONFIG_TEXT = `
# Statusline Configuration
format = "<path> <branch>  <lines>  <spec>"
plan = "max5x"

[thresholds.context]
warn = 50    # Amber warning
danger = 80

[thresholds.cost]
# warn = 2.00
danger = 7.5
`

const SNAPSHOT: Snapshot = {
  config: parseConfig(undefined, undefined),
  cwd: '/Users/ada/Code/personal/project',
  home: '/Users/ada',
  branch: 'main',
  isDirty: true,
  model: 'Opus 5.5',
  style: 'The Startup',
  contextTokens: 55_000,
  contextWindow: 200_000,
  costUsd: 6,
  durationMs: 90 * 60_000,
}

function text(snapshot: Snapshot, lines = { added: 0, removed: 0 }): string {
  return formatLine(snapshot, lines)
    .map(segment => segment.text)
    .join('')
}

test('the config file sets format, thresholds and plan cost defaults', async () => {
  const config = parseConfig(CONFIG_TEXT, undefined)

  expect(config).toEqual({
    format: '<path> <branch>  <lines>  <spec>',
    contextWarn: 50,
    contextDanger: 80,
    costWarn: 5,
    costDanger: 7.5,
  })
})

test('a missing config file falls back to the default format and the fallback plan', async () => {
  expect(parseConfig(undefined, undefined)).toEqual({
    format: '<path> <branch>  <model>  <context>  <session>  <help>',
    contextWarn: 70,
    contextDanger: 90,
    costWarn: 1.5,
    costDanger: 5,
  })
  expect(parseConfig(undefined, 'Claude Max 20x').costDanger).toBe(30)
})

test('the default format renders every part', async () => {
  expect(text(SNAPSHOT)).toBe('📁 ~/C/p/project ⎇ main*  🤖 Opus 5.5 (The Startup)  🧠 ⣿⣿⡇⠀⠀ 50%  🕐 1h 30m  💰 $6.00  ? for shortcuts')
})

test('empty placeholders leave no extra spaces', async () => {
  const snapshot = { ...SNAPSHOT, branch: null, costUsd: undefined, durationMs: 0, config: parseConfig(CONFIG_TEXT, undefined) }

  expect(text(snapshot)).toBe('📁 ~/C/p/project')
  expect(text({ ...snapshot, cwd: '/Users/ada/.start/specs/005-auth' }, { added: 12, removed: 3 })).toBe('📁 ~/./s/005-auth  +12/-3  📋 005')
})

test('thresholds colour the context bar and the cost', async () => {
  const tones = formatLine({ ...SNAPSHOT, contextTokens: 150_000 }, { added: 0, removed: 0 })
    .filter(segment => /%|\$/.test(segment.text))
    .map(segment => segment.tone)

  expect(tones).toEqual(['error', 'error'])
})

test('edits count their diff lines and a created file counts its content', async () => {
  expect(countChangedLines({ structuredPatch: [{ lines: [' a', '-b', '+c', '+d'] }] })).toEqual({ added: 2, removed: 1 })
  expect(countChangedLines({ type: 'create', content: 'one\ntwo\n', structuredPatch: [] })).toEqual({ added: 2, removed: 0 })
  expect(countChangedLines({ stdout: '' })).toBeUndefined()
})

test('labels, durations and unknown placeholders', async () => {
  expect(modelLabel('claude-opus-5-5')).toBe('Opus 5.5')
  expect(modelLabel('claude-sonnet-4-20250514')).toBe('Sonnet 4')
  expect(modelLabel('Opus 4.6')).toBe('Opus 4.6')
  expect(formatDuration(20_000)).toBe('<1m')
  expect(formatDuration(120 * 60_000)).toBe('2h')
  expect(unknownPlaceholders('<path> <nope> <help>')).toEqual(['<nope>'])
})

const STATUS_LINE = {
  plugin: 'statusline',
  surface: 'terminal',
  component: 'StatusLine',
  props: { text: null, isManaged: false, isWorking: false, maxRows: 3, columns: 120 },
} as const

function answerEngine(on: On, config: string | undefined) {
  const stored = new Map<string, unknown>()
  on('store.get', (_, e) => ({ value: stored.get(e.key) }))
  on('store.set', (_, e) => {
    stored.set(e.key, e.value)
    return { value: { isSet: true, version: 1 } }
  })
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.cwd', () => ({ value: '/Users/ada/Code/project' }))
  on('session.model', () => ({ value: 'claude-opus-5-5' }))
  on('session.usage', () => ({ value: { startedAt: 0, context: { tokens: 0, window: 200_000 }, rateLimits: [] } }))
  on('clock.now', () => ({ value: 5 * 60_000 }))
  on('clock.every', () => ({ value: undefined }))
  on('env.get', () => ({ value: '/Users/ada' }))
  on('settings.read', () => ({ value: { outputStyle: 'start:The Startup' } }))
  on('fs.read', () => {
    if (config === undefined) throw new Error('ENOENT')
    return { value: config }
  })
  on('vcs.detect', () => ({
    vcs: 'git',
    root: '/Users/ada/Code/project',
    mainRoot: null,
    revision: 'abc123',
    branch: 'main',
    defaultBranch: 'main',
    remote: null,
  }))
  on('process.run', () => ({ value: { exitCode: 1, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }))
}

async function settle() {
  for (let tick = 0; tick < 20; tick += 1) await Promise.resolve()
}

test('a missing config file draws the default format', async ($, on) => {
  answerEngine(on, undefined)
  await $.session.start({ cwd: '/Users/ada/Code/project', surface: 'terminal', isInteractive: true })
  await settle()

  const ui = await $.ui.mount(STATUS_LINE)
  const line = await ui.find({ type: 'Text', text: /Opus 5\.5/ })
  expect(await ui.keepsBeneath()).toBe(false)
  expect(line?.text).toBe('📁 ~/C/project ⎇ main*  🤖 Opus 5.5 (The Startup)  🧠 ⣿⠀⠀⠀⠀ 22%  🕐 5m  ? for shortcuts')
  await ui.unmount()
})

test('an edit adds its diff lines to <lines>', async ($, on) => {
  answerEngine(on, 'format = "<lines>"')
  on('tool.call', () => ({ result: { structuredPatch: [{ lines: [' a', '-b', '+c', '+d'] }] } }))
  await $.session.start({ cwd: '/Users/ada/Code/project', surface: 'terminal', isInteractive: true })
  await $.tool.call({ tool: 'Edit', file_path: '/Users/ada/Code/project/a.ts', old_string: 'b', new_string: 'c\nd' })
  await settle()

  const ui = await $.ui.mount(STATUS_LINE)
  expect(await ui.keepsBeneath()).toBe(false)
  expect((await ui.find({ type: 'Text', text: /\+2/ }))?.text).toBe('+2/-1')
  await ui.unmount()
})

test('the status line draws the configured format on the terminal', async ($, on) => {
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.cwd', () => ({ value: '/Users/ada/Code/project' }))
  on('session.model', () => ({ value: 'claude-opus-5-5' }))
  on('session.usage', () => ({ value: { startedAt: 0, context: { tokens: 0, window: 200_000 }, rateLimits: [] } }))
  on('clock.now', () => ({ value: 5 * 60_000 }))
  on('env.get', () => ({ value: '/Users/ada' }))
  on('settings.read', () => ({ value: {} }))
  on('fs.read', () => ({ value: 'format = "<path> <branch> <session>"' }))
  on('clock.every', () => ({ value: undefined }))
  on('vcs.detect', () => ({
    vcs: 'git',
    root: '/Users/ada/Code/project',
    mainRoot: null,
    revision: 'abc123',
    branch: 'feat/x',
    defaultBranch: 'main',
    remote: null,
  }))
  on('process.run', () => ({ value: { exitCode: 1, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }))

  await $.session.start({ cwd: '/Users/ada/Code/project', surface: 'terminal', isInteractive: true })

  const ui = await $.ui.mount({
    plugin: 'statusline',
    surface: 'terminal',
    component: 'StatusLine',
    props: { text: null, isManaged: false, isWorking: false, maxRows: 3, columns: 120 },
  })

  expect((await ui.find({ type: 'Text', text: /feat\/x/ }))?.text).toBe('📁 ~/C/project ⎇ feat/x* 🕐 5m')
  expect(await ui.keepsBeneath()).toBe(false)
  await ui.unmount()
})

test('/start-statusline off hides the line and on brings it back', async ($, on) => {
  answerEngine(on, 'format = "<branch>"')
  await $.session.start({ cwd: '/Users/ada/Code/project', surface: 'terminal', isInteractive: true })
  await settle()

  expect((await $.command.run(toggle('off'))).text).toBe('Status line off.')
  const hidden = await $.ui.mount(STATUS_LINE)
  expect(await hidden.keepsBeneath()).toBe(true)
  await hidden.unmount()

  expect((await $.command.run(toggle(''))).text).toBe(
    'Status line is off. Use /start-statusline on or /start-statusline off.',
  )
  expect((await $.command.run(toggle('on'))).text).toBe('Status line on.')
  const shown = await $.ui.mount(STATUS_LINE)
  expect(await shown.keepsBeneath()).toBe(false)
  await shown.unmount()
})


function toggle(args: string): CommandRunInput {
  return {
    command: 'start-statusline',
    args,
    origin: { kind: 'composer' },
    presentation: { isFullscreen: false, columns: 120 },
  }
}
