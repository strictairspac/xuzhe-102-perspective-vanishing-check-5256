<script setup lang="ts">
import { computed, ref } from 'vue'
import { meta } from '../core/workspace'
import { groupNames, matchingRecords } from '../core/records'
import { emptyRecord } from '../core/validation'
import { FACE_OPTIONS } from '../domain/faces'
import type { FaceStatus, Item } from '../core/types'
import { fields } from '../domain/records'
import { useWorkspace, workspace } from '../store'
import SectionHead from '../components/SectionHead.vue'
import RecordTable from '../components/RecordTable.vue'
import RecordEditor from '../components/RecordEditor.vue'

const app = useWorkspace()
const query = ref('')
const group = ref('')
const face = ref<FaceStatus | ''>('')
const edited = ref<Item>()
const editable = computed(() => app.state.role === 'operator')
const visible = computed(() => matchingRecords(app.state.items, query.value, group.value, face.value))
</script>

<template>
  <main>
    <SectionHead :title="meta.modules[1]" hint="维护每条延线所属的墙面分面；旧稿打开后先标为「旧稿待分面」，补充分面后再进入双面拟合。">
      <AppButton v-if="editable" primary @click="edited = emptyRecord(fields)">新增记录</AppButton>
    </SectionHead>
    <section class="panel">
      <div class="filters">
        <label class="field"><span>搜索记录</span><input v-model="query" type="search" placeholder="名称、分组、备注或字段值" /></label>
        <label class="field"><span>分组</span><select v-model="group"><option value="">全部分组</option>
          <option v-for="name in groupNames(app.state.items)" :key="name">{{ name }}</option></select>
        </label>
        <label class="field"><span>墙面分面</span><select v-model="face" data-testid="face-filter">
          <option value="">全部分面</option>
          <option v-for="option in FACE_OPTIONS" :key="option.value" :value="option.value">{{ option.label }}</option>
          <option value="unassigned">旧稿待分面</option>
        </select></label>
        <small>{{ visible.length }} / {{ app.state.items.length }} 条</small>
      </div>
      <RecordTable :items="visible" :fields="fields" :editable="editable" @edit="edited = $event" />
    </section>
    <RecordEditor v-if="edited && editable" :source="edited" :on-save="workspace.save" :on-remove="workspace.remove" @close="edited = undefined" />
  </main>
</template>
