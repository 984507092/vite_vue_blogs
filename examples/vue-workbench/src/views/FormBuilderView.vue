<script setup lang="ts">
import { computed, ref } from 'vue'
import DynamicForm from '../components/DynamicForm.vue'
import type { Field, FieldType, FormValues } from '../domain/forms'
import { validateSchema } from '../domain/forms'
import { useSessionStore } from '../stores/session'
const session = useSessionStore()
const fields = ref<Field[]>([{ id: 'name', label: '姓名', type: 'text', required: true }, { id: 'team', label: '团队', type: 'select', required: true, options: ['产品', '研发', '设计'] }])
const newType = ref<FieldType>('text')
const importText = ref('')
const importError = ref('')
const submitted = ref<FormValues | null>(null)
const schema = computed(() => JSON.stringify(fields.value, null, 2))
function addField() {
  if (!session.allows('forms:edit') || fields.value.length >= 30) return
  const id = 'field_' + crypto.randomUUID().replaceAll('-', '').slice(0, 12)
  fields.value.push({ id, label: '新字段', type: newType.value, required: false, ...(newType.value === 'select' ? { options: ['选项一', '选项二'] } : {}) })
}
function removeField(id: string) { if (session.allows('forms:edit')) fields.value = fields.value.filter(field => field.id !== id) }
function moveField(index: number, offset: number) {
  if (!session.allows('forms:edit')) return
  const target = index + offset
  if (target < 0 || target >= fields.value.length) return
  const next = [...fields.value]
  ;[next[index], next[target]] = [next[target], next[index]]
  fields.value = next
}
function dropField(event: DragEvent, target: number) {
  const raw = event.dataTransfer?.getData('text/plain')
  if (!raw || !session.allows('forms:edit')) return
  const source = Number(raw)
  if (!Number.isInteger(source) || source < 0 || source >= fields.value.length || source === target) return
  const next = [...fields.value]
  const [field] = next.splice(source, 1)
  next.splice(target, 0, field)
  fields.value = next
}
function importSchema() {
  if (!session.allows('forms:edit')) return
  try {
    const value: unknown = JSON.parse(importText.value)
    const errors = validateSchema(value)
    if (errors.length) throw new Error(errors.join(' '))
    fields.value = value as Field[]
    submitted.value = null
    importError.value = ''
  } catch (error) { importError.value = error instanceof Error ? error.message : '导入失败。' }
}
</script>
<template>
  <header><p class="eyebrow">项目二</p><h2>动态表单与 Schema</h2><p>添加、编辑、拖动或按钮调整字段顺序，预览由同一份 Schema 渲染。只支持三种受控字段，不执行表达式。</p></header>
  <div class="two-columns">
    <section class="panel"><h3>字段设计</h3><p v-if="!session.allows('forms:edit')" class="notice">访客可填写预览，切换编辑者可修改设计。</p><div class="inline"><label>新字段类型<select v-model="newType"><option value="text">文本</option><option value="number">数字</option><option value="select">选择</option></select></label><button :disabled="!session.allows('forms:edit') || fields.length >= 30" @click="addField">添加字段</button></div>
      <ol class="plain-list"><li v-for="(field, index) in fields" :key="field.id" class="design-row" :draggable="session.allows('forms:edit')" @dragstart="$event.dataTransfer?.setData('text/plain', String(index))" @dragover.prevent @drop.prevent="dropField($event, index)"><label>标题<input v-model="field.label" :disabled="!session.allows('forms:edit')" maxlength="60" /></label><label class="checkbox"><input v-model="field.required" type="checkbox" :disabled="!session.allows('forms:edit')" />必填</label><div class="inline"><button class="secondary" :disabled="!session.allows('forms:edit') || index === 0" @click="moveField(index, -1)">上移</button><button class="secondary" :disabled="!session.allows('forms:edit') || index === fields.length - 1" @click="moveField(index, 1)">下移</button><button class="secondary" :disabled="!session.allows('forms:edit')" @click="removeField(field.id)">删除</button></div></li></ol>
    </section>
    <section class="panel"><h3>运行预览</h3><DynamicForm :fields="fields" @submit="submitted = $event" /><p v-if="fields.length === 0">请先添加字段。</p><pre v-if="submitted" aria-label="提交数据">{{ JSON.stringify(submitted, null, 2) }}</pre></section>
  </div>
  <section class="panel"><h3>Schema 导出与导入</h3><pre>{{ schema }}</pre><label>粘贴 Schema JSON<textarea v-model="importText" rows="5" /></label><button :disabled="!session.allows('forms:edit')" @click="importSchema">验证并替换设计</button><p v-if="importError" role="alert" class="error">{{ importError }}</p><p>字段模型是本项目的教学子集，并不宣称完整实现 JSON Schema 标准。刷新会重置设计。</p></section>
</template>
