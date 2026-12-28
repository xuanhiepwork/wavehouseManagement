const {test}=require('node:test');
const assert=require('node:assert/strict');
const express=require('express');
const {createDashboardRouter}=require('../dist/routes/dashboard.routes');
test('R7 GET requires ADMIN, validates dates, and sanitizes failures',async()=>{
 let calls=0,fail=false,actor;
 const db={$queryRaw:async()=>{calls++;if(fail)throw Error('secret internal detail');return [{data:{version:'R7_REFERENCE_V1'}}];}};
 const app=express();app.use((_req,res,next)=>{res.locals.authUser=actor;next();});app.use('/dashboard',createDashboardRouter(db));
 const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
 const url=`http://127.0.0.1:${server.address().port}/dashboard/cost-overview?from=2026-11-10&to=2026-12-09`;
 try{
  assert.equal((await fetch(url)).status,401);
  for(const role of ['STAFF','BRANCH_MANAGER']){actor={role};assert.equal((await fetch(url)).status,403);}
  assert.equal(calls,0);actor={role:'ADMIN'};
  assert.equal((await fetch(url+'&extra=1')).status,400);assert.equal(calls,0);
  assert.equal((await fetch(url,{method:'POST'})).status,404);assert.equal(calls,0);
  const ok=await fetch(url);assert.equal(ok.status,200);assert.equal(ok.headers.get('cache-control'),'private, no-store');assert.equal((await ok.json()).data.version,'R7_REFERENCE_V1');assert.equal(calls,1);
  fail=true;const bad=await fetch(url);assert.equal(bad.status,503);assert.doesNotMatch(await bad.text(),/secret internal detail/);
 }finally{await new Promise(resolve=>server.close(resolve));}
});
