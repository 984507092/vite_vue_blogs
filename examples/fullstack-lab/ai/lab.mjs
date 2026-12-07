/**
 * Dependency-free, in-memory AI protocol lab. No network, paid model or real semantic vectors.
 * Embed adapter: async embed(text, { signal }) -> finite number[] of one fixed dimension.
 * Model adapter: async next({ messages, tools, signal }) ->
 *   {type:'tool_calls',calls:[{id,name,arguments}]} |
 *   {type:'answer',text,citations:['C1']} | {type:'no_answer'}.
 * Real providers must adapt their wire format to this contract and honor AbortSignal.
 * Citation checks prove source identity/permission, not that arbitrary generated prose is true.
 */
export class LabError extends Error {
  constructor(code,message) { super(message);this.name='LabError';this.code=code }
}
function fail(code,message) { throw new LabError(code,message) }
function requiredText(value,label,max=20000) {
  if(typeof value!=='string'||!value.trim()||Array.from(value).length>max)fail('BAD_INPUT',`${label} is invalid`)
  return value
}
function positive(value,label,max=100000) {
  if(!Number.isSafeInteger(value)||value<1||value>max)fail('BAD_INPUT',`${label} is invalid`)
  return value
}
function checkAbort(signal) {
  if(signal?.aborted)throw signal.reason instanceof LabError?signal.reason:new LabError('ABORTED','operation cancelled')
}
async function abortable(operation,signal) {
  checkAbort(signal)
  if(!signal)return operation()
  let onAbort
  const aborted=new Promise((_,reject)=>{
    onAbort=()=>reject(signal.reason instanceof LabError?signal.reason:new LabError('ABORTED','operation cancelled'))
    signal.addEventListener('abort',onAbort,{once:true})
  })
  try{return await Promise.race([Promise.resolve().then(operation),aborted])}
  finally{signal.removeEventListener('abort',onAbort)}
}
function vector(value,dimension) {
  if(!Array.isArray(value)||!value.length||value.length>8192||value.some(n=>!Number.isFinite(n))||
    (dimension!==undefined&&value.length!==dimension))fail('BAD_EMBEDDING','invalid or incompatible embedding')
  return [...value]
}
function cosine(a,b) {
  const normA=Math.hypot(...a),normB=Math.hypot(...b)
  if(!normA||!normB)return 0
  return a.reduce((sum,n,i)=>sum+(n/normA)*(b[i]/normB),0)
}

/** Literal keyword counts in this fixed order. This is NOT semantic understanding. */
export function createTeachingEmbedder() {
  const features=['事务','回滚','索引','权限','队列','重试']
  return async(text,{signal}={})=>{
    checkAbort(signal)
    return features.map(word=>text.split(word).length-1)
  }
}

/** Fixed-size Unicode code-point chunks; no semantic splitter, OCR or PDF page claims. */
function chunksOf(text,size,documentId,revision) {
  const points=Array.from(text),chunks=[]
  for(let start=0;start<points.length;start+=size){
    const end=Math.min(points.length,start+size)
    chunks.push({chunkId:`${documentId}:r${revision}:c${chunks.length+1}`,
      documentId,revision,text:points.slice(start,end).join(''),
      startOffset:start,endOffset:end,offsetUnit:'unicode-code-point'})
  }
  return chunks
}

