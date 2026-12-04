<script setup lang="ts">
import { computed, ref } from 'vue'
import { initialWorkflow, runWorkflow, validateWorkflow } from '../domain/workflow'
import { useSessionStore } from '../stores/session'
const session = useSessionStore()
const workflow = ref(initialWorkflow())
const approved = ref(false)
const result = ref<string[]>([])
const runError = ref('')
const from = ref('')
const to = ref('')
const branch = ref<'' | 'yes' | 'no'>('')
const errors = computed(() => validateWorkflow(workflow.value))
const position = (index: number) => ({ x: 110 + index % 3 * 230, y: 50 + Math.floor(index / 3) * 100 })
const canvasHeight = computed(() => Math.max(220, Math.ceil(workflow.value.nodes.length / 3) * 100 + 40))
function point(id: string) { return position(workflow.value.nodes.findIndex(node => node.id === id)) }
function addNode() {
  if (!session.allows('workflow:edit') || workflow.value.nodes.length >= 50) return
  workflow.value.nodes.push({ id: 'task_' + crypto.randomUUID().slice(0, 8), title: '新任务', kind: 'task' })
}
function removeNode(id: string) {
  if (!session.allows('workflow:edit')) return
  workflow.value.nodes = workflow.value.nodes.filter(node => node.id !== id)
  workflow.value.edges = workflow.value.edges.filter(edge => edge.from !== id && edge.to !== id)
}
function addEdge() {
  if (!session.allows('workflow:edit') || !from.value || !to.value || workflow.value.edges.length >= 100) return
  workflow.value.edges.push({ id: crypto.randomUUID(), from: from.value, to: to.value, ...(branch.value ? { branch: branch.value } : {}) })
}
function execute() {
  try { result.value = runWorkflow(workflow.value, { approved: approved.value }).path; runError.value = '' }
  catch (error) { result.value = []; runError.value = error instanceof Error ? error.message : '执行失败。' }
}
</script>
<template>
  <header><p class="eyebrow">项目三</p><h2>工作流设计与执行</h2><p>编辑节点标题、添加任务和连线，校验有向无环结构，再用明确批准值运行分支。没有外部审批或任务持久服务。</p></header>
  <section class="panel"><h3>流程图</h3><div class="diagram-scroll"><svg width="740" :height="canvasHeight" role="img" aria-label="工作流节点与连线"><line v-for="edge in workflow.edges" :key="edge.id" :x1="point(edge.from).x" :y1="point(edge.from).y" :x2="point(edge.to).x" :y2="point(edge.to).y" stroke="#899bb4" stroke-width="2" /><g v-for="(node, index) in workflow.nodes" :key="node.id" :transform="`translate(${position(index).x - 85},${position(index).y - 22})`"><rect width="170" height="44" rx="8" :fill="result.includes(node.id) ? '#d8efe7' : '#e8eef8'" stroke="#587194" /><text x="85" y="27" text-anchor="middle" fill="#172c44">{{ node.title.slice(0, 12) }}</text></g></svg></div><p>执行路径也显示为文字，流程图不是唯一信息入口。</p></section>
  <div class="two-columns"><section class="panel"><h3>节点配置</h3><button :disabled="!session.allows('workflow:edit')" @click="addNode">添加任务节点</button><ul class="plain-list"><li v-for="node in workflow.nodes" :key="node.id" class="design-row"><label>{{ node.kind }} · {{ node.id }}<input v-model="node.title" :disabled="!session.allows('workflow:edit')" maxlength="40" /></label><button class="secondary" :disabled="!session.allows('workflow:edit')" @click="removeNode(node.id)">删除节点及相关连线</button></li></ul></section>
  <section class="panel"><h3>连线与执行</h3><label>起点<select v-model="from"><option value="">请选择</option><option v-for="node in workflow.nodes" :key="node.id" :value="node.id">{{ node.title }}</option></select></label><label>终点<select v-model="to"><option value="">请选择</option><option v-for="node in workflow.nodes" :key="node.id" :value="node.id">{{ node.title }}</option></select></label><label>分支<select v-model="branch"><option value="">普通连线</option><option value="yes">yes</option><option value="no">no</option></select></label><button :disabled="!session.allows('workflow:edit')" @click="addEdge">添加连线</button><ul><li v-for="edge in workflow.edges" :key="edge.id">{{ edge.from }} → {{ edge.to }} {{ edge.branch }} <button class="secondary" :disabled="!session.allows('workflow:edit')" @click="workflow.edges = workflow.edges.filter(item => item.id !== edge.id)">删除连线</button></li></ul><p v-if="errors.length" class="error">{{ errors.join(' ') }}</p><label class="checkbox"><input v-model="approved" type="checkbox" />模拟人工批准</label><button :disabled="errors.length > 0" @click="execute">运行教学流程</button><p v-if="runError" role="alert" class="error">{{ runError }}</p><p v-if="result.length" aria-live="polite">执行路径：{{ result.join(' → ') }}</p></section></div>
</template>
