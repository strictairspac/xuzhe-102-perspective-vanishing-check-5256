import { normalizeFace } from '../domain/faces'
import { meta } from './workspace'
import type { State } from './types'

const key = meta.slug + ':workspace:v1'

/**
 * 旧稿兼容：分面字段是本次新增的。旧版本存储的记录没有 face，
 * 统一迁移为 unassigned（旧稿待分面），绝不默认算成左墙或右墙。
 * 迁移幂等，且仍写回同一个 v1 存储键，旧稿可以直接打开。
 */
function migrate(state: State): State {
  let changed = false
  const items = state.items.map(item => {
    const fromValues = (item.values?.face ?? item.values?.['分面']) as unknown
    const face = normalizeFace(item.face ?? fromValues)
    if (item.face === face) return item
    changed = true
    return { ...item, face }
  })
  return changed ? { ...state, items } : state
}

export function readState(): State | undefined {
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (!data || !Array.isArray(data.items) || !Array.isArray(data.runs) || !Array.isArray(data.handoffs)) return
    if (!['operator', 'reviewer', 'reader'].includes(data.role)) return
    return migrate(data as State)
  } catch {
    return undefined
  }
}

export function writeState(state: State) {
  try {
    localStorage.setItem(key, JSON.stringify(state))
    return ''
  } catch {
    return '浏览器无法保存本次更改，请释放存储空间后重试，或先导出交接凭证。'
  }
}
