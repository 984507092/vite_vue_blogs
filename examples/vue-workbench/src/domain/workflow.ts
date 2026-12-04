export type WorkflowNode = { id: string; title: string; kind: 'start' | 'task' | 'decision' | 'end' }
export type WorkflowEdge = { id: string; from: string; to: string; branch?: 'yes' | 'no' }
export type Workflow = { nodes: WorkflowNode[]; edges: WorkflowEdge[] }

export function initialWorkflow(): Workflow {
  return {
    nodes: [{ id: 'start', title: '开始', kind: 'start' }, { id: 'review', title: '准备审批资料', kind: 'task' }, { id: 'decision', title: '是否批准', kind: 'decision' }, { id: 'accepted', title: '批准结束', kind: 'end' }, { id: 'rejected', title: '拒绝结束', kind: 'end' }],
    edges: [{ id: 'e1', from: 'start', to: 'review' }, { id: 'e2', from: 'review', to: 'decision' }, { id: 'e3', from: 'decision', to: 'accepted', branch: 'yes' }, { id: 'e4', from: 'decision', to: 'rejected', branch: 'no' }],
  }
}

export function validateWorkflow(workflow: Workflow): string[] {
  const errors: string[] = []
  const ids = new Set(workflow.nodes.map(node => node.id))
  if (ids.size !== workflow.nodes.length) errors.push('节点 ID 重复。')
  if (workflow.nodes.filter(node => node.kind === 'start').length !== 1) errors.push('必须恰有一个开始节点。')
  if (!workflow.nodes.some(node => node.kind === 'end')) errors.push('至少需要一个结束节点。')
  if (workflow.nodes.length > 50 || workflow.edges.length > 100) errors.push('教学流程超过规模限制。')
  for (const edge of workflow.edges) if (!ids.has(edge.from) || !ids.has(edge.to)) errors.push('连线引用不存在的节点。')
  for (const node of workflow.nodes) {
    const outgoing = workflow.edges.filter(edge => edge.from === node.id)
    if (node.kind === 'decision' && (outgoing.length !== 2 || !outgoing.some(edge => edge.branch === 'yes') || !outgoing.some(edge => edge.branch === 'no'))) errors.push('分支节点需要 yes/no 各一条连线。')
    if (node.kind === 'end' && outgoing.length !== 0) errors.push('结束节点不能有出线。')
    if ((node.kind === 'start' || node.kind === 'task') && outgoing.length !== 1) errors.push('开始和任务节点需要一条出线。')
  }
  const visiting = new Set<string>()
  const visited = new Set<string>()
  function visit(id: string) {
    if (visiting.has(id)) { errors.push('流程不能有环。'); return }
    if (visited.has(id)) return
    visiting.add(id)
    for (const edge of workflow.edges.filter(item => item.from === id && ids.has(item.to))) visit(edge.to)
    visiting.delete(id)
    visited.add(id)
  }
  const start = workflow.nodes.find(node => node.kind === 'start')
  if (start) visit(start.id)
  if (visited.size !== ids.size) errors.push('存在不可达节点。')
  return [...new Set(errors)]
}

export function runWorkflow(workflow: Workflow, context: { approved: boolean }): { path: string[]; status: 'completed' } {
  const errors = validateWorkflow(workflow)
  if (errors.length) throw new Error(errors.join(' '))
  const path: string[] = []
  let current = workflow.nodes.find(node => node.kind === 'start')!
  for (let step = 0; step < 50; step += 1) {
    path.push(current.id)
    if (current.kind === 'end') return { path, status: 'completed' }
    const edge = workflow.edges.find(item => item.from === current.id && (current.kind !== 'decision' || item.branch === (context.approved ? 'yes' : 'no')))!
    current = workflow.nodes.find(node => node.id === edge.to)!
  }
  throw new Error('流程步数超限。')
}
