const { test } = require('node:test');
const assert = require('node:assert/strict');
const { parseUpload } = require('../dist/services/evidence.service');
const { applyInventoryMovement } = require('../dist/services/inventory.service');
const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGM4IaIBAAKsAQUpYHVEAAAAAElFTkSuQmCC';
test('evidence accepts valid PNG IEND and rejects mismatched MIME and invalid GPS', () => {
    const body = { kind: 'inventory', mimeType: 'image/png', dataBase64: png };
    const parsed = parseUpload(body, 'count');
    assert.deepEqual(parsed.photoBytes, Buffer.from(png, 'base64'));
    assert.throws(() => parseUpload({...body, mimeType: 'image/jpeg'}, 'count'), {status: 415});
    const bad = Buffer.from(png, 'base64'); bad[bad.length - 8] = 0;
    assert.throws(() => parseUpload({...body, dataBase64: bad.toString('base64')}, 'count'), {status: 415});
    const nonzero = Buffer.from(png, 'base64'); nonzero[nonzero.length - 9] = 1;
    assert.throws(() => parseUpload({...body, dataBase64: nonzero.toString('base64')}, 'count'), {status: 415});
    const now = new Date().toISOString();
    assert.throws(() => parseUpload({...body,capture:{capturedAt:now,locationReadAt:now,latitude:91,longitude:0,accuracyMeters:10,address:null}}, 'count'), {status: 400});
});
const id = n => `00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const input = {branchId:id(1), ingredientId:id(2), actorId:id(3), sourceId:id(4), kind:'COUNT_ADJUSTMENT',delta:'5'};
const area = {isActive:true,role:'BRANCH_MANAGER',workKind:'SALES',areaId:id(5),branchId:null,area:{isActive:true}};
const gm = {...area,workKind:'GENERAL_MANAGER',areaId:null,area:null};
const count = {branchId:input.branchId,status:'APPROVED',approvedById:input.actorId,createdById:id(6)};
function fixture(actor,doc=count) {
    let writes=0;
    const tx={branch:{findUnique:async()=>({isActive:true,areaId:id(5)}),update:async()=>{writes++;}},ingredient:{findUnique:async()=>({id:input.ingredientId})},user:{findUnique:async()=>actor},shiftStockCount:{findUnique:async()=>doc},inventoryMovement:{findUnique:async()=>null,create:async({data})=>{writes++;return data;}},$executeRaw:async()=>{writes++;return 1;},$queryRaw:async()=>{writes++;return [{quantity:'5'}];}};
    return {tx,writes:()=>writes};
}
test('count adjustments permit same-area manager, valid GM and admin', async()=>{
    for(const actor of [area,gm,{...area,role:'ADMIN',areaId:null,area:null}]){
        const f=fixture(actor);const result=await applyInventoryMovement(f.tx,input);assert.equal(result.actorId,input.actorId);assert.equal(f.writes(),4);
    }
});
test('count adjustments deny foreign area even with legacy branch, inactive area/actor, staff and invalid GM', async()=>{
    for(const actor of [{...area,areaId:id(7),branchId:input.branchId},{...area,area:{isActive:false}},{...area,isActive:false},{...area,role:'STAFF',branchId:input.branchId},{...gm,branchId:input.branchId}]){
        const f=fixture(actor);await assert.rejects(applyInventoryMovement(f.tx,input),{status:403});assert.equal(f.writes(),0);
    }
});
test('count adjustments deny wrong document, actor, self approval or unapproved count',async()=>{
    for(const doc of [null,{...count,branchId:id(8)},{...count,approvedById:id(8)},{...count,createdById:input.actorId},{...count,status:'SUBMITTED'}]){
        const f=fixture(area,doc);await assert.rejects(applyInventoryMovement(f.tx,input),{status:403});assert.equal(f.writes(),0);
    }
});
test('other movement kinds keep existing branch-only permissions',async()=>{
    for(const actor of [area,gm]){const f=fixture(actor);await assert.rejects(applyInventoryMovement(f.tx,{...input,kind:'RECEIPT'}),{status:403});assert.equal(f.writes(),0);}
    const f=fixture({...area,branchId:input.branchId});await applyInventoryMovement(f.tx,{...input,kind:'RECEIPT'});assert.equal(f.writes(),4);
});
