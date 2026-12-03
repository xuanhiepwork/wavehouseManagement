// Actual route handlers with Prisma doubles; not a test of database transactions.
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {registerScheduleAmendments}=require(process.argv[2]||'../dist/routes/schedule-amendment.routes.js');
const area='11111111-1111-1111-1111-111111111111',branch='22222222-2222-2222-2222-222222222222',id='33333333-3333-3333-3333-333333333333',replacement='44444444-4444-4444-4444-444444444444';
const future=new Date(Date.now()+14*86400000);future.setUTCHours(0,0,0,0);
const reason='Thay ca theo yêu cầu nhân viên';
function response(){return {locals:{authUser:{id:'actor'}},code:200,value:null,status(c){this.code=c;return this;},json(v){this.value=v;return this;}};}
function fixture(options={}){
 const handlers={},calls=[];
 const actor={id:'actor',role:'BRANCH_MANAGER',workKind:'SALES',areaId:area,branchId:null,isActive:true,area:{isActive:true},...options.actor};
 const old={id,userId:'old',status:'SCHEDULED',version:2,businessDate:future,shift:'MORNING',branchId:branch,branch:{id:branch,areaId:area,siteKind:'COUNTER',isActive:true,area:{isActive:true}},...options.old};
 const staff={role:'STAFF',workKind:'SALES',areaId:area,branchId:null,isActive:true,...options.staff};
 const db={user:{findUnique:async q=>q.where.id==='actor'?actor:staff},shiftAssignment:{findUnique:async q=>q.where.id?old:options.existing??null,count:async()=>options.count??2,updateMany:async q=>{calls.push(['old',q]);return{count:1};},create:async q=>{calls.push(['new',q]);return{id:'new'};}},scheduleSlot:{findUnique:async()=>({status:options.plan??'PUBLISHED'})},staffAvailability:{findUnique:async()=>({available:options.available??true})},operationShift:{findUnique:async()=>options.operation??null},salesReport:{count:async()=>options.report??0},shiftStockCount:{count:async()=>options.stock??0},scheduleChangeLog:{createMany:async q=>{calls.push(['audit',q]);return{count:2};}}};
 db.$transaction=async(fn,opts)=>{assert.equal(opts.isolationLevel,'Serializable');return fn(db);};
 registerScheduleAmendments({post:(path,handler)=>{handlers[path]=handler;}},db);
 return {handlers,calls,db};
}
async function replace(options={},body={}){const {handlers,calls}=fixture(options);const res=response();await handlers['/assignments/:id/amend']({params:{id},body:{expectedVersion:2,replacementUserId:replacement,reason,...body}},res);return {res,calls};}
test('replacement keeps site and employee history, links both audit records',async()=>{const {res,calls}=await replace();assert.equal(res.code,200);assert.deepEqual(calls.map(c=>c[0]),['old','new','audit']);assert.equal(calls[0][1].data.status,'CANCELLED');assert.equal(calls[1][1].data.userId,replacement);assert.equal(calls[1][1].data.branchId,branch);assert.equal(calls[1][1].data.status,'SCHEDULED');assert.equal(calls[2][1].data[0].amendmentId,calls[2][1].data[1].amendmentId);assert.equal(calls[2][1].data[1].reason,reason);});
test('staff and out-of-area managers cannot amend',async()=>{for(const actor of [{role:'STAFF'},{areaId:'other'},{area:{isActive:false}}]){const {res,calls}=await replace({actor});assert.equal(res.code,403);assert.deepEqual(calls,[]);}});
test('invalid reason and stale version blocked',async()=>{for(const body of [{reason:'x'},{expectedVersion:1}]){const {res,calls}=await replace({},body);assert.ok([400,409].includes(res.code));assert.deepEqual(calls,[]);}});
test('published plans only; future date only',async()=>{for(const options of [{plan:'DRAFT'},{old:{status:'DRAFT'}},{old:{businessDate:new Date('2020-01-01')}}]){const {res,calls}=await replace(options);assert.equal(res.code,409);assert.deepEqual(calls,[]);}});
test('unavailable, wrong scope, other assignment or operations collision blocked',async()=>{for(const options of [{available:false},{staff:{areaId:'other'}},{staff:{workKind:'STORE'}},{existing:{status:'SCHEDULED'}},{operation:{status:'DRAFT'}}]){const {res,calls}=await replace(options);assert.equal(res.code,409);assert.deepEqual(calls,[]);}});
test('existing documents and invalid staffing blocked',async()=>{for(const options of [{count:4},{count:0},{report:1},{stock:1}]){const {res,calls}=await replace(options);assert.equal(res.code,409);assert.deepEqual(calls,[]);}});
