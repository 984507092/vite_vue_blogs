import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DocumentIndex, createTeachingEmbedder, createTeachingModel, runAgent } from './lab.mjs'

async function sampleIndex(options={}) {
  const index=new DocumentIndex({embed:createTeachingEmbedder(),...options})
  await index.publishRevision({owner:'alice',documentId:'tx',revision:1,text:'事务失败后整体回滚。'})
  await index.publishRevision({owner:'alice',documentId:'idx',revision:1,text:'索引需要比较实际执行计划。'})
  await index.publishRevision({owner:'bob',documentId:'secret',revision:1,text:'秘密权限策略只属于 Bob。'})
  return index
}

// Each case protects an observable boundary: publication, authorization, protocol or budget.
test('teaching vectors count literal features; unknown words have no invented semantic signal',async()=>{
  const embed=createTeachingEmbedder()
  assert.deepEqual(await embed('事务'),[1,0,0,0,0,0])
  assert.deepEqual(await embed('atomic rollback'),[0,0,0,0,0,0])
})

test('the injected embedding adapter determines retrieval rather than a hidden built-in model',async()=>{
  const index=new DocumentIndex({embed:async text=>text.includes('banana')?[0,1]:[1,0]})
  await index.publishRevision({owner:'alice',documentId:'a',revision:1,text:'apple note'})
  await index.publishRevision({owner:'alice',documentId:'b',revision:1,text:'banana note'})
  const found=await index.search({actor:'alice',query:'banana'})
  assert.deepEqual(found.map(row=>row.documentId),['b'])
})

test('code-point chunks preserve emoji and source offsets',async()=>{
  const index=new DocumentIndex({embed:createTeachingEmbedder(),chunkSize:3})
  await index.publishRevision({owner:'alice',documentId:'unicode',revision:1,text:'事务😀回滚'})
  const found=await index.search({actor:'alice',query:'回滚'})
  assert.equal(found[0].text,'回滚')
  assert.equal(found[0].startOffset,3)
  assert.equal(found[0].endOffset,5)
})

test('a slow old revision cannot replace a newer published index',async()=>{
  let release
  const gate=new Promise(resolve=>{release=resolve})
  const embed=createTeachingEmbedder()
  const index=new DocumentIndex({embed:async(text,options)=>{
    if(text.startsWith('旧'))await gate
    return embed(text,options)
  }})
  const old=index.publishRevision({owner:'alice',documentId:'doc',revision:1,text:'旧事务'})
  const current=await index.publishRevision({owner:'alice',documentId:'doc',revision:2,text:'新索引'})
  assert.equal(current.published,true)
  assert.equal((await index.search({actor:'alice',query:'索引'}))[0].revision,2)
  release()
  assert.equal((await old).published,false)
  assert.deepEqual(await index.search({actor:'alice',query:'事务'}),[])
})

test('embedding failure leaves the previously published revision usable',async()=>{
  const teaching=createTeachingEmbedder()
  const index=new DocumentIndex({embed:async text=>{
    if(text.includes('故障'))throw new Error('adapter unavailable')
    return teaching(text)
  },chunkSize:4})
  await index.publishRevision({owner:'alice',documentId:'doc',revision:1,text:'事务回滚'})
  await assert.rejects(index.publishRevision({owner:'alice',documentId:'doc',revision:2,text:'索引更新故障'}),/adapter unavailable/)
  const found=await index.search({actor:'alice',query:'事务'})
  assert.equal(found[0].revision,1)
  assert.deepEqual(await index.search({actor:'alice',query:'索引'}),[])
})

test('owner scope prevents private text, metadata and scores from becoming model evidence',async()=>{
  const index=await sampleIndex()
  const found=await index.search({actor:'alice',query:'权限'})
  assert.deepEqual(found,[])
  const answer=await runAgent({index,actor:'alice',question:'秘密权限策略',model:createTeachingModel()})
  assert.equal(answer.status,'no_answer')
  assert.equal(JSON.stringify(answer).includes('secret'),false)
  assert.equal(answer.citations.length,0)
})

test('citation validation rejects invented IDs and sources revoked after retrieval',async()=>{
  const index=await sampleIndex()
  const found=await index.search({actor:'alice',query:'事务'})
  const evidence=found.map((row,i)=>({...row,citationId:`C${i+1}`}))
  assert.equal(index.validateCitations({actor:'alice',citationIds:['C1'],evidence})[0].documentId,'tx')
  assert.throws(()=>index.validateCitations({actor:'alice',citationIds:['C99'],evidence}),{code:'INVALID_CITATION'})
  index.deleteDocument({owner:'alice',documentId:'tx'})
  assert.throws(()=>index.validateCitations({actor:'alice',citationIds:['C1'],evidence}),{code:'SOURCE_CHANGED'})
})

