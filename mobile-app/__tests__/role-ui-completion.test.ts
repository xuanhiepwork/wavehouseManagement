import assert from 'node:assert/strict';
import test from 'node:test';
import type { MobileUser } from '../src/auth/session.ts';
import { canOpenRoute, evidenceKindsFor, positionOf, isSalesPosition } from '../src/navigation/role-policy.ts';
import { historyItemsFor, workGroupsFor, workItemsFor } from '../src/navigation/work-items.ts';
import { liveHomeFor } from '../src/field/home-model.ts';
import { canReviewStock } from '../src/field/approval-model.ts';
const make=(role:MobileUser['role'],workKind:MobileUser['workKind'],areaId:string|null=null,branchId:string|null=null):MobileUser=>({id:'u',email:'qa@example.invalid',displayName:'QA',role,workKind,areaId,branchId});
const users=[make('STAFF','SALES','a'),make('STAFF','STORE',null,'b'),make('STAFF','KITCHEN_DELIVERY'),make('BRANCH_MANAGER','SALES','a'),make('BRANCH_MANAGER','GENERAL_MANAGER'),make('ADMIN','SALES')];
const expected=['COUNTER_STAFF','STORE_STAFF','OPERATIONS_STAFF','AREA_MANAGER','GENERAL_MANAGER','ADMIN'];
const routeSets=[['sales','receiving','inventory','schedule'],['inventory','receiving','sales','schedule'],['kitchen','writeoffs','deliveries','schedule'],['manager','sales','inventory','receiving','reconciliation','writeoffs','roster','schedule'],['manager','sales','inventory','kitchen','deliveries','reconciliation','writeoffs','roster','schedule'],['manager','sales','inventory','kitchen','deliveries','receiving','reconciliation','writeoffs','roster','schedule']];
for (const [i,user] of users.entries()) {
  test(expected[i]+' exact menus and permitted routes',()=>{
    assert.equal(positionOf(user),expected[i]);
    const items=workItemsFor(user);assert.deepEqual(items.map(x=>x.href),routeSets[i].map(x=>'/field/'+x));
    assert.equal(new Set(items.map(x=>x.href)).size,items.length);
    for(const x of [...items,...historyItemsFor(user)])assert.ok(canOpenRoute(user,x.href),x.href);
    assert.equal(workGroupsFor(user).flatMap(g=>g.items).length,items.length);
    for(const p of ['/ingredients','/products','/recipes','/account','/work','/history','/camera'])assert.ok(canOpenRoute(user,p));
    assert.equal(canOpenRoute(user,'/field/sales-edit'),i<2);assert.equal(canOpenRoute(user,'/field/count-new'),i<2);
    assert.equal(canOpenRoute(user,'/field/sales/abc'),i!==2);
    assert.equal(canOpenRoute(user,'/field/trip/abc'),[2,4,5].includes(i));
    assert.equal(canOpenRoute(user,'/field/unknown'),false);
    assert.equal(canReviewStock(user,{status:'SUBMITTED',createdById:'other'}),i>=4);
    assert.equal(canReviewStock(user,{status:'SUBMITTED',createdById:'u'}),false);
  });
}
test('six distinct home titles and work section titles',()=>{const models=users.map(liveHomeFor);for(const key of ['heroTitle','todayTitle','workTitle'] as const)assert.equal(new Set(models.map(m=>m[key])).size,6);});
test('counter and store share allowed workflows but not scope or labels',()=>{assert.notEqual(liveHomeFor(users[0]).scopeLabel,liveHomeFor(users[1]).scopeLabel);assert.notDeepEqual(workItemsFor(users[0]),workItemsFor(users[1]));});
test('invalid V2 profiles have no operational routes',()=>{for(const user of [make('STAFF','SALES',null,'old'),make('STAFF','STORE','a','b'),make('BRANCH_MANAGER','GENERAL_MANAGER','a'),make('BRANCH_MANAGER',null)]){assert.equal(positionOf(user),null);assert.deepEqual(workItemsFor(user),[]);assert.equal(canOpenRoute(user,'/field/manager'),false);assert.equal(isSalesPosition(user),false);}});
test('camera contextual categories do not imply record permission',()=>{assert.deepEqual(evidenceKindsFor(users[2],'general'),['delivery','damage']);assert.deepEqual(evidenceKindsFor(users[2],'count'),[]);assert.deepEqual(evidenceKindsFor(users[0],'trip'),[]);assert.deepEqual(evidenceKindsFor(users[4],'count'),[]);assert.deepEqual(evidenceKindsFor(users[5],'trip'),['delivery']);assert.deepEqual(evidenceKindsFor(null,'general'),[]);});