export class DocumentIndex {
  #documents=new Map()
  #dimension
  #embed
  #chunkSize
  constructor({embed,embeddingVersion='teaching-literal-v1',chunkSize=160}={}) {
    if(typeof embed!=='function')fail('BAD_INPUT','embed adapter required')
    this.#embed=embed
    this.#chunkSize=positive(chunkSize,'chunkSize',20000)
    this.embeddingVersion=requiredText(embeddingVersion,'embeddingVersion',100)
  }
  async publishRevision({owner,documentId,revision,text,signal}) {
    requiredText(owner,'owner',100);requiredText(documentId,'documentId',100)
    positive(revision,'revision');requiredText(text,'text')
    const key=JSON.stringify([owner,documentId]),previous=this.#documents.get(key)
    if(previous&&(revision<previous.revision||(revision===previous.revision&&text!==previous.text)))
      fail('REVISION_CONFLICT','revision must identify one immutable input')
    if(previous?.active?.revision===revision)return {published:true,revision,chunks:previous.active.chunks.length}
    const state=previous?.revision===revision?previous:{owner,documentId,revision,text,active:previous?.active??null}
    this.#documents.set(key,state)
    // Stage in private local data. Failed or superseded work never publishes a partial index.
    const staged=chunksOf(text,this.#chunkSize,documentId,revision)
    for(const chunk of staged)chunk.vector=vector(await abortable(()=>this.#embed(chunk.text,{signal}),signal),staged[0]?.vector?.length)
    checkAbort(signal)
    if(this.#documents.get(key)!==state)return {published:false,revision,reason:'superseded'}
    const dimension=staged[0].vector.length
    if(this.#dimension!==undefined&&this.#dimension!==dimension)fail('BAD_EMBEDDING','embedding dimension changed; build a new index')
    this.#dimension=dimension
    state.active={revision,chunks:staged}
    return {published:true,revision,chunks:staged.length}
  }
  deleteDocument({owner,documentId}) {
    requiredText(owner,'owner',100);requiredText(documentId,'documentId',100)
    return this.#documents.delete(JSON.stringify([owner,documentId]))
  }
  async search({actor,query,limit=3,signal}) {
    requiredText(actor,'actor',100);requiredText(query,'query',2000);positive(limit,'limit',5)
    checkAbort(signal)
    // Only this server-selected actor's active chunks enter candidate generation or scoring.
    if(![...this.#documents.values()].some(row=>row.owner===actor&&row.active))return []
    const queryVector=vector(await abortable(()=>this.#embed(query,{signal}),signal),this.#dimension)
    checkAbort(signal)
    const matches=[]
    for(const state of this.#documents.values()){
      if(state.owner!==actor||!state.active)continue
      for(const chunk of state.active.chunks){
        const score=cosine(queryVector,chunk.vector)
        if(score>0){const {vector:_,...source}=chunk;matches.push({...source,score})}
      }
    }
    return matches.sort((a,b)=>b.score-a.score||a.chunkId.localeCompare(b.chunkId)).slice(0,limit)
  }
  validateCitations({actor,citationIds,evidence}) {
    requiredText(actor,'actor',100)
    if(!Array.isArray(citationIds)||!citationIds.length||citationIds.some(id=>typeof id!=='string')||
      new Set(citationIds).size!==citationIds.length)fail('INVALID_CITATION','nonempty unique citation IDs required')
    return citationIds.map(citationId=>{
      const source=evidence.find(row=>row.citationId===citationId)
      if(!source)fail('INVALID_CITATION','citation was not supplied in this run')
      const active=this.#documents.get(JSON.stringify([actor,source.documentId]))?.active
      const current=active?.chunks.find(chunk=>chunk.chunkId===source.chunkId)
      if(active?.revision!==source.revision||current?.text!==source.text)fail('SOURCE_CHANGED','source no longer available at the cited revision')
      const {score:_,...citation}=source
      return citation
    })
  }
}

/** Fake model: request retrieval, then quote its first authorized result or explicitly abstain. */
export function createTeachingModel() {
  return {async next({messages,signal}){
    checkAbort(signal)
    const tool=messages.findLast(message=>message.role==='tool')
    if(!tool)return {type:'tool_calls',calls:[{
      id:'search-1',name:'searchNotes',arguments:{query:messages[0].content,limit:3},
    }]}
    const first=tool.output.evidence[0]
    return first?{type:'answer',text:`教学摘录：${first.text}`,citations:[first.citationId]}:{type:'no_answer'}
  }}
}

const defaults={maxTurns:4,maxToolCalls:3,maxEvidenceChars:4000,maxOutputChars:2000,timeoutMs:1000}
const tools=[{name:'searchNotes',description:'Search only the current actor’s active notes.',
  arguments:{query:'nonempty string',limit:'integer 1..5, optional'}}]

/** Read-only tools only. Timeout stops waiting; it cannot kill a misbehaving adapter's CPU work. */
export async function runAgent({index,actor,question,model,limits={},signal}) {
  requiredText(actor,'actor',100);requiredText(question,'question',2000)
  if(!(index instanceof DocumentIndex)||typeof model?.next!=='function')fail('BAD_INPUT','index and model adapter required')
  if(Object.keys(limits).some(key=>!Object.hasOwn(defaults,key)))fail('BAD_INPUT','unknown budget')
  const budget={...defaults,...limits}
  for(const [key,value] of Object.entries(budget))positive(value,key)
  const controller=new AbortController()
  const cancel=()=>controller.abort(new LabError('ABORTED','operation cancelled'))
  if(signal?.aborted)cancel();else signal?.addEventListener('abort',cancel,{once:true})
  const timer=setTimeout(()=>controller.abort(new LabError('TIME_BUDGET','total time budget exhausted')),budget.timeoutMs)
  const messages=[{role:'user',content:question}],trace=[],evidence=[],calls=new Set()
  const usage={turns:0,toolCalls:0,evidenceChars:0}
  try{
    for(let turn=1;turn<=budget.maxTurns;turn++){
      usage.turns=turn
      const reply=await abortable(()=>model.next({messages:structuredClone(messages),tools:structuredClone(tools),signal:controller.signal}),controller.signal)
      checkAbort(controller.signal)
      if(!reply||typeof reply!=='object')fail('BAD_MODEL_REPLY','model reply must be an object')
      if(JSON.stringify(reply).length>30000)fail('OUTPUT_BUDGET','model protocol response too large')
      trace.push({turn,type:'model',responseType:reply.type})
      if(reply.type==='no_answer')return {status:'no_answer',text:'没有可用证据。',citations:[],usage,trace}
      if(reply.type==='answer'){
        requiredText(reply.text,'answer',20000)
        if(Array.from(reply.text).length>budget.maxOutputChars)fail('OUTPUT_BUDGET','answer budget exhausted')
        // The model may use any supplied source text while citing only a different source.
        // Recheck the complete evidence set before releasing generated prose.
        if(evidence.length)index.validateCitations({actor,citationIds:evidence.map(row=>row.citationId),evidence})
        const citations=index.validateCitations({actor,citationIds:reply.citations,evidence})
        return {status:'answered',text:reply.text,citations,usage,trace}
      }
      if(reply.type!=='tool_calls'||!Array.isArray(reply.calls)||!reply.calls.length)fail('BAD_MODEL_REPLY','tool calls or final answer required')
      if(usage.toolCalls+reply.calls.length>budget.maxToolCalls)fail('TOOL_BUDGET','tool call budget exhausted')
      // Validate the whole batch before executing any call. Actor is never a model argument.
      const batchIds=new Set()
      for(const call of reply.calls){
        requiredText(call?.id,'call id',100)
        if(calls.has(call.id)||batchIds.has(call.id))fail('DUPLICATE_CALL_ID','call ID already used')
        batchIds.add(call.id)
        if(call.name!=='searchNotes')fail('TOOL_NOT_ALLOWED','tool not registered')
        const args=call.arguments
        if(!args||typeof args!=='object'||Array.isArray(args)||Object.keys(args).some(key=>!['query','limit'].includes(key))||
          typeof args.query!=='string'||!args.query.trim()||Array.from(args.query).length>2000||
          (args.limit!==undefined&&(!Number.isSafeInteger(args.limit)||args.limit<1||args.limit>5)))fail('BAD_ARGUMENTS','invalid search arguments')
      }
      messages.push({role:'assistant',calls:structuredClone(reply.calls)})
      for(const call of reply.calls){
        calls.add(call.id);usage.toolCalls++
        const found=await abortable(()=>index.search({actor,query:call.arguments.query,limit:call.arguments.limit??3,signal:controller.signal}),controller.signal)
        // Count each newly supplied tool message, including repeated source text.
        // This is a character budget, not the provider's protocol/history token usage.
        const transmittedChars=found.reduce((sum,source)=>sum+Array.from(source.text).length,0)
        if(usage.evidenceChars+transmittedChars>budget.maxEvidenceChars)fail('EVIDENCE_BUDGET','evidence budget exhausted')
        usage.evidenceChars+=transmittedChars
        const supplied=found.map(source=>{
          let entry=evidence.find(row=>row.chunkId===source.chunkId&&row.documentId===source.documentId&&row.revision===source.revision)
          if(!entry){
            entry={...source,citationId:`C${evidence.length+1}`};evidence.push(entry)
          }
          return entry
        })
        messages.push({role:'tool',toolCallId:call.id,name:call.name,output:{evidence:supplied}})
        trace.push({turn,type:'tool',toolCallId:call.id,name:call.name,resultCount:supplied.length})
      }
    }
    fail('TURN_BUDGET','model turn budget exhausted')
  }finally{
    clearTimeout(timer);signal?.removeEventListener('abort',cancel)
  }
}
