// Exercise actual route handlers with in-memory Prisma/Router doubles, not PostgreSQL or HTTP.
const assert=require('node:assert/strict');
const {test}=require('node:test');
const Module=require('node:module');
const saved=Module._load;
const routerFactory=()=>{const handlers={};return {handlers,get:(p,h)=>{handlers[`GET ${p}`]=h;},post:(p,h)=>{handlers[`POST ${p}`]=h;},patch:(p,h)=>{handlers[`PATCH ${p}`]=h;}};};
let createSchedulingRouter;
try {Module._load=function(name,...args){if(name==='express')return {Router:routerFactory};return saved.call(this,name,...args);};({createSchedulingRouter}=require(process.argv[2]||'../dist/routes/scheduling.routes.js'));} finally {Module._load=saved;}
const area='11111111-1111-1111-1111-111111111111', other='22222222-2222-2222-2222-222222222222';
const branchId='33333333-3333-3333-3333-333333333333';
const staffId='44444444-4444-4444-4444-444444444444';
const monday=new Date(Date.now()+14*86400000);monday.setUTCHours(0,0,0,0);monday.setUTCDate(monday.getUTCDate()-((monday.getUTCDay()+6)%7));
const weekStart=monday.toISOString().slice(0,10);
function response(){return {locals:{authUser:{id:'actor'}},code:200,value:null,status(code){this.code=code;return this;},json(value){this.value=value;return this;}};}
function fixture({count=1,actorArea=area,operations=false,valid=true,kind='COUNTER',noPlan=false,wrongKind=false}={}) {
 const calls=[];
 const user={id:'actor',role:'BRANCH_MANAGER',workKind:'SALES',areaId:actorArea,branchId:null,isActive:true};
 const branch={id:branchId,name:'Quầy 1',areaId:area,siteKind:kind,isActive:true,area:{isActive:true}};
 const plan={id:'plan',branchId,businessDate:monday,shift:'MORNING',branch};
 const assignments=Array.from({length:count},(_,i)=>({id:`assignment-${i}`,userId:`staff-${i}`,branchId,businessDate:monday,shift:'MORNING',user:{role:'STAFF',workKind:wrongKind?'KITCHEN_DELIVERY':'SALES',areaId:area,branchId:null,isActive:true}}));
 const db={user:{findUnique:async()=>user},scheduleSlot:{findMany:async()=>noPlan?[]:[plan],updateMany:async x=>{calls.push(['plan',x]);return {count:1};}},shiftAssignment:{findMany:async()=>assignments,updateMany:async x=>{calls.push(['assign',x]);return {count};}},staffAvailability:{findMany:async()=>valid?assignments:[]},operationShift:{findMany:async()=>operations?assignments:[]},scheduleChangeLog:{createMany:async x=>{calls.push(['audit',x]);return {count};}}};
 db.$transaction=async(fn,opts)=>{assert.equal(opts.isolationLevel,'Serializable');return fn(db);};
 return {router:createSchedulingRouter(db),calls};
}
async function publish(options){const {router,calls}=fixture(options);const res=response();await router.handlers['POST /publish']({body:{areaId:area,weekStart}},res);return {res,calls};}
test('empty opening blocks publish before any write',async()=>{const {res,calls}=await publish({count:0});assert.equal(res.code,409);assert.deepEqual(calls,[]);});
test('four counter workers block publish',async()=>{const {res,calls}=await publish({count:4});assert.equal(res.code,409);assert.deepEqual(calls,[]);});
test('area manager cannot publish outside area',async()=>{const {res,calls}=await publish({actorArea:other});assert.equal(res.code,403);assert.deepEqual(calls,[]);});
test('publish rechecks availability, role and overlapping operations',async()=>{for(const options of [{valid:false},{wrongKind:true},{operations:true}]){const {res,calls}=await publish(options);assert.equal(res.code,409);assert.deepEqual(calls,[]);}});
test('valid three-person counter publishes all assignments, audit and opening',async()=>{const {res,calls}=await publish({count:3});assert.equal(res.code,200);assert.deepEqual(res.value,{data:{slots:1,assignments:3}});assert.deepEqual(calls.map(c=>c[0]),['assign','audit','plan']);assert.equal(calls[0][1].data.status,'SCHEDULED');assert.equal(calls[1][1].data.length,3);assert.equal(calls[2][1].data.status,'PUBLISHED');});
test('no plan means no write',async()=>{const {res,calls}=await publish({noPlan:true});assert.equal(res.code,409);assert.deepEqual(calls,[]);});
test('operations staff cannot access manager roster',async()=>{const db={user:{findUnique:async()=>({id:staffId,role:'STAFF',workKind:'KITCHEN_DELIVERY',isActive:true})}};const res=response();await createSchedulingRouter(db).handlers['GET /operations/roster']({query:{weekStart}},res);assert.equal(res.code,403);});
test('operations staff query their own published assignments only',async()=>{let where;const db={user:{findUnique:async()=>({id:staffId,role:'STAFF',workKind:'KITCHEN_DELIVERY',isActive:true})},operationShift:{findMany:async q=>{where=q.where;return [];}}};const res=response();await createSchedulingRouter(db).handlers['GET /operations/assignments']({query:{from:weekStart,to:weekStart,userId:'not-allowed'}},res);assert.equal(res.code,200);assert.equal(where.userId,staffId);assert.equal(where.status,'SCHEDULED');});
function assignmentFixture({occupied=0,planStatus='DRAFT',hasOperations=false,workKind='SALES',siteKind='COUNTER'}={}) {
 const calls=[];
 const db={user:{findUnique:async({where})=>where.id==='actor'?{id:'actor',role:'BRANCH_MANAGER',workKind:'SALES',areaId:area,isActive:true}:{id:staffId,role:'STAFF',workKind,areaId:area,branchId:null,isActive:true}},branch:{findUnique:async()=>({id:branchId,areaId:area,isActive:true,siteKind,area:{isActive:true}})},staffAvailability:{findUnique:async()=>({available:true})},shiftAssignment:{findUnique:async()=>null,count:async()=>occupied,create:async({data})=>{calls.push(data);return{id:'assignment',...data};}},scheduleSlot:{findUnique:async()=>({status:planStatus})},operationShift:{findUnique:async()=>hasOperations?{status:'DRAFT'}:null},scheduleChangeLog:{create:async({data})=>{calls.push(data);}}};
 db.$transaction=async(fn,opts)=>{assert.equal(opts.isolationLevel,'Serializable');return fn(db);};return {router:createSchedulingRouter(db),calls};
}
async function assign(options){const {router,calls}=assignmentFixture(options);const res=response();await router.handlers['POST /assignments']({body:{userId:staffId,branchId,businessDate:weekStart,shift:'MORNING'}},res);return {res,calls};}
test('assignment saves DRAFT and logs rather than granting official status',async()=>{const {res,calls}=await assign({occupied:2});assert.equal(res.code,201);assert.equal(calls[0].status,'DRAFT');assert.equal(calls[1].action,'CREATED');});
test('fourth person, closed slot, operations collision or incompatible worker rejected',async()=>{for(const options of [{occupied:3},{planStatus:'PUBLISHED'},{hasOperations:true},{workKind:'KITCHEN_DELIVERY'},{siteKind:'STORE'}]){const {res,calls}=await assign(options);assert.equal(res.code,409);assert.deepEqual(calls,[]);}});
test('operations planning rejects area manager',async()=>{const db={user:{findUnique:async()=>({id:'actor',role:'BRANCH_MANAGER',workKind:'SALES',areaId:area,isActive:true})}};db.$transaction=async fn=>fn(db);const res=response();await createSchedulingRouter(db).handlers['POST /operations/assignments']({body:{userId:staffId,businessDate:weekStart,shift:'MORNING',tasks:['WAREHOUSE']}},res);assert.equal(res.code,403);});
test('central operations planner saves multi-task draft',async()=>{const calls=[];const db={user:{findUnique:async({where})=>where.id==='actor'?{id:'actor',role:'BRANCH_MANAGER',workKind:'GENERAL_MANAGER',areaId:null,branchId:null,isActive:true}:{role:'STAFF',workKind:'KITCHEN_DELIVERY',isActive:true}},staffAvailability:{findUnique:async()=>({available:true})},shiftAssignment:{findUnique:async()=>null},operationShift:{findUnique:async()=>null,create:async({data})=>{calls.push(data);return{id:'operation',status:'DRAFT',...data};}},operationShiftChange:{create:async({data})=>{calls.push(data);}}};db.$transaction=async(fn,opts)=>{assert.equal(opts.isolationLevel,'Serializable');return fn(db);};const res=response();await createSchedulingRouter(db).handlers['POST /operations/assignments']({body:{userId:staffId,businessDate:weekStart,shift:'MORNING',tasks:['DELIVERY','WAREHOUSE','KITCHEN']}},res);assert.equal(res.code,201);assert.deepEqual(calls[0].tasks,['KITCHEN','WAREHOUSE','DELIVERY']);assert.equal(calls[1].action,'CREATED');});
