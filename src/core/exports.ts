import type { Handoff, Snapshot } from './types'
import { meta } from './workspace'

/**
 * 校稿单导出内容：除完整演算快照外，单独抽出本次双面分面结论，
 * 明确记录采用水平线的判定方法、与讲师手画参考线的像素差、
 * 每面消失点状态以及保留说明的侧面待定线。
 */
export function buildProofSheet(run: Snapshot, handoff?: Handoff) {
  const corner = run.result.corner ?? null
  return {
    document: '街角写生·双面消失点校稿单',
    brand: meta.brand,
    slug: meta.slug,
    scenario: run.scenario,
    runId: run.id,
    runAt: run.at,
    exportedAt: new Date().toISOString(),
    signedAt: handoff?.at ?? null,
    signNote: handoff?.note ?? null,
    parameters: run.parameters,
    conclusion: run.result.headline + '。' + run.result.summary,
    horizon: corner?.horizon ?? null,
    faces: corner?.faces ?? [],
    lines: corner?.lines ?? [],
    pendingLines: corner?.pending ?? [],
    compatibility: '分面字段为本版新增；缺少 face 的旧稿记录按「旧稿待分面」保留，未并入任何一面。',
  }
}

export function exportHandoff(run: Snapshot, handoff?: Handoff) {
  const proofSheet = buildProofSheet(run, handoff)
  const text = JSON.stringify({
    workspace: meta.title,
    document: '校稿单与交接凭证',
    proofSheet,
    run,
    handoff: handoff ?? null,
  }, null, 2)
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json;charset=utf-8' }))
  const anchor = Object.assign(document.createElement('a'), {
    href: url,
    download: meta.slug + '-' + run.id.slice(0, 8) + '.json',
  })
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
