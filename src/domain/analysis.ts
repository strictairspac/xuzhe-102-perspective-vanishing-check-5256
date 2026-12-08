import type {
  CornerReport,
  FaceKey,
  FaceStatus,
  FaceVerdict,
  Finding,
  Item,
  Mark,
  Metric,
  Parameters,
  Plot,
  PlotPath,
  Result,
  SheetLine,
} from '../core/types'
import { numberLabel as format } from '../core/workspace'
import { faceLabel, faceOf } from './faces'

const DEFAULT_LIMIT = 40
const DEFAULT_MINIMUM = 10
const DEFAULT_REFERENCE_Y = 150
const DEFAULT_REFERENCE_BAND = 6
/** 法线矩阵行列式相对迹平方的下限：低于该值视为方向近乎平行。 */
const PARALLEL_REL_EPS = 1e-6

type Point = { x: number; y: number }

interface GeoLine {
  item: Item
  face: FaceStatus
  a: number
  b: number
  c: number
  weight: number
  length: number
  start: [number, number]
  end: [number, number]
}

interface FittedRow extends GeoLine {
  signed: number
  distance: number
  foot: [number, number]
  vp: Point
}

interface Classified {
  item: Item
  face: FaceStatus
  length: number
  geo: GeoLine | null
  reason: string
}

function parameterNumber(parameters: Parameters, key: string, fallback: number) {
  const value = Number(parameters[key])
  return Number.isFinite(value) ? value : fallback
}

function endpointsOf(item: Item): { start: [number, number]; end: [number, number] } | null {
  const x = Number(item.values.x1)
  const y = Number(item.values.y1)
  const x2 = Number(item.values.x2)
  const y2 = Number(item.values.y2)
  if (![x, y, x2, y2].every(Number.isFinite)) return null
  return { start: [x, y], end: [x2, y2] }
}

/** 把一条记录解析为归一化直线 ax + by = c（(a,b) 为单位法向量）。 */
function classify(item: Item, minimum: number): Classified {
  const face = faceOf(item)
  const x = Number(item.values.x1)
  const y = Number(item.values.y1)
  const x2 = Number(item.values.x2)
  const y2 = Number(item.values.y2)
  const weight = Number(item.values.weight)
  if (![x, y, x2, y2, weight].every(Number.isFinite) || weight <= 0) {
    return { item, face, length: 0, geo: null, reason: '坐标或置信权重无效，未参与拟合；请在延线标记中核对。' }
  }
  const dx = x2 - x
  const dy = y2 - y
  const length = Math.hypot(dx, dy)
  if (length === 0) {
    return { item, face, length: 0, geo: null, reason: '两个端点重合，无法确定延线方向。' }
  }
  const a = -dy / length
  const b = dx / length
  const geo: GeoLine = {
    item, face, a, b, c: a * x + b * y, weight, length,
    start: [x, y], end: [x2, y2],
  }
  if (length < minimum) {
    return {
      item, face, length, geo: null,
      reason: `描线长度 ${format(length)} px，短于最短有效门槛 ${format(minimum)} px，未参与拟合；记录与原图保留。`,
    }
  }
  return { item, face, length, geo, reason: '' }
}

interface PointFit { ok: boolean; x: number; y: number }

/** 单组线的加权正交距离最小二乘：求使 Σw(a·x+b·y-c)² 最小的点。 */
function fitPoint(lines: GeoLine[]): PointFit {
  if (lines.length < 2) return { ok: false, x: Number.NaN, y: Number.NaN }
  let aa = 0, ab = 0, bb = 0, ac = 0, bc = 0
  for (const line of lines) {
    aa += line.weight * line.a * line.a
    ab += line.weight * line.a * line.b
    bb += line.weight * line.b * line.b
    ac += line.weight * line.a * line.c
    bc += line.weight * line.b * line.c
  }
  const determinant = aa * bb - ab * ab
  if (!Number.isFinite(determinant) || determinant <= (aa + bb) ** 2 * PARALLEL_REL_EPS) {
    return { ok: false, x: Number.NaN, y: Number.NaN }
  }
  return { ok: true, x: (ac * bb - bc * ab) / determinant, y: (bc * aa - ac * ab) / determinant }
}

