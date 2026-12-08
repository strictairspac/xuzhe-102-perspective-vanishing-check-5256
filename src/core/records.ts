import type { FaceStatus, Item } from './types'
import { faceOf } from '../domain/faces'

export function groupNames(items: Item[]): string[] {
  return [...new Set(items.map(item => item.group))].sort((a, b) => a.localeCompare(b, 'zh-CN'))
}

export function matchingRecords(items: Item[], query: string, group: string, face: FaceStatus | '' = '') {
  const term = query.trim().toLocaleLowerCase()
  return items.filter(item => {
    const content = [item.id, item.name, item.group, item.note, ...Object.values(item.values)]
    const matchesGroup = !group || item.group === group
    const matchesFace = !face || faceOf(item) === face
    return matchesGroup && matchesFace && content.some(value => String(value).toLocaleLowerCase().includes(term))
  })
}
