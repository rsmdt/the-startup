import type { Lines, Segment, Snapshot, StatuslineConfig, Tone } from '../types'

export const CONFIG_PATH = '.config/the-agentic-startup/statusline.toml'

const DEFAULT_FORMAT = '<path> <branch>  <model>  <context>  <session>  <help>'
const COMPACTION_BUFFER_TOKENS = 45_000
const BAR_WIDTH = 5
const BAR_STEPS = 8
const BRAILLE = ['⠀', '⡀', '⡄', '⡆', '⡇', '⣇', '⣧', '⣷', '⣿']
const MAX_SPACE_RUN = 2

const PLAN_COSTS: Record<string, { warn: number; danger: number }> = {
  pro: { warn: 1.5, danger: 5 },
  max5x: { warn: 5, danger: 15 },
  max20x: { warn: 10, danger: 30 },
  api: { warn: 2, danger: 10 },
}

type Formatter = (snapshot: Snapshot, lines: Lines) => Segment[]

const FORMATTERS: Record<string, Formatter> = {
  path: snapshot => plain(abbreviatePath(snapshot.cwd, snapshot.home)),
  branch: snapshot => (snapshot.branch ? plain(`⎇ ${snapshot.branch}${snapshot.isDirty ? '*' : ''}`) : []),
  model: snapshot => plain(`🤖 ${snapshot.model} (${snapshot.style})`),
  context: formatContext,
  session: formatSession,
  lines: (_, lines) => formatLines(lines),
  spec: snapshot => formatSpec(snapshot.cwd),
  help: () => [{ text: '? for shortcuts', tone: 'inactive', isItalic: true }],
}

export function parseToml(text: string): Map<string, string> {
  const values = new Map<string, string>()
  let section = ''

  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue

    const header = trimmed.match(/^\[([A-Za-z0-9_.]+)\]/)
    if (header?.[1]) {
      section = header[1]
      continue
    }

    const pair = trimmed.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.+)$/)
    if (!pair?.[1] || !pair[2]) continue

    const key = section ? `${section}.${pair[1]}` : pair[1]
    if (!values.has(key)) values.set(key, unquote(pair[2]))
  }

  return values
}

export function parseConfig(text: string | undefined, accountPlan: string | undefined): StatuslineConfig {
  const values = parseToml(text ?? '')
  const plan = values.get('plan') ?? 'auto'
  const fallbackPlan = values.get('fallback_plan') ?? 'pro'
  const effectivePlan = plan === 'auto' ? (detectPlan(accountPlan) ?? fallbackPlan) : plan
  const planCosts = PLAN_COSTS[effectivePlan] ?? PLAN_COSTS.pro!

  return {
    format: values.get('format') ?? DEFAULT_FORMAT,
    contextWarn: toNumber(values.get('thresholds.context.warn'), 70),
    contextDanger: toNumber(values.get('thresholds.context.danger'), 90),
    costWarn: toNumber(values.get('thresholds.cost.warn'), planCosts.warn),
    costDanger: toNumber(values.get('thresholds.cost.danger'), planCosts.danger),
  }
}

export function unknownPlaceholders(format: string): string[] {
  return (format.match(/<[a-z]+>/g) ?? []).filter(token => !(token.slice(1, -1) in FORMATTERS))
}

export function modelLabel(model: string): string {
  const match = model.match(/^claude-([a-z]+)-(\d+(?:-\d{1,2})*)(?!\d)/)
  if (!match?.[1] || !match[2]) return model

  return `${match[1].charAt(0).toUpperCase()}${match[1].slice(1)} ${match[2].replaceAll('-', '.')}`
}

export function styleLabel(outputStyle: unknown): string {
  return typeof outputStyle === 'string' && outputStyle ? (outputStyle.split(':').at(-1) ?? outputStyle) : 'default'
}

export function countChangedLines(result: unknown): Lines | undefined {
  const written = result as { type?: string; content?: string; structuredPatch?: { lines: string[] }[] } | undefined
  if (!Array.isArray(written?.structuredPatch)) return undefined

  if (written.type === 'create' && written.structuredPatch.length === 0 && written.content) {
    return { added: written.content.replace(/\n$/, '').split('\n').length, removed: 0 }
  }

  const changed = written.structuredPatch.flatMap(hunk => hunk.lines)

  return {
    added: changed.filter(line => line.startsWith('+')).length,
    removed: changed.filter(line => line.startsWith('-')).length,
  }
}

export function formatLine(snapshot: Snapshot, lines: Lines): Segment[] {
  const segments = snapshot.config.format.split(/(<[a-z]+>)/).flatMap(part => {
    const formatter = FORMATTERS[part.match(/^<([a-z]+)>$/)?.[1] ?? '']

    return formatter ? formatter(snapshot, lines) : plain(part)
  })

  return trimEnds(collapseSpaces(segments))
}

