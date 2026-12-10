const { test } = require('node:test');
const assert = require('node:assert/strict');
const { registerScheduleAudit } = require('../dist/routes/schedule-audit.routes');
const id = '11111111-1111-1111-1111-111111111111';
const manager = {role:'BRANCH_MANAGER',workKind:'SALES',areaId:'area-a',branchId:null,isActive:true,area:{isActive:true}};
function fixture(actor, row) {
    const handlers = {}, queries=[];
    const db={user:{findUnique:async()=>actor},shiftAssignment:{findFirst:async q=>{queries.push(q);return row;}},operationShift:{findFirst:async q=>{queries.push(q);return row;}}};
    registerScheduleAudit({get:(path,fn)=>{handlers[path]=fn;}},db);
    return {queries,async call(operations=false,requested=id){const res={locals:{authUser:{id:'actor'}},code:200,body:null,status(n){this.code=n;return this;},json(body){this.body=body;return this;}};await handlers[operations?'/operations/assignments/:id/history':'/assignments/:id/history']({params:{id:requested}},res);return res;}};
}
test('sales audit scope is enforced in Prisma query; bounded history',async()=>{const f=fixture(manager,{changes:Array.from({length:101},(_,i)=>({id:String(i)}))});const r=await f.call();assert.equal(r.code,200);assert.equal(r.body.items.length,100);assert.equal(r.body.truncated,true);assert.deepEqual(f.queries[0].where,{id,branch:{areaId:'area-a'}});assert.equal(f.queries[0].select.changes.take,101);});
test('no access outside current scope or for staff / inactive users',async()=>{const f=fixture(manager,null);assert.equal((await f.call()).code,404);for(const actor of [{...manager,role:'STAFF'},{...manager,isActive:false},{...manager,area:{isActive:false}},null]){const g=fixture(actor,null);assert.equal((await g.call()).code,403);assert.equal(g.queries.length,0);}assert.equal((await f.call(true)).code,403);});
test('valid chain manager can read operations audit, invalid id rejected',async()=>{const f=fixture({...manager,workKind:'GENERAL_MANAGER',areaId:null},{changes:[]});assert.equal((await f.call(true)).code,200);assert.deepEqual(f.queries[0].where,{id});assert.equal((await f.call(true,'invalid')).code,400);});
