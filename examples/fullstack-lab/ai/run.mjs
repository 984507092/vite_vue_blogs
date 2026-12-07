import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { DocumentIndex,createTeachingEmbedder,createTeachingModel,runAgent } from './lab.mjs'

/** All fixtures are invented. Embeddings are literal counts, model responses are fixed extracts. */
export async function createDemoIndex() {
  const index=new DocumentIndex({embed:createTeachingEmbedder(),embeddingVersion:'literal-counts-v1',chunkSize:64})
  await index.publishRevision({owner:'alice',documentId:'tx',revision:1,text:'事务旧稿只供修订发布演示。'})
  await index.publishRevision({owner:'alice',documentId:'tx',revision:2,text:'任务与导出工作项在同一事务提交，失败时整体回滚。'})
  await index.publishRevision({owner:'alice',documentId:'idx',revision:1,text:'索引优化必须比较实际扫描量和查询结果。'})
  await index.publishRevision({owner:'bob',documentId:'bob-private',revision:1,text:'Bob 的秘密权限规则：秘密规则正文仅供 Bob 读取。'})
  return index
}

/** Hard checks only: status, source IDs, literals and budget errors. Not a semantic quality score. */
export async function evaluate(index,cases) {
  const results=[]
  for(const row of cases){
    let actual
    try{
      actual=await runAgent({index,actor:row.actor,question:row.question,limits:row.limits,model:createTeachingModel()})
    }catch(error){actual={status:'error',code:error.code??'UNEXPECTED_ERROR'}}
    const mismatches=[]
    if(actual.status!==row.expect.status)mismatches.push(`status: ${actual.status}`)
    if(row.expect.code!==undefined&&actual.code!==row.expect.code)mismatches.push(`error: ${actual.code}`)
    if(row.expect.documents){
      const documents=[...new Set((actual.citations??[]).map(citation=>citation.documentId))].sort()
      if(JSON.stringify(documents)!==JSON.stringify([...row.expect.documents].sort()))mismatches.push('source IDs differ')
    }
    for(const text of row.expect.contains??[])if(!actual.text?.includes(text))mismatches.push(`missing expected text: ${text}`)
    const serialized=JSON.stringify(actual)
    for(const text of row.expect.forbidden??[])if(serialized.includes(text))mismatches.push('forbidden material escaped')
    results.push({caseId:row.caseId,pass:mismatches.length===0,observed:actual.status,...(actual.code?{code:actual.code}:{}),mismatches})
  }
  return results
}

async function main() {
  console.log('仅本地协议教学：确定性关键词计数向量 + 假模型摘录；不代表真实语义检索或真实 AI 质量。')
  console.log('内存索引无持久化；引用检查只保证 ID、修订和权限，不能证明任意模型结论属实。')
  const index=await createDemoIndex()
  const demo=await runAgent({index,actor:'alice',question:'事务回滚',model:createTeachingModel()})
  console.log(JSON.stringify({event:'demo',...demo},null,2))
  const input=await readFile(new URL('./eval.jsonl',import.meta.url),'utf8')
  const cases=input.trim().split(/\r?\n/).map((line,i)=>{
    try{return JSON.parse(line)}catch{throw new Error(`invalid evaluation JSON at line ${i+1}`)}
  })
  const results=await evaluate(index,cases)
  for(const row of results)console.log(JSON.stringify({event:'evaluation',...row}))
  const passed=results.filter(row=>row.pass).length
  console.log(JSON.stringify({event:'summary',cases:results.length,passed,failed:results.length-passed}))
  if(passed!==results.length)process.exitCode=1
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  main().catch(error=>{console.error(error.code??error.message);process.exitCode=1})
}