/**
 * 双面共用水平线的联合拟合。
 * 未知量为左消失点横坐标 xL、右消失点横坐标 xR、共用纵坐标 h：
 *   左线：a·xL + b·h = c（加权）
 *   右线：a·xR + b·h = c（加权）
 *   全部线对 h 的法方程合并
 * 这样两个消失点被强制落在同一条水平线上，且 h 由全部已分面线共同决定。
 */
function solveSharedHorizon(left: GeoLine[], right: GeoLine[]): { xL: number; xR: number; h: number } | null {
  let al = 0, cl = 0, dl = 0
  let ar = 0, cr = 0, dr = 0
  let hh = 0, eh = 0
  for (const line of left) {
    al += line.weight * line.a * line.a
    cl += line.weight * line.a * line.b
    dl += line.weight * line.a * line.c
    hh += line.weight * line.b * line.b
    eh += line.weight * line.b * line.c
  }
  for (const line of right) {
    ar += line.weight * line.a * line.a
    cr += line.weight * line.a * line.b
    dr += line.weight * line.a * line.c
    hh += line.weight * line.b * line.b
    eh += line.weight * line.b * line.c
  }
  const matrix = [
    [al, 0, cl, dl],
    [0, ar, cr, dr],
    [cl, cr, hh, eh],
  ]
  const solution = solveGaussian(matrix)
  if (!solution) return null
  const [xL, xR, h] = solution
  return { xL, xR, h }
}

function solveGaussian(matrix: number[][]): number[] | null {
  const n = matrix.length
  const m = matrix.map(row => [...row])
  for (let col = 0; col < n; col += 1) {
    let pivot = col
    for (let row = col + 1; row < n; row += 1) {
      if (Math.abs(m[row][col]) > Math.abs(m[pivot][col])) pivot = row
    }
    if (Math.abs(m[pivot][col]) < 1e-12) return null
    ;[m[col], m[pivot]] = [m[pivot], m[col]]
    const divisor = m[col][col]
    for (let j = col; j <= n; j += 1) m[col][j] /= divisor
    for (let row = 0; row < n; row += 1) {
      if (row === col) continue
      const factor = m[row][col]
      for (let j = col; j <= n; j += 1) m[row][j] -= factor * m[col][j]
    }
  }
  const solution = m.map(row => row[n])
  return solution.every(Number.isFinite) ? solution : null
}

function rowsFor(lines: GeoLine[], vp: Point): FittedRow[] {
  return lines.map(line => {
    const signed = line.a * vp.x + line.b * vp.y - line.c
    const distance = Math.abs(signed)
    return {
      ...line,
      signed,
      distance,
      foot: [vp.x - signed * line.a, vp.y - signed * line.b] as [number, number],
      vp,
    }
  })
}

function pendingReason(entry: Classified): string {
  const lengthPart = entry.length > 0 ? `线长 ${format(entry.length)} px；` : ''
  const note = entry.item.note?.trim()
  return `分面为「侧面待定」，${lengthPart}无法确认归属左墙还是右墙；该线保留在校稿单上逐条说明，不参与任一面拟合，也不删除、不拿另一面的线凑数。${note ? ` 原稿备注：${note}` : ''}`
}

function unassignedReason(entry: Classified): string {
  const note = entry.item.note?.trim()
  return `旧稿分面字段缺失，已按兼容规则保留为「旧稿待分面」，不自动并入左墙或右墙；请在「延线标记」中补充分面后再演算。${note ? ` 原稿备注：${note}` : ''}`
}