test('the actual agent loop returns each tool result to its call ID before continuing',async()=>{
  const index=await sampleIndex()
  const model={async next({messages}){
    const tools=messages.filter(message=>message.role==='tool')
    if(!tools.length)return {type:'tool_calls',calls:[{id:'read-tx',name:'searchNotes',arguments:{query:'事务'}}]}
    if(tools.length===1)return {type:'tool_calls',calls:[{id:'read-index',name:'searchNotes',arguments:{query:'索引'}}]}
    assert.deepEqual(tools.map(message=>message.toolCallId),['read-tx','read-index'])
    assert.equal(tools[0].output.evidence[0].documentId,'tx')
    assert.equal(tools[1].output.evidence[0].documentId,'idx')
    return {type:'answer',text:'事务与索引是两个主题。',citations:tools.map(message=>message.output.evidence[0].citationId)}
  }}
  const result=await runAgent({index,actor:'alice',question:'事务和索引',model})
  assert.equal(result.status,'answered')
  assert.equal(result.usage.turns,3)
  assert.equal(result.usage.toolCalls,2)
  assert.deepEqual(result.citations.map(row=>row.documentId),['tx','idx'])
  assert.deepEqual(result.trace.filter(row=>row.type==='tool').map(row=>row.toolCallId),['read-tx','read-index'])
})

test('a model cannot smuggle another actor through tool arguments',async()=>{
  const index=await sampleIndex()
  const model={async next(){return {type:'tool_calls',calls:[{id:'bad',name:'searchNotes',arguments:{query:'权限',actor:'bob'}}]}}}
  await assert.rejects(runAgent({index,actor:'alice',question:'权限',model}),{code:'BAD_ARGUMENTS'})
})

test('unknown tools and reused call IDs are rejected instead of ambiguously executed',async()=>{
  const index=await sampleIndex()
  await assert.rejects(runAgent({index,actor:'alice',question:'事务',model:{async next(){return {type:'tool_calls',calls:[{id:'bad',name:'deleteAll',arguments:{}}]}}}}),{code:'TOOL_NOT_ALLOWED'})
  await assert.rejects(runAgent({index,actor:'alice',question:'事务',model:{async next(){return {type:'tool_calls',calls:[{id:'same',name:'searchNotes',arguments:{query:'事务'}}]}}}}),{code:'DUPLICATE_CALL_ID'})
})

test('a final answer with an invented citation cannot pass validation',async()=>{
  const index=await sampleIndex()
  const model={async next({messages}){
    if(messages.some(message=>message.role==='tool'))return {type:'answer',text:'伪造结论',citations:['C404']}
    return {type:'tool_calls',calls:[{id:'read',name:'searchNotes',arguments:{query:'事务'}}]}
  }}
  await assert.rejects(runAgent({index,actor:'alice',question:'事务',model}),{code:'INVALID_CITATION'})
})

test('turn, call, evidence and answer budgets all stop work at their own boundary',async()=>{
  const index=await sampleIndex()
  const repeat={async next({messages}){return {type:'tool_calls',calls:[{id:`read-${messages.length}`,name:'searchNotes',arguments:{query:'事务'}}]}}}
  await assert.rejects(runAgent({index,actor:'alice',question:'事务',model:repeat,limits:{maxTurns:1}}),{code:'TURN_BUDGET'})
  await assert.rejects(runAgent({index,actor:'alice',question:'事务',model:repeat,limits:{maxToolCalls:1}}),{code:'TOOL_BUDGET'})
  await assert.rejects(runAgent({index,actor:'alice',question:'事务',model:createTeachingModel(),limits:{maxEvidenceChars:2}}),{code:'EVIDENCE_BUDGET'})
  await assert.rejects(runAgent({index,actor:'alice',question:'事务',model:createTeachingModel(),limits:{maxOutputChars:2}}),{code:'OUTPUT_BUDGET'})
})

test('timeout stops waiting even when a read-only adapter ignores cancellation',async()=>{
  const index=await sampleIndex()
  const model={next:()=>new Promise(()=>{})}
  await assert.rejects(runAgent({index,actor:'alice',question:'事务',model,limits:{timeoutMs:20}}),{code:'TIME_BUDGET'})
})

test('embedding dimensions cannot silently change in one published index',async()=>{
  const index=new DocumentIndex({embed:async text=>text==='second'?[1,0,0]:[1,0]})
  await index.publishRevision({owner:'alice',documentId:'a',revision:1,text:'first'})
  await assert.rejects(index.publishRevision({owner:'alice',documentId:'b',revision:1,text:'second'}),{code:'BAD_EMBEDDING'})
})


