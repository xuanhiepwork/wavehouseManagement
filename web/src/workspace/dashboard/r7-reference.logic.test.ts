import { describe,it,expect } from 'vitest';
import { mergeReferencePrices } from '../ai4/reference-prices';
const rows=[{ingredientId:'a',unit:'g'},{ingredientId:'b',unit:'ml'},{ingredientId:'c',unit:'piece'},{ingredientId:'d',unit:'g'}];
describe('R7 price import',()=>{
 it('fills only blank exact-unit references and preserves manual values',()=>{
  expect(mergeReferencePrices(rows,{a:'12',b:''},[{id:'a',unit:'g',cost:'9'},{id:'b',unit:'ml',cost:'2.500000'},{id:'c',unit:'g',cost:'9'},{id:'d',unit:'g',cost:null}])).toEqual({a:'12',b:'2.500000'});
 });
 it('does not use zero, negative or overprecision prices',()=>{
  expect(mergeReferencePrices(rows,{},[{id:'a',unit:'g',cost:'0.000000'},{id:'b',unit:'ml',cost:'-2'},{id:'c',unit:'piece',cost:'1.0000001'}])).toEqual({});
 });
 it('rejects duplicate and malformed references',()=>{
  expect(()=>mergeReferencePrices(rows,{},[{id:'a',unit:'g',cost:'1'},{id:'a',unit:'g',cost:'2'}])).toThrow();
  expect(()=>mergeReferencePrices(rows,{},null)).toThrow();
 });
});