export function formatDuration(ms: number): string {
  const totalMinutes = Math.floor(ms / 60_000)
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60

  if (hours > 0) return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`

  return minutes > 0 ? `${minutes}m` : '<1m'
}

function formatContext(snapshot: Snapshot): Segment[] {
  if (!snapshot.contextWindow) return []

  const percent = Math.min(
    100,
    Math.floor(((snapshot.contextTokens + COMPACTION_BUFFER_TOKENS) * 100) / snapshot.contextWindow),
  )
  const filled = Math.floor((percent * BAR_WIDTH * BAR_STEPS) / 100)
  const bar = Array.from({ length: BAR_WIDTH }, (_, cell) =>
    BRAILLE[Math.max(0, Math.min(BAR_STEPS, filled - cell * BAR_STEPS))],
  ).join('')

  return [
    { text: '🧠 ', tone: 'text' },
    { text: `${bar} ${percent}%`, tone: toneFor(percent, snapshot.config.contextWarn, snapshot.config.contextDanger, 'text') },
  ]
}

function formatSession(snapshot: Snapshot): Segment[] {
  const segments: Segment[] = []

  if (snapshot.durationMs > 0) segments.push({ text: `🕐 ${formatDuration(snapshot.durationMs)}`, tone: 'text' })

  if (snapshot.costUsd !== undefined) {
    segments.push({ text: segments.length ? '  💰 ' : '💰 ', tone: 'text' })
    segments.push({
      text: `$${snapshot.costUsd.toFixed(2)}`,
      tone: toneFor(snapshot.costUsd, snapshot.config.costWarn, snapshot.config.costDanger, 'success'),
    })
  }

  return segments
}

function formatLines(lines: Lines): Segment[] {
  if (lines.added === 0 && lines.removed === 0) return []

  return [
    { text: `+${lines.added}`, tone: 'success' },
    { text: '/', tone: 'text' },
    { text: `-${lines.removed}`, tone: 'error' },
  ]
}

function formatSpec(cwd: string): Segment[] {
  const id = cwd.match(/(?:\.start|docs)\/specs\/(\d+)-/)?.[1]

  return id ? plain(`📋 ${id}`) : []
}

function abbreviatePath(cwd: string, home: string): string {
  const isUnderHome = home !== '' && (cwd === home || cwd.startsWith(`${home}/`))
  const parts = (isUnderHome ? cwd.slice(home.length) : cwd).split('/').filter(Boolean)
  const shortened = parts.map((part, index) => `/${index < parts.length - 1 ? part.charAt(0) : part}`).join('')

  return `📁 ${isUnderHome ? '~' : ''}${shortened}`
}

function detectPlan(accountPlan: string | undefined): string | undefined {
  const plan = accountPlan?.toLowerCase() ?? ''
  if (/max.*20|20x/.test(plan)) return 'max20x'
  if (/max.*5|5x/.test(plan)) return 'max5x'
  if (plan.includes('pro')) return 'pro'
  if (plan.includes('api')) return 'api'

  return undefined
}

function toneFor(value: number, warn: number, danger: number, calm: Tone): Tone {
  if (value >= danger) return 'error'

  return value >= warn ? 'warning' : calm
}

function unquote(raw: string): string {
  const quoted = raw.match(/^"([^"]*)"/)

  return quoted ? (quoted[1] ?? '') : (raw.split('#')[0] ?? '').trim()
}

function toNumber(value: string | undefined, fallback: number): number {
  const parsed = Number(value)

  return value !== undefined && Number.isFinite(parsed) ? parsed : fallback
}

function plain(text: string): Segment[] {
  return [{ text, tone: 'text' }]
}

function collapseSpaces(segments: Segment[]): Segment[] {
  let spaceRun = 0

  return segments.map(segment => {
    let text = ''
    for (const char of segment.text) {
      spaceRun = char === ' ' ? spaceRun + 1 : 0
      if (spaceRun <= MAX_SPACE_RUN) text += char
    }

    return { ...segment, text }
  })
}

function trimEnds(segments: Segment[]): Segment[] {
  const hasText = (segment: Segment) => segment.text.trim() !== ''
  if (!segments.some(hasText)) return []

  const kept = segments.slice(segments.findIndex(hasText), segments.findLastIndex(hasText) + 1)
  const lastIndex = kept.length - 1

  kept[0] = { ...kept[0]!, text: kept[0]!.text.trimStart() }
  kept[lastIndex] = { ...kept[lastIndex]!, text: kept[lastIndex]!.text.trimEnd() }

  return kept.filter(segment => segment.text !== '')
}