function buildFaceVerdict(
  face: FaceKey,
  classified: Classified[],
  lines: GeoLine[],
  rows: FittedRow[],
  fit: PointFit,
  limit: number,
  minimum: number,
): FaceVerdict {
  const label = faceLabel(face)
  const own = classified.filter(entry => entry.face === face)
  const shortCount = own.filter(entry => entry.geo === null && entry.length > 0 && entry.length < minimum).length
  const candidateCount = own.length

  if (rows.length > 0) {
    const maxDistance = Math.max(...rows.map(row => row.distance))
    const overCount = rows.filter(row => row.distance > limit).length
    const vp = rows[0].vp
    return {
      face, label, status: 'ok', vp,
      lineCount: lines.length, candidateCount, shortCount,
      maxDistance, overCount,
      message: `${label} ${lines.length} 条有效延线拟合消失点（${format(vp.x)}，${format(vp.y)}）px，与另一面共用水平线 y=${format(vp.y)} px；最大正交残差 ${format(maxDistance)} px，超过容差 ${format(limit)} px 的线 ${overCount} 条。`,
    }
  }

  const parallel = lines.length >= 2 && !fit.ok
  const message = lines.length < 2
    ? `${label}只有 ${lines.length} 条达到最短长度 ${format(minimum)} px 的有效延线（至少需要两条非平行线），暂无法判定${label}消失点；不借用另一面的线凑数。`
    : `${label}的 ${lines.length} 条有效延线方向近乎平行、交点散布过大，暂无法判定${label}消失点；请核对该面描线或补录结构边。`
  return {
    face, label,
    status: parallel ? 'degenerate' : 'insufficient',
    vp: null, lineCount: lines.length, candidateCount, shortCount,
    maxDistance: null, overCount: 0, message,
  }
}

