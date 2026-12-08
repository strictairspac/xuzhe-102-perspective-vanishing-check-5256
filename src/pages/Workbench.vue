<script setup lang="ts">
import { computed, ref } from 'vue'
import { meta } from '../core/workspace'
import { controls, scenarios } from '../domain/controls'
import { FACE_TONES, FACE_LABELS, faceOf } from '../domain/faces'
import type { FaceStatus } from '../core/types'
import { useWorkspace, workspace } from '../store'
import FieldInput from '../components/FieldInput.vue'
import ResultPanel from '../components/ResultPanel.vue'
import ScenarioPicker from '../components/ScenarioPicker.vue'
import SectionHead from '../components/SectionHead.vue'

const app = useWorkspace()
const scenarioIndex = ref(0)
const values = ref({ ...scenarios[0].values })
const excluded = ref<string[]>([])
const error = ref('')
const run = computed(() => app.state.runs[0])
function choose(index: number) {
  scenarioIndex.value = index
  values.value = { ...scenarios[index].values }
  error.value = ''
}
function toggle(id: string) {
  excluded.value = excluded.value.includes(id) ? excluded.value.filter(value => value !== id) : [...excluded.value, id]
}
function submit() {
  const selected = app.state.items.filter(item => !excluded.value.includes(item.id)).map(item => item.id)
  error.value = workspace.run(values.value, scenarios[scenarioIndex.value].name, selected)
}

const faceGroups = computed(() => {
  const order: FaceStatus[] = ['left', 'right', 'uncertain', 'unassigned']
  const hints: Record<FaceStatus, string> = {
    left: '收敛到左侧消失点',
    right: '收敛到右侧消失点',
    uncertain: '拿不准侧面的短线，留单说明、不参与拟合',
    unassigned: '旧稿缺少分面字段，需到「延线标记」补充分面',
  }
  return order
    .map(key => ({
      key,
      label: FACE_LABELS[key],
      tone: FACE_TONES[key],
      hint: hints[key],
      items: app.state.items.filter(item => faceOf(item) === key),
    }))
    .filter(group => group.items.length > 0)
})
const selectedCount = computed(() => app.state.items.length - excluded.value.length)
</script>

<template>
  <main>
    <SectionHead :title="meta.modules[2]" hint="先把延线分到左右两面，再在同一条水平线上给出两个消失点；拿不准的线留在校稿单上说明。" />
    <div class="work-grid">
      <form class="panel" novalidate @submit.prevent="submit">
        <h2>演算方案</h2><ScenarioPicker :active="scenarioIndex" @choose="choose" />
        <div class="form-grid compact">
          <FieldInput v-for="field in controls" :key="field.key" :field="field" :value="values[field.key] ?? ''"
            @change="values[field.key] = $event" />
        </div>
        <fieldset class="checklist face-checklist"><legend>输入记录 · 按墙面分面（已选 {{ selectedCount }} 条）</legend>
          <div v-for="group in faceGroups" :key="group.key" class="face-group" :data-testid="'workbench-face-' + group.key">
            <div class="face-group-head">
              <StatusPill :tone="group.tone">{{ group.label }}</StatusPill>
              <small>{{ group.items.length }} 条 · {{ group.hint }}</small>
            </div>
            <label v-for="item in group.items" :key="item.id" class="face-line">
              <input type="checkbox" :checked="!excluded.includes(item.id)" @change="toggle(item.id)" />
              <span class="face-line-name">{{ item.name }}</span>
              <code>{{ item.id }}</code>
            </label>
          </div>
        </fieldset>
        <p class="form-hint">分面在「{{ meta.modules[1] }}」中维护。侧面待定与旧稿待分面的记录默认参与演算并保留在校稿单，但不会计入任一消失点；一面有效线不足时直接给出「暂无法判定」。</p>
        <div class="actions"><AppButton primary type="submit" :disabled="app.state.role === 'reader'" data-testid="run-button">{{ meta.action }}</AppButton>
          <RouterLink v-if="app.state.runs.length >= 2" class="app-link" to="/compare">{{ meta.modules[4] }}</RouterLink>
          <RouterLink v-if="run" class="app-link" to="/handoff">转到{{ meta.modules[3] }}</RouterLink>
        </div>
        <p v-if="error" class="feedback" role="alert">{{ error }}</p>
      </form>
      <ResultPanel v-if="run" :result="run.result" />
      <section v-else class="panel"><h2>等待演算</h2><p>{{ meta.method }}</p></section>
    </div>
  </main>
</template>
