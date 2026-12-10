import assert from 'node:assert/strict';
import test from 'node:test';
import type { MobileUser } from '../src/auth/session.ts';
import { canReviewStock, canSeeReconciliation, canSeeWriteOffs, validBusinessDay, validExplanation } from '../src/field/approval-model.ts';
import { normalizeCatalogBaseUrl } from '../src/config/catalog.ts';
import { workItemsFor } from '../src/navigation/work-items.ts';
const user=(role:MobileUser['role'],workKind:MobileUser['workKind'],areaId:string|null=null):MobileUser=>({id:'reviewer',email:'qa@example.invalid',displayName:'QA',role,workKind,areaId,branchId:null});
const record={status:'SUBMITTED',createdById:'creator'};
test('only valid chain manager or admin may review stock; creator and receiver cannot approve',()=>{
  const gm=user('BRANCH_MANAGER','GENERAL_MANAGER');const admin=user('ADMIN','SALES');
  assert.equal(canReviewStock(gm,record),true);assert.equal(canReviewStock(admin,record),true);
  assert.equal(canReviewStock(user('BRANCH_MANAGER','SALES','area'),record),false);
  assert.equal(canReviewStock(user('BRANCH_MANAGER','GENERAL_MANAGER','area'),record),false);
  assert.equal(canReviewStock(gm,{...record,createdById:gm.id}),false);
  assert.equal(canReviewStock(admin,record,admin.id),false);
  assert.equal(canReviewStock(gm,{...record,status:'POSTED'}),false);
});
test('G6/G7 and G8 navigation is scoped',()=>{
  const staff=user('STAFF','SALES','area');const ops=user('STAFF','KITCHEN_DELIVERY');const manager=user('BRANCH_MANAGER','SALES','area');
  assert.equal(canSeeReconciliation(staff),false);assert.equal(canSeeWriteOffs(staff),false);
  assert.equal(canSeeReconciliation(ops),false);assert.equal(canSeeWriteOffs(ops),true);
  assert.equal(canSeeReconciliation(manager),true);assert.equal(workItemsFor(manager).some(x=>x.href==='/field/reconciliation'),true);
  assert.equal(workItemsFor(staff).some(x=>x.href==='/field/writeoffs'),false);
});
test('date and explanation validation rejects impossible days and short or oversized notes',()=>{
  assert.equal(validBusinessDay('2026-02-29'),false);assert.equal(validBusinessDay('2028-02-29'),true);
  assert.equal(validExplanation(' short '),false);assert.equal(validExplanation('1234567890'),true);assert.equal(validExplanation('x'.repeat(501)),false);
});

test('release URL policy rejects even local cleartext while allowing HTTPS',()=>{
  assert.throws(()=>normalizeCatalogBaseUrl('http://127.0.0.1:5000/api',false),{code:'CONFIGURATION'});
  assert.equal(normalizeCatalogBaseUrl('https://production.example/api/',false),'https://production.example/api');
});