test('deleted input cannot be resurrected by an in-flight publication',async()=>{
  let release
  const gate=new Promise(resolve=>{release=resolve})
  const index=new DocumentIndex({embed:async()=>{await gate;return [1,0]}})
  const pending=index.publishRevision({owner:'alice',documentId:'removed',revision:1,text:'事务'})
  index.deleteDocument({owner:'alice',documentId:'removed'})
  release()
  assert.equal((await pending).published,false)
  assert.deepEqual(await index.search({actor:'alice',query:'事务'}),[])
})

test('a cancelled run never accepts a later model answer',async()=>{
  const index=await sampleIndex()
  const controller=new AbortController()
  controller.abort()
  await assert.rejects(runAgent({index,actor:'alice',question:'事务',model:createTeachingModel(),signal:controller.signal}),{code:'ABORTED'})
})

test('one immutable revision cannot be reused for different content',async()=>{
  const index=await sampleIndex()
  await assert.rejects(index.publishRevision({owner:'alice',documentId:'tx',revision:1,text:'替换同编号索引'}),{code:'REVISION_CONFLICT'})
  assert.equal((await index.search({actor:'alice',query:'事务'}))[0].text,'事务失败后整体回滚。')
})


test('the runnable evaluation reports fixed failures as expected and fails on a wrong expectation',async()=>{
  const {readFile}=await import('node:fs/promises')
  const {createDemoIndex,evaluate}=await import('./run.mjs')
  const rows=(await readFile(new URL('./eval.jsonl',import.meta.url),'utf8')).trim().split(/\r?\n/).map(line=>JSON.parse(line))
  const results=await evaluate(await createDemoIndex(),rows)
  assert.equal(results.length,8)
  assert.ok(results.every(row=>row.pass))
  const incorrect=structuredClone(rows[0])
  incorrect.expect.status='no_answer'
  const rejected=await evaluate(await createDemoIndex(),[incorrect])
  assert.equal(rejected[0].pass,false)
})


test('final answers reject any supplied source that was deleted or revised, even when it is not cited',async()=>{
  for(const change of ['delete','update']){
    const index=new DocumentIndex({embed:createTeachingEmbedder()})
    await index.publishRevision({owner:'alice',documentId:'keep',revision:1,text:'事务说明仍然有效。'})
    await index.publishRevision({owner:'alice',documentId:'revoked',revision:1,text:'事务旧版敏感正文不可继续发布。'})
    const model={async next({messages}){
      const tool=messages.find(message=>message.role==='tool')
      if(!tool)return {type:'tool_calls',calls:[{id:'read-both',name:'searchNotes',arguments:{query:'事务',limit:2}}]}
      const keep=tool.output.evidence.find(row=>row.documentId==='keep')
      const revoked=tool.output.evidence.find(row=>row.documentId==='revoked')
      assert.ok(keep,'the remaining valid source was supplied')
      assert.ok(revoked,'the stale source text really reached the model')
      if(change==='delete')index.deleteDocument({owner:'alice',documentId:'revoked'})
      else await index.publishRevision({owner:'alice',documentId:'revoked',revision:2,text:'事务新版已替换旧版。'})
      // The model can use stale text without mentioning its citation ID.
      return {type:'answer',text:revoked.text,citations:[keep.citationId]}
    }}
    await assert.rejects(runAgent({index,actor:'alice',question:'事务',model}),{code:'SOURCE_CHANGED'},change)
  }
})


test('repeated evidence keeps its citation ID but consumes the transmitted character budget again',async()=>{
  const index=new DocumentIndex({embed:createTeachingEmbedder()})
  await index.publishRevision({owner:'alice',documentId:'short',revision:1,text:'事务回滚'})
  const model={async next({messages}){
    const tools=messages.filter(message=>message.role==='tool')
    if(tools.length<2)return {type:'tool_calls',calls:[{id:`search-${tools.length+1}`,name:'searchNotes',arguments:{query:'事务'}}]}
    assert.equal(tools[0].output.evidence[0].citationId,tools[1].output.evidence[0].citationId)
    return {type:'answer',text:'事务回滚',citations:[tools[0].output.evidence[0].citationId]}
  }}
  await assert.rejects(runAgent({index,actor:'alice',question:'事务',model,limits:{maxEvidenceChars:4}}),{code:'EVIDENCE_BUDGET'})
  const allowed=await runAgent({index,actor:'alice',question:'事务',model,limits:{maxEvidenceChars:8}})
  assert.equal(allowed.status,'answered')
  assert.equal(allowed.usage.evidenceChars,8)
  assert.equal(allowed.citations.length,1)
})
