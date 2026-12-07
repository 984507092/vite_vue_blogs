const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { createRouteServer } = require('../node/route-first.cjs');
test('routing exercise matches POST and exact path, reads JSON, never returns a password or token', async t => {
  const server = createRouteServer(); server.listen(0, '127.0.0.1'); await once(server, 'listening');
  t.after(async()=>{server.closeIdleConnections(); await new Promise(resolve=>server.close(resolve));});
  const base='http://127.0.0.1:'+server.address().port;
  const response=await fetch(base+'/api/v1/auth/login', {method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:'buyer-a',password:'route-only-test'})});
  assert.equal(response.status,200);
  assert.deepEqual(await response.json(),{message:'已命中login路由',username:'buyer-a'});
  for(const [method,path] of [['GET','/api/v1/auth/login'],['POST','/api/v1/auth/login/extra']]){
    const result=await fetch(base+path,{method});assert.equal(result.status,404);await result.arrayBuffer();
  }
  const invalid=await fetch(base+'/api/v1/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:'{'});
  assert.equal(invalid.status,422);await invalid.arrayBuffer();
  const large=await fetch(base+'/api/v1/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:'x'.repeat(5000)})});
  assert.equal(large.status,413);await large.arrayBuffer();
  const missing=await fetch(base+'/api/v1/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:'{}'});
  assert.equal(missing.status,422);await missing.arrayBuffer();
});
