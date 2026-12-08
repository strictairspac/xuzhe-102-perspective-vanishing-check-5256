export type InputValue = string | number
export type Field = { key: string; label: string; type: 'number' | 'text' | 'select'; unit?: string; min?: number; max?: number; step?: number; options?: string[] }
export type FaceKey = 'left' | 'right' | 'uncertain'
export type FaceStatus = FaceKey | 'unassigned'
export type Item = { id: string; name: string; group: string; values: Record<string, InputValue>; note: string; face?: FaceStatus }
export type Scenario = { name: string; description: string; values: Record<string, InputValue> }
export type Tone = 'good' | 'warn' | 'neutral'
export type Finding = { id: string; title: string; detail: string; value: string; tone: Tone }
export type Metric = { label: string; value: string; detail: string; compact?: boolean }
export type Mark = { label: string; value: number; limit?: number; group?: string }
export type PlotBlock = { x: number; y: number; width: number; height: number; label?: string; tone?: Tone }
export type PlotPath = { points: [number, number][]; tone?: Tone; color?: string; filled?: boolean; dash?: string; label?: string; labelAt?: [number, number]; anchor?: 'start' | 'middle' | 'end'; opacity?: number; strokeWidth?: number }
export type PlotLayout = { width: number; height: number; blocks?: PlotBlock[]; paths?: PlotPath[] }
export type Plot = { title: string; unit: string; marks: Mark[]; variant: 'bars' | 'line' | 'range' | 'matrix' | 'stack'; layout?: PlotLayout }

export type FaceVerdict = {
  face: FaceKey
  label: string
  status: 'ok' | 'insufficient' | 'degenerate'
  vp: { x: number; y: number } | null
  lineCount: number
  candidateCount: number
  shortCount: number
  maxDistance: number | null
  overCount: number
  message: string
}
export type HorizonReport = {
  usedY: number | null
  referenceY: number
  deltaPx: number | null
  absDeltaPx: number | null
  bandPx: number
  bandState: 'within' | 'beyond' | 'unknown'
  methodKey: 'joint' | 'single' | 'none'
  method: string
  note: string
}
export type LineVerdict = 'pass' | 'over' | 'pending' | 'skipped'
export type SheetLine = {
  id: string
  name: string
  face: FaceStatus
  faceLabel: string
  length: number
  weight: number
  distance: number | null
  limit: number
  verdict: LineVerdict
  reason: string
}
export type CornerReport = {
  mode: 'two' | 'one' | 'none'
  horizon: HorizonReport
  faces: [FaceVerdict, FaceVerdict]
  lines: SheetLine[]
  pending: SheetLine[]
  conclusion: string
}
export type Result = { headline: string; summary: string; metrics: Metric[]; findings: Finding[]; plot: Plot; corner?: CornerReport }
export type Parameters = Record<string, InputValue>

export type Role = 'operator' | 'reviewer' | 'reader'
export type Snapshot = { id: string; at: string; scenario: string; parameters: Parameters; inputs: string[]; result: Result }
export type Handoff = { runId: string; at: string; note: string }
export type State = { items: Item[]; runs: Snapshot[]; handoffs: Handoff[]; role: Role }
