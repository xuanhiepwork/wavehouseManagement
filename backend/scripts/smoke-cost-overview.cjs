// Read-only Aiven smoke test using the existing strict-TLS production runtime.
const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');
const {createPrismaRuntime}=require('../dist/db/prisma');
const {readCostOverview}=require('../dist/services/cost-overview.service');
async function main(){
 const password=process.env.R7_DB_PASSWORD;if(!password)throw Error('missing password');
 const url=new URL('postgresql://wavehouse_app@do-an-he-thong-quan-ly-kho-do-an-2026.b.aivencloud.com:24631/wavehouse_dev?sslmode=require');url.password=password;
 const runtime=createPrismaRuntime({NODE_ENV:'production',DATABASE_URL:url.toString(),AIVEN_CA_PEM:fs.readFileSync(path.resolve(__dirname,'../../ca.pem'),'utf8'),POSTGRES_READ_ONLY:'true'});
 try{await runtime.connect();const db=runtime.client;
 const mode=await db.$queryRaw`SELECT current_setting('transaction_read_only') AS mode`;assert.equal(mode[0].mode,'on');
 const q={from:new Date('2026-11-10T00:00:00Z'),to:new Date('2026-12-09T00:00:00Z')};
 const data=await readCostOverview(db,q);assert.equal(data.version,'R7_REFERENCE_V1');
 const check=await db.$queryRaw`SELECT count(*)::int AS n, sum(v.net_expected)::text AS revenue FROM public.sales_reports r JOIN public.sales_report_revisions v ON v.report_id=r.id AND v.number=r.approved_revision_number WHERE r.status='APPROVED' AND r.business_date BETWEEN ${'2026-11-10'}::date AND ${'2026-12-09'}::date`;
 assert.equal(data.totals.reports,check[0].n);assert.equal(data.totals.revenue,check[0].revenue);
 const direct=await db.$queryRaw`SELECT i.id,round(sum(x.quantity*x.unit_cost)/nullif(sum(x.quantity),0),6)::text AS cost FROM public.ingredients i JOIN (
 SELECT l.ingredient_id,l.quantity,l.unit_cost FROM public.goods_receipt_items l JOIN public.goods_receipts r ON r.id=l.receipt_id WHERE r.status='POSTED' AND r.posted_at<=CURRENT_TIMESTAMP
 UNION ALL SELECT l.ingredient_id,l.quantity,l.unit_cost FROM public.warehouse_receipt_items l JOIN public.warehouse_receipts r ON r.id=l.receipt_id WHERE r.status='POSTED' AND r.posted_at<=CURRENT_TIMESTAMP
 ) x ON x.ingredient_id=i.id WHERE i.is_active AND NOT EXISTS(SELECT 1 FROM public.production_batch_outputs o JOIN public.production_batches b ON b.id=o.batch_id WHERE o.ingredient_id=i.id AND b.status='POSTED' AND b.posted_at<=CURRENT_TIMESTAMP) GROUP BY i.id HAVING bool_and(x.quantity>0 AND x.unit_cost>0)`;
 for(const expected of direct){assert.equal(data.ingredients.find(r=>r.id===expected.id)?.cost,expected.cost);}
 for(const t of [data.totals,...data.branches]){if(t.unpricedReports>0){assert.equal(t.cost,null);assert.equal(t.profit,null);}if(t.revenue!==null&&t.cost!==null)assert.equal(BigInt(t.revenue)-BigInt(t.cost),BigInt(t.profit));}
 const branches=data.branches;assert.equal(branches.length,data.branchCount);
 if(branches.length){const one=await readCostOverview(db,{...q,branchId:branches[0].id});assert.equal(one.branches.length,1);assert.equal(one.branches[0].id,branches[0].id);assert.equal(one.totals.revenue,branches[0].revenue);assert.ok(one.stock.every(r=>r.kind==='BRANCH'));assert.equal(one.batches.length,0);}
 console.log(JSON.stringify({totals:data.totals,branches:branches.map(r=>({code:r.code,reports:r.reports,revenue:r.revenue,cost:r.cost,missing:r.missing})),ingredientRows:data.ingredients.length,pricedIngredients:data.ingredients.filter(r=>r.cost!==null).length,productRows:data.products.length,pricedProducts:data.products.filter(r=>r.cost!==null).length,batches:data.batches.length,stock:data.stock},null,2));
 console.log('R7_AIVEN_READ_ONLY=PASS');
 }finally{await runtime.close();}
}
main().catch(e=>{console.error('R7_AIVEN_READ_ONLY=FAILED');console.error('ERROR_CODE='+(/^[A-Z0-9_]+$/.test(e.code||'')?e.code:'N/A'));process.exitCode=1;});
