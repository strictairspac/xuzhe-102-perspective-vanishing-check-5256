<script setup lang="ts">
import type { CornerReport, HorizonReport } from '../core/types'
import { numberLabel } from '../core/workspace'

const props = defineProps<{ report: CornerReport }>()

function deltaText(horizon: HorizonReport) {
  if (horizon.deltaPx === null) return '—'
  return `${horizon.deltaPx >= 0 ? '+' : ''}${numberLabel(horizon.deltaPx)} px`
}

function bandText(horizon: HorizonReport) {
  if (horizon.bandState === 'unknown') return '无法比较'
  return horizon.bandState === 'within' ? '在手绘误差带内' : '超出手绘误差带'
}

const modePill = () => {
  if (props.report.mode === 'two') return { tone: 'good' as const, text: '两面均已判定' }
  if (props.report.mode === 'one') return { tone: 'warn' as const, text: '一面暂无法判定' }
  return { tone: 'warn' as const, text: '两面暂无法判定' }
}
</script>

<template>
  <section class="panel corner-sheet" data-testid="corner-sheet" aria-label="校稿单：分面、水平线与参考线对照">
    <div class="corner-head">
      <div>
        <h2>校稿单 · 两面分面与水平线</h2>
        <p class="corner-conclusion" data-testid="corner-conclusion">{{ report.conclusion }}</p>
      </div>
      <StatusPill :tone="modePill().tone">{{ modePill().text }}</StatusPill>
    </div>

    <div class="horizon-box" data-testid="horizon-box">
      <h3>这次用的水平线怎么定</h3>
      <p class="horizon-method" data-testid="horizon-method">{{ report.horizon.method }}</p>
      <dl class="horizon-grid">
        <div>
          <dt>本次采用水平线</dt>
          <dd data-testid="horizon-used-y">{{ report.horizon.usedY === null ? '暂无法确定' : 'y = ' + numberLabel(report.horizon.usedY) + ' px' }}</dd>
        </div>
        <div>
          <dt>讲师手画参考线</dt>
          <dd data-testid="reference-y">y = {{ numberLabel(report.horizon.referenceY) }} px</dd>
        </div>
        <div>
          <dt>与参考线差值（采用 − 参考）</dt>
          <dd data-testid="horizon-delta">{{ deltaText(report.horizon) }}</dd>
        </div>
        <div>
          <dt>参考线手绘误差带</dt>
          <dd>±{{ numberLabel(report.horizon.bandPx) }} px
            <StatusPill :tone="report.horizon.bandState === 'beyond' ? 'warn' : report.horizon.bandState === 'within' ? 'good' : 'neutral'">
              {{ bandText(report.horizon) }}
            </StatusPill>
          </dd>
        </div>
      </dl>
      <p class="horizon-note" data-testid="horizon-note">{{ report.horizon.note }}</p>
    </div>

    <div class="face-cards">
      <article v-for="face in report.faces" :key="face.face" class="face-card" :data-testid="'face-' + face.face">
        <header>
          <h3>{{ face.label }}墙消失点</h3>
          <StatusPill :tone="face.status === 'ok' ? (face.overCount > 0 ? 'warn' : 'good') : 'warn'">
            {{ face.status === 'ok' ? '已判定' : '暂无法判定' }}
          </StatusPill>
        </header>
        <p class="face-vp" data-testid="face-vp">{{ face.vp ? '(' + numberLabel(face.vp.x) + '，' + numberLabel(face.vp.y) + ') px' : '—' }}</p>
        <p class="face-message" data-testid="face-message">{{ face.message }}</p>
        <ul class="face-stats">
          <li>选中记录 {{ face.candidateCount }} 条 · 参与拟合 {{ face.lineCount }} 条<template v-if="face.shortCount"> · 短线未入算 {{ face.shortCount }} 条</template></li>
          <li v-if="face.maxDistance !== null">最大正交残差 {{ numberLabel(face.maxDistance) }} px · 超差 {{ face.overCount }} 条</li>
        </ul>
      </article>
    </div>

    <div class="pending-box" data-testid="pending-box">
      <h3>侧面待定与旧稿未分面（留单说明，不误删、不凑数）</h3>
      <p v-if="!report.pending.length" class="muted">本批没有需要保留说明的待定线；所有选中记录都已分到左墙或右墙。</p>
      <ul v-else class="pending-list">
        <li v-for="line in report.pending" :key="line.id" :data-testid="'pending-' + line.id">
          <StatusPill :tone="line.face === 'unassigned' ? 'warn' : 'neutral'">{{ line.faceLabel }}</StatusPill>
          <div class="pending-body">
            <strong>{{ line.name }}</strong>
            <small>{{ line.id }} · 线长 {{ numberLabel(line.length) }} px</small>
            <p>{{ line.reason }}</p>
          </div>
        </li>
      </ul>
    </div>
  </section>
</template>
