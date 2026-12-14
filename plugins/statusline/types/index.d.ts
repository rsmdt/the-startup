export type Tone = 'text' | 'inactive' | 'warning' | 'error' | 'success'

export type Segment = { text: string; tone: Tone; isItalic?: boolean }

export type Lines = { added: number; removed: number }

export type StatuslineConfig = {
  format: string
  contextWarn: number
  contextDanger: number
  costWarn: number
  costDanger: number
}

export type Snapshot = {
  config: StatuslineConfig
  cwd: string
  home: string
  branch: string | null
  isDirty: boolean
  model: string
  style: string
  contextTokens: number
  contextWindow: number
  costUsd?: number
  durationMs: number
}

declare module 'claude-code' {
  interface PluginState {
    statusline: { snapshot: Snapshot | null; lines: Lines; isOff: boolean }
  }
}