function buildPlot(
  classified: Classified[],
  leftRows: FittedRow[],
  rightRows: FittedRow[],
  h: number | null,
  referenceY: number,
  limit: number,
): Plot {
  const fitted = [...leftRows, ...rightRows]
  const marks: Mark[] = fitted.map(row => ({
    label: row.item.name,
    value: row.distance,
    limit,
    group: faceLabel(row.face),
  }))

  const width = 400
  const height = 232
  const padX = 24
  const padY = 18
  const edge = 6
  // 投影窗口聚焦实际描线所在的画框；远在画外的消失点用边缘箭头表示，
  // 避免两个远处 VP 把整幅草稿压缩成一条线。
  const framePoints: [number, number][] = []
  for (const entry of classified) {
    const ends = endpointsOf(entry.item)
    if (ends) framePoints.push(ends.start, ends.end)
  }
  if (framePoints.length === 0) framePoints.push([0, 0], [1, 1])

  let minX = Math.min(...framePoints.map(p => p[0]))
  let maxX = Math.max(...framePoints.map(p => p[0]))
  let minY = Math.min(...framePoints.map(p => p[1]))
  let maxY = Math.max(...framePoints.map(p => p[1]))
  const guideYs = [referenceY]
  if (h !== null) guideYs.push(h)
  minY = Math.min(minY, ...guideYs)
  maxY = Math.max(maxY, ...guideYs)
  if (maxX - minX < 1) { minX -= 1; maxX += 1 }
  if (maxY - minY < 1) { minY -= 1; maxY += 1 }

  const scale = Math.min((width - padX * 2) / (maxX - minX), (height - padY * 2) / (maxY - minY))
  const offsetX = (width - (maxX - minX) * scale) / 2
  const offsetY = (height - (maxY - minY) * scale) / 2
  const project = (point: [number, number] | Point): [number, number] => {
    const px = Array.isArray(point) ? point[0] : point.x
    const py = Array.isArray(point) ? point[1] : point.y
    return [
      offsetX + (px - minX) * scale,
      offsetY + (py - minY) * scale,
    ]
  }

  /** 求过屏幕两点的无限直线与视图内接矩形的两个交点，用于把延线画到画框边缘。 */
  const rayEnds = (p: [number, number], q: [number, number]): [[number, number], [number, number]] | null => {
    const dx = q[0] - p[0]
    const dy = q[1] - p[1]
    const x0 = edge, y0 = edge, x1 = width - edge, y1 = height - edge
    const hits: [number, number][] = []
    const consider = (t: number) => {
      const x = p[0] + t * dx
      const y = p[1] + t * dy
      if (x >= x0 - 0.5 && x <= x1 + 0.5 && y >= y0 - 0.5 && y <= y1 + 0.5) hits.push([x, y])
    }
    if (Math.abs(dx) > 1e-9) { consider((x0 - p[0]) / dx); consider((x1 - p[0]) / dx) }
    if (Math.abs(dy) > 1e-9) { consider((y0 - p[1]) / dy); consider((y1 - p[1]) / dy) }
    if (hits.length < 2) return null
    let best: [[number, number], [number, number]] = [hits[0], hits[1]]
    let bestDist = -1
    for (let i = 0; i < hits.length; i += 1) {
      for (let j = i + 1; j < hits.length; j += 1) {
        const dist = (hits[i][0] - hits[j][0]) ** 2 + (hits[i][1] - hits[j][1]) ** 2
        if (dist > bestDist) { bestDist = dist; best = [hits[i], hits[j]] }
      }
    }
    return best
  }

  const paths: PlotPath[] = []

  // 讲师手画参考水平线（虚线、警示色，仅作对照，不参与判定）
  const refYScreen = project([minX, referenceY])[1]
  paths.push({
    points: [[edge, refYScreen], [width - edge, refYScreen]],
    tone: 'neutral', color: 'var(--warn)', dash: '7 5', strokeWidth: 1.8,
    label: `讲师参考线 y=${format(referenceY)}`,
    labelAt: [width - edge - 2, refYScreen + 15], anchor: 'end',
  })

  // 本次采用的共用水平线（两个消失点同在这条线上）
  if (h !== null) {
    const horizonScreenY = project([minX, h])[1]
    paths.push({
      points: [[edge, horizonScreenY], [width - edge, horizonScreenY]],
      tone: 'neutral', color: 'var(--accent)', strokeWidth: 2.2,
      label: '本次水平线（两 VP 共线）',
      labelAt: [width / 2, horizonScreenY - 8], anchor: 'middle',
    })
  }

  // 未参与拟合的描线（含侧面待定、旧稿待分面、短线）也画出来，避免短线在图上被漏掉
  for (const entry of classified) {
    if (entry.geo) continue
    const ends = endpointsOf(entry.item)
    if (!ends) continue
    const a = project(ends.start)
    const b = project(ends.end)
    const pending = entry.face === 'uncertain' || entry.face === 'unassigned'
    paths.push({
      points: [a, b],
      color: pending ? 'var(--muted)' : 'var(--warn)',
      dash: pending ? '2 4' : '4 4',
      strokeWidth: 2,
      label: pending ? faceLabel(entry.face) : undefined,
      labelAt: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 3],
      anchor: 'middle',
    })
  }

  // 每条拟合线：先画到画框边缘的浅色延长线（表现收束方向），再叠加实际描线段
  for (const row of fitted) {
    const segStart = project(row.start)
    const segEnd = project(row.end)
    const tone: PlotPath['tone'] = row.distance > limit ? 'warn' : 'good'
    const extended = rayEnds(segStart, segEnd)
    if (extended) {
      paths.push({ points: [extended[0], extended[1]], tone, opacity: 0.28, strokeWidth: 1.2 })
    }
    paths.push({ points: [segStart, segEnd], tone, strokeWidth: 2.8 })
  }

  // 两个消失点：在画框内画十字；在画外则在水平线对应边缘画方向箭头并标注
  const markers: { vp: Point; face: FaceKey; color: string; side: 'left' | 'right' }[] = []
  if (leftRows.length) markers.push({ vp: leftRows[0].vp, face: 'left', color: 'var(--good)', side: 'left' })
  if (rightRows.length) markers.push({ vp: rightRows[0].vp, face: 'right', color: 'var(--accent)', side: 'right' })
  for (const marker of markers) {
    const [px, py] = project(marker.vp)
    const label = `${faceLabel(marker.face)}消失点`
    if (px >= 14 && px <= width - 14) {
      paths.push({ points: [[px - 5, py], [px + 5, py]], color: marker.color, strokeWidth: 2 })
      paths.push({ points: [[px, py - 5], [px, py + 5]], color: marker.color, strokeWidth: 2 })
      paths.push({ points: [[px + (marker.side === 'left' ? 7 : -7), py - 9]], color: marker.color,
        label, labelAt: [px + (marker.side === 'left' ? 7 : -7), py - 9], anchor: marker.side === 'left' ? 'start' : 'end' })
    } else {
      const offLeft = px < 14
      const cx = offLeft ? 10 : width - 10
      const chevron: [number, number][] = offLeft
        ? [[cx + 6, py - 5], [cx, py], [cx + 6, py + 5]]
        : [[cx - 6, py - 5], [cx, py], [cx - 6, py + 5]]
      paths.push({ points: chevron, color: marker.color, strokeWidth: 2.2 })
      const labelAt: [number, number] = offLeft ? [cx + 9, py - 9] : [cx - 9, py - 9]
      paths.push({ points: [labelAt], color: marker.color, label, labelAt, anchor: offLeft ? 'start' : 'end' })
    }
  }

  return {
    title: '两面消失点与共用水平线',
    unit: 'px',
    marks,
    variant: 'bars',
    layout: { width, height, paths },
  }
}

