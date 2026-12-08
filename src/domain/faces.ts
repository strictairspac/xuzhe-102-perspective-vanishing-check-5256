import type { FaceStatus, FaceKey, Item, Tone } from '../core/types'

export const FACE_KEYS: readonly FaceKey[] = ['left', 'right', 'uncertain']

export const FACE_LABELS: Record<FaceStatus, string> = {
  left: '左墙',
  right: '右墙',
  uncertain: '侧面待定',
  unassigned: '旧稿待分面',
}

export const FACE_TONES: Record<FaceStatus, Tone> = {
  left: 'good',
  right: 'good',
  uncertain: 'neutral',
  unassigned: 'warn',
}

export const FACE_OPTIONS: { value: FaceKey; label: string; hint: string }[] = [
  { value: 'left', label: '左墙', hint: '与左墙其他延线交于左侧消失点' },
  { value: 'right', label: '右墙', hint: '与右墙其他延线交于右侧消失点' },
  { value: 'uncertain', label: '侧面待定', hint: '分不清属于哪面墙的短线，保留在校稿单并说明' },
]

const ALIAS: Record<string, FaceStatus> = {
  left: 'left',
  '左': 'left',
  '左墙': 'left',
  '左面': 'left',
  '左侧': 'left',
  '左立面': 'left',
  right: 'right',
  '右': 'right',
  '右墙': 'right',
  '右面': 'right',
  '右侧': 'right',
  '右立面': 'right',
  uncertain: 'uncertain',
  pending: 'uncertain',
  unknown: 'uncertain',
  '待定': 'uncertain',
  '侧面待定': 'uncertain',
  '未定': 'uncertain',
  '待判定': 'uncertain',
  '不确定': 'uncertain',
  unassigned: 'unassigned',
  legacy: 'unassigned',
  '旧稿': 'unassigned',
  '旧稿待分面': 'unassigned',
  '未分面': 'unassigned',
  '待分面': 'unassigned',
}

/**
 * 归一化分面字段。新字段缺失（旧稿）时一律落到 unassigned，
 * 绝不能把没有分面信息的旧记录自动并入左墙或右墙。
 */
export function normalizeFace(value: unknown): FaceStatus {
  if (value === 'left' || value === 'right' || value === 'uncertain' || value === 'unassigned') {
    return value
  }
  if (typeof value !== 'string') return 'unassigned'
  const trimmed = value.trim()
  if (!trimmed) return 'unassigned'
  return ALIAS[trimmed] ?? ALIAS[trimmed.toLowerCase()] ?? 'unassigned'
}

export function faceOf(item: Item): FaceStatus {
  const fromValues = (item.values?.face ?? item.values?.['分面']) as unknown
  return normalizeFace(item.face ?? fromValues)
}

export function faceLabel(face: FaceStatus): string {
  return FACE_LABELS[face] ?? FACE_LABELS.unassigned
}
