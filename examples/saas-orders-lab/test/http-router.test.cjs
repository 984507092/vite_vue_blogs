const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { once } = require('node:events');
const { createRouter } = require('../node/http-router.cjs');
const { createDomain } = require('../shared/domain.cjs');
const { createLoginServer } = require('../node/login-first.cjs');

test('native router registers exact method/path handlers and awaits their result', async t => {
  const router = createRouter();
  let calls = 0;
  router.post('/api/v1/auth/login', async (_req, res) => {
    await Promise.resolve(); calls++;
    res.writeHead(200, { 'content-type':'application/json' });
    res.end(JSON.stringify({ message:'handler reached' }));
  });
  assert.throws(()=>router.post('/api/v1/auth/login',()=>{}), /already registered/);
  const server=http.createServer(async(req,res)=>{
    if (!await router.dispatch(req,res)) { req.resume(); res.writeHead(404); res.end(); }
  });
  server.listen(0,'127.0.0.1'); await once(server,'listening');
  t.after(async()=>{server.closeIdleConnections();await new Promise(r=>server.close(r));});
  const base='http://127.0.0.1:'+server.address().port;
  const yes=await fetch(base+'/api/v1/auth/login?source=lesson',{method:'POST'});
  assert.equal(yes.status,200); assert.deepEqual(await yes.json(),{message:'handler reached'});
  for(const [method,path] of [['GET','/api/v1/auth/login'],['POST','/api/v1/auth/login/extra'],['POST','/api/v1/auth/login/']]){
    const response=await fetch(base+path,{method});assert.equal(response.status,404);await response.arrayBuffer();
  }
  assert.equal(calls,1);
});

test('native router does not swallow a handler error; the HTTP boundary owns its response', async()=>{
  const router=createRouter();
  router.get('/failure',async()=>{throw new Error('controlled failure');});
  await assert.rejects(()=>router.dispatch({method:'GET',url:'/failure'},{}),/controlled failure/);
});

test('complete native table entry logs in then authenticates the registered orders handler', async t => {
  const domain=createDomain(':memory:');
  const secret='router-test-'+ 's'.repeat(40), learningLoginPassword='router-fixture-'+ 'p'.repeat(24);
  const server=createLoginServer({domain,secret,learningLoginPassword});
  server.listen(0,'127.0.0.1');await once(server,'listening');
  t.after(async()=>{server.closeIdleConnections();await new Promise(r=>server.close(r));domain.close();});
  const base='http://127.0.0.1:'+server.address().port;
  const login=await fetch(base+'/api/v1/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:'buyer-a',password:learningLoginPassword})});
  assert.equal(login.status,200);const {data}=await login.json();
  const denied=await fetch(base+'/api/v1/orders');assert.equal(denied.status,401);await denied.arrayBuffer();
  const listed=await fetch(base+'/api/v1/orders',{headers:{authorization:'Bearer '+data.accessToken,'x-tenant-id':'tenant-a'}});
  assert.equal(listed.status,200);assert.equal((await listed.json()).data.total,0);
});