export function evaluate(items: Item[], parameters: Parameters): Result {
  const limit = parameterNumber(parameters, 'limit', DEFAULT_LIMIT)
  const minimum = parameterNumber(parameters, 'minimum', DEFAULT_MINIMUM)
  const referenceY = parameterNumber(parameters, 'referenceY', DEFAULT_REFERENCE_Y)
  const band = Math.max(0, parameterNumber(parameters, 'referenceBand', DEFAULT_REFERENCE_BAND))

  const classified = items.map(item => classify(item, minimum))
  const leftLines = classified.filter(entry => entry.face === 'left' && entry.geo).map(entry => entry.geo as GeoLine)
  const rightLines = classified.filter(entry => entry.face === 'right' && entry.geo).map(entry => entry.geo as GeoLine)

  const leftFit = fitPoint(leftLines)
  const rightFit = fitPoint(rightLines)
  const leftReady = leftFit.ok
  const rightReady = rightFit.ok

  let mode: CornerReport['mode'] = 'none'
  let h: number | null = null
  let leftVp: Point | null = null
  let rightVp: Point | null = null
  let leftRows: FittedRow[] = []
  let rightRows: FittedRow[] = []
  let methodKey: CornerReport['horizon']['methodKey'] = 'none'
  let method = ''

  if (leftReady && rightReady) {
    const joint = solveSharedHorizon(leftLines, rightLines)
    if (joint) {
      mode = 'two'
      methodKey = 'joint'
      h = joint.h
      leftVp = { x: joint.xL, y: joint.h }
      rightVp = { x: joint.xR, y: joint.h }
      leftRows = rowsFor(leftLines, leftVp)
      rightRows = rowsFor(rightLines, rightVp)
      method = `将左、右两面已分面的有效延线纳入同一组加权正交距离最小二乘：每条线按置信权重参与，两个消失点各求自己的横坐标，却共用同一个纵坐标 h 联合求解。解得 h=${format(h)} px，即本次采用的水平线，左、右消失点都落在 y=${format(h)} 上。`
    } else {
      mode = 'two'
      methodKey = 'joint'
      h = (leftFit.y * leftLines.length + rightFit.y * rightLines.length) / (leftLines.length + rightLines.length)
      leftVp = { x: leftFit.x, y: h }
      rightVp = { x: rightFit.x, y: h }
      leftRows = rowsFor(leftLines, leftVp)
      rightRows = rowsFor(rightLines, rightVp)
      method = `双面联合矩阵数值不稳，改用两面各自的加权拟合点，并以有效线数加权平均其纵坐标得到共用水平线 h=${format(h)} px，强制两个消失点共线。`
    }
  } else if (leftReady || rightReady) {
    mode = 'one'
    methodKey = 'single'
    if (leftReady) {
      leftVp = { x: leftFit.x, y: leftFit.y }
      h = leftFit.y
      leftRows = rowsFor(leftLines, leftVp)
      method = `右墙有效线不足或方向近乎平行，本次仅由左墙 ${leftLines.length} 条有效延线做加权正交拟合，取左消失点纵坐标 y=${format(h)} px 作为本次水平线；右墙消失点暂无法判定，不借用右墙以外的线凑数。`
    } else {
      rightVp = { x: rightFit.x, y: rightFit.y }
      h = rightFit.y
      rightRows = rowsFor(rightLines, rightVp)
      method = `左墙有效线不足或方向近乎平行，本次仅由右墙 ${rightLines.length} 条有效延线做加权正交拟合，取右消失点纵坐标 y=${format(h)} px 作为本次水平线；左墙消失点暂无法判定，不借用左墙以外的线凑数。`
    }
  } else {
    method = '左、右两面都没有至少两条达到最短长度且互不平行的有效延线，本次无法确定共用水平线与任何消失点；全部记录保留在校稿单上，请补充分面或描线后再演算。'
  }

  const faces: [FaceVerdict, FaceVerdict] = [
    buildFaceVerdict('left', classified, leftLines, leftRows, leftFit, limit, minimum),
    buildFaceVerdict('right', classified, rightLines, rightRows, rightFit, limit, minimum),
  ]

  const rowById = new Map<string, FittedRow>()
  ;[...leftRows, ...rightRows].forEach(row => rowById.set(row.item.id, row))

  const lines: SheetLine[] = classified.map(entry => {
    const faceLabelText = faceLabel(entry.face)
    const row = rowById.get(entry.item.id)
    if (row) {
      const over = row.distance > limit
      return {
        id: entry.item.id, name: entry.item.name, face: entry.face, faceLabel: faceLabelText,
        length: entry.length, weight: row.weight, distance: row.distance, limit,
        verdict: over ? 'over' : 'pass',
        reason: over
          ? `到${faceLabelText}消失点的正交残差 ${format(row.distance)} px，超过允许偏差 ${format(limit)} px，需回原稿复核该笔。`
          : `到${faceLabelText}消失点的正交残差 ${format(row.distance)} px，在允许偏差 ${format(limit)} px 内，描线判定通过。`,
      }
    }
    if (entry.face === 'uncertain') {
      return {
        id: entry.item.id, name: entry.item.name, face: entry.face, faceLabel: faceLabelText,
        length: entry.length, weight: Number(entry.item.values.weight) || 1, distance: null, limit,
        verdict: 'pending', reason: pendingReason(entry),
      }
    }
    if (entry.face === 'unassigned') {
      return {
        id: entry.item.id, name: entry.item.name, face: entry.face, faceLabel: faceLabelText,
        length: entry.length, weight: Number(entry.item.values.weight) || 1, distance: null, limit,
        verdict: 'pending', reason: unassignedReason(entry),
      }
    }
    return {
      id: entry.item.id, name: entry.item.name, face: entry.face, faceLabel: faceLabelText,
      length: entry.length, weight: Number(entry.item.values.weight) || 1, distance: null, limit,
      verdict: 'skipped',
      reason: entry.geo === null
        ? entry.reason
        : `所属${faceLabelText}证据不足、该面消失点暂无法判定，此线本次不参与残差评定；记录保留，未被删除。`,
    }
  })

  const pending = lines.filter(line => line.verdict === 'pending')
  const overCount = lines.filter(line => line.verdict === 'over').length
  const fittedCount = leftRows.length + rightRows.length
  const shortCount = faces.reduce((sum, face) => sum + face.shortCount, 0)

  const deltaPx = h === null ? null : h - referenceY
  const absDeltaPx = deltaPx === null ? null : Math.abs(deltaPx)
  const bandState: CornerReport['horizon']['bandState'] = h === null
    ? 'unknown'
    : ((absDeltaPx as number) <= band + 1e-6 ? 'within' : 'beyond')
  const deltaText = deltaPx === null ? '—' : `${deltaPx >= 0 ? '+' : ''}${format(deltaPx)} px`

  const horizon: CornerReport['horizon'] = {
    usedY: h,
    referenceY,
    deltaPx,
    absDeltaPx,
    bandPx: band,
    bandState,
    methodKey,
    method,
    note: `讲师手画参考线 y=${format(referenceY)} px 只作对照：手绘参考线可能准，也可能差几像素（本单采用误差带 ±${format(band)} px）。每条描线是否超差，一律按它到本次拟合消失点的正交残差、对照允许偏差 ${format(limit)} px 判定；参考线的这点像素误差不会改变任何描线的通过/退回结论。`,
  }

  const faceSummary = faces.map(face =>
    face.status === 'ok' && face.vp
      ? `${face.label}（${format(face.vp.x)}，${format(face.vp.y)}）`
      : `${face.label}暂无法判定`,
  ).join('；')
  const conclusion = mode === 'two'
    ? `两面分面完成：${faceSummary}，两个消失点同在水平线 y=${format(h as number)} px。${overCount ? ` 发现 ${overCount} 条超差延线。` : ' 各拟合线均在容差内。'}${pending.length ? ` ${pending.length} 条侧面待定/旧稿未分面线已在校稿单保留说明。` : ''}`
    : mode === 'one'
      ? `仅一面证据充分：${faceSummary}；证据不足的一面直说暂无法判定，未拿另一面的线凑数。${pending.length ? ` ${pending.length} 条待定线保留说明。` : ''}`
      : `左右两面有效线均不足，暂无法判定消失点与水平线；全部 ${items.length} 条记录保留在校稿单。`

  const corner: CornerReport = { mode, horizon, faces, lines, pending, conclusion }

  const headline = mode === 'two'
    ? (overCount ? '两面共线消失点已给出，发现超差延线' : '左右两面消失点已确定在同一水平线')
    : mode === 'one'
      ? '一面消失点可判定，另一面暂无法判定'
      : '分面证据不足，暂无法判定消失点'

  const metrics: Metric[] = [
    { label: '有效延线', value: `${fittedCount} 条`, detail: `左墙 ${leftRows.length} · 右墙 ${rightRows.length}；短线排除 ${shortCount} 条` },
    {
      label: '共用水平线', value: h === null ? '暂无法确定' : `y=${format(Math.round(h))}`, compact: true,
      detail: h === null ? '两面证据均不足' : `拟合值 ${format(h)} px；讲师参考 y=${format(referenceY)} px；差值 ${deltaText}`,
    },
    {
      label: '左墙消失点',
      value: faces[0].vp ? `(${Math.round(faces[0].vp.x)}, ${Math.round(faces[0].vp.y)})` : '暂无法判定',
      compact: true,
      detail: faces[0].status === 'ok'
        ? `${faces[0].lineCount} 条线 · 最大残差 ${format(faces[0].maxDistance ?? 0)} px（精确坐标见校稿单）`
        : faces[0].message,
    },
    {
      label: '右墙消失点',
      value: faces[1].vp ? `(${Math.round(faces[1].vp.x)}, ${Math.round(faces[1].vp.y)})` : '暂无法判定',
      compact: true,
      detail: faces[1].status === 'ok'
        ? `${faces[1].lineCount} 条线 · 最大残差 ${format(faces[1].maxDistance ?? 0)} px（精确坐标见校稿单）`
        : faces[1].message,
    },
    { label: '超差延线', value: `${overCount} / ${fittedCount}`, detail: `正交残差阈值 ${format(limit)} px，按各自消失点评定` },
  ]

  const findings: Finding[] = [
    {
      id: 'corner-horizon',
      title: '水平线判定与讲师参考线',
      value: h === null ? '无法确定' : `Δ ${deltaText}`,
      tone: bandState === 'beyond' ? 'warn' : 'neutral',
      detail: `${method} 参考线偏差不计入描线超差判定。`,
    },
    ...faces.map(face => ({
      id: `corner-face-${face.face}`,
      title: `${face.label}消失点`,
      value: face.vp ? `(${format(face.vp.x)}, ${format(face.vp.y)}) px` : '暂无法判定',
      tone: face.status === 'ok' ? (face.overCount > 0 ? 'warn' as const : 'good' as const) : 'warn' as const,
      detail: face.message,
    })),
    ...lines.map(line => ({
      id: line.id,
      title: `${line.faceLabel} · ${line.name}`,
      value: line.verdict === 'pass' || line.verdict === 'over'
        ? `${format(line.distance ?? 0)} px`
        : line.verdict === 'pending' ? line.faceLabel : '未拟合',
      tone: line.verdict === 'over' ? 'warn' as const
        : line.verdict === 'pass' ? 'good' as const
          : line.face === 'unassigned' ? 'warn' as const : 'neutral' as const,
      detail: line.reason,
    })),
  ]

  const plot = buildPlot(classified, leftRows, rightRows, h, referenceY, limit)

  return { headline, summary: conclusion, metrics, findings, plot, corner }
}
