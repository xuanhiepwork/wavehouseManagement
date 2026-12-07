import assert from 'node:assert/strict';
import test from 'node:test';
import { canSeeKitchen, validateKitchenDraft } from '../src/field/kitchen-model.ts';
import type { KitchenIngredient, ReceiptDraft, BatchDraft } from '../src/field/kitchen-model.ts';
import type { MobileUser } from '../src/auth/session.ts';
const user=(role:MobileUser['role'],workKind:MobileUser['workKind'],areaId:string|null=null,branchId:string|null=null):MobileUser=>({id:'fixture',email:'qa@example.invalid',displayName:'QA',role,workKind,areaId,branchId});
const refs:KitchenIngredient[]=[{id:'a',code:'A',name:'A',unit:'g'},{id:'b',code:'B',name:'B',unit:'piece'}];
const receipt:ReceiptDraft={code:'NK-01',note:'',supplierName:'',items:[{ingredientId:'a',quantity:'0.123456',unitCost:'0'}]};
const batch:BatchDraft={code:'ME-01',note:'',inputs:[{ingredientId:'a',quantity:'1'}],outputs:[{ingredientId:'b',quantity:'2'}]};
test('central kitchen entry is visible only for operations staff, valid GM and admin',()=>{
 assert.equal(canSeeKitchen(user('ADMIN','SALES')),true);assert.equal(canSeeKitchen(user('BRANCH_MANAGER','GENERAL_MANAGER')),true);assert.equal(canSeeKitchen(user('STAFF','KITCHEN_DELIVERY')),true);
 assert.equal(canSeeKitchen(user('BRANCH_MANAGER','GENERAL_MANAGER','area')),false);assert.equal(canSeeKitchen(user('BRANCH_MANAGER','SALES','area')),false);assert.equal(canSeeKitchen(user('STAFF','STORE',null,'branch')),false);assert.equal(canSeeKitchen(user('STAFF','SALES','area')),false);
});
test('receipt draft validates decimal strings, active references and unique items',()=>{
 assert.equal(validateKitchenDraft('receipt',receipt,refs),null);
 for(const quantity of ['0','-1','1e2','1.0000001',''])assert.notEqual(validateKitchenDraft('receipt',{...receipt,items:[{...receipt.items[0]!,quantity}]},refs),null);
 assert.notEqual(validateKitchenDraft('receipt',{...receipt,items:[...receipt.items,...receipt.items]},refs),null);
 assert.notEqual(validateKitchenDraft('receipt',{...receipt,items:[{ingredientId:'missing',quantity:'1',unitCost:'0'}]},refs),null);
 assert.notEqual(validateKitchenDraft('receipt',{...receipt,items:[{ingredientId:'b',quantity:'1.5',unitCost:'0'}]},refs),null);
 assert.notEqual(validateKitchenDraft('receipt',{...receipt,items:[{ingredientId:'a',quantity:'1',unitCost:'-1'}]},refs),null);
});
test('production batch requires separate nonempty input and output SKU groups',()=>{
 assert.equal(validateKitchenDraft('batch',batch,refs),null);
 assert.notEqual(validateKitchenDraft('batch',{...batch,outputs:[]},refs),null);
 assert.notEqual(validateKitchenDraft('batch',{...batch,outputs:[{ingredientId:'a',quantity:'1'}]},refs),null);
});
