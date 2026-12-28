const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readCostOverview } = require('../dist/services/cost-overview.service');
const q = {from:new Date('2026-11-10Z'),to:new Date('2026-12-09Z'),branchId:'11111111-1111-4111-8111-111111111111'};
test('R7 executes a single parameterized read, with exact approved revision and explicit unknown costs', async()=>{
 let calls=0;
 const data={version:'R7_REFERENCE_V1'};
 const db={$queryRaw:async(strings,...values)=>{calls++;const sql=strings.join('?');
 assert.match(sql,/WITH scope AS/);assert.match(sql,/r.status='APPROVED'/);assert.match(sql,/rev.number=r.approved_revision_number/);
 assert.match(sql,/r.status='POSTED'/);assert.match(sql,/count\(r.cost\)=count\(r.id\)/);
 assert.match(sql,/n.n=1/);assert.doesNotMatch(sql,/\b(INSERT|UPDATE|DELETE|TRUNCATE|DROP|ALTER)\b/i);
 assert.ok(values.includes(q.branchId));assert.ok(values.includes('2026-11-10'));assert.ok(values.includes('2026-12-09'));
 assert.ok(!sql.includes(q.branchId));return [{data}];}};
 assert.deepEqual(await readCostOverview(db,q),data);assert.equal(calls,1);
});
test('R7 rejects missing query result instead of fabricating zero',async()=>{
 await assert.rejects(()=>readCostOverview({$queryRaw:async()=>[]},q),/unavailable/);
});
test('R7 all-branch query binds null and propagates connection errors',async()=>{
 await assert.rejects(()=>readCostOverview({$queryRaw:async(_strings,...values)=>{assert.ok(values.includes(null));throw Error('connection');}},{from:q.from,to:q.to}),/connection/);
});
