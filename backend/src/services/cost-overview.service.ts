import type { PrismaClient } from '../generated/prisma/client';
import type { DashboardQuery } from './dashboard.service';

// One snapshot, exact PostgreSQL numeric arithmetic. No stock valuation ledger is mutated.
// Direct purchase receipts + separately valued single-output batches. Transfers never count as purchases.
export async function readCostOverview(db: PrismaClient, q: DashboardQuery) {
    const from = q.from.toISOString().slice(0,10), to = q.to.toISOString().slice(0,10);
    const branch = q.branchId ?? null;
    const rows = await db.$queryRaw<{ data: unknown }[]>`
WITH scope AS (
  SELECT id, code, name FROM public.branches WHERE (${branch}::uuid IS NULL OR id = ${branch}::uuid)
), purchases AS (
  SELECT i.ingredient_id, i.quantity, i.unit_cost FROM public.goods_receipt_items i
    JOIN public.goods_receipts r ON r.id=i.receipt_id WHERE r.status='POSTED' AND r.posted_at <= CURRENT_TIMESTAMP
  UNION ALL
  SELECT i.ingredient_id, i.quantity, i.unit_cost FROM public.warehouse_receipt_items i
    JOIN public.warehouse_receipts r ON r.id=i.receipt_id WHERE r.status='POSTED' AND r.posted_at <= CURRENT_TIMESTAMP
), produced AS (
  SELECT DISTINCT o.ingredient_id FROM public.production_batch_outputs o JOIN public.production_batches b ON b.id=o.batch_id
  WHERE b.status='POSTED' AND b.posted_at <= CURRENT_TIMESTAMP
), direct_prices AS (
  SELECT ingredient_id, CASE WHEN bool_and(quantity > 0 AND unit_cost > 0)
    THEN sum(quantity*unit_cost)/nullif(sum(quantity),0) END AS cost
  FROM purchases WHERE ingredient_id NOT IN (SELECT ingredient_id FROM produced) GROUP BY ingredient_id
), input_costs AS (
  SELECT b.id, CASE WHEN count(i.id)>0 AND bool_and(p.cost IS NOT NULL AND i.quantity>0) THEN sum(i.quantity*p.cost) END AS cost
  FROM public.production_batches b LEFT JOIN public.production_batch_inputs i ON i.batch_id=b.id
    LEFT JOIN direct_prices p ON p.ingredient_id=i.ingredient_id
  WHERE b.status='POSTED' AND b.posted_at<=CURRENT_TIMESTAMP GROUP BY b.id
), output_counts AS (
  SELECT o.batch_id,count(*) AS n FROM public.production_batch_outputs o JOIN input_costs b ON b.id=o.batch_id GROUP BY o.batch_id
), supply AS (
  SELECT ingredient_id,quantity,unit_cost AS cost FROM purchases
  UNION ALL
  SELECT o.ingredient_id,o.quantity,CASE WHEN n.n=1 AND o.quantity>0 THEN b.cost/o.quantity END
  FROM public.production_batch_outputs o JOIN input_costs b ON b.id=o.batch_id JOIN output_counts n ON n.batch_id=b.id
), prices AS (
  SELECT ingredient_id,CASE WHEN bool_and(quantity>0 AND cost IS NOT NULL AND cost>0)
    THEN sum(quantity*cost)/nullif(sum(quantity),0) END AS cost FROM supply GROUP BY ingredient_id
), recipe_costs AS (
  SELECT v.id, v.product_id, v.size::text AS size, v.price, p.name, p.code,
    CASE WHEN count(ri.id)>0 AND bool_and(pr.cost IS NOT NULL AND ri.quantity>0)
      THEN sum(ri.quantity*pr.cost) END AS cost
  FROM public.product_variants v JOIN public.products p ON p.id=v.product_id
  LEFT JOIN public.recipe_ingredients ri ON ri.recipe_id=v.active_recipe_id
  LEFT JOIN prices pr ON pr.ingredient_id=ri.ingredient_id
  GROUP BY v.id,v.product_id,v.size,v.price,p.name,p.code
), approved AS (
  SELECT r.id,r.branch_id, rev.id AS revision_id, rev.net_expected
  FROM public.sales_reports r JOIN scope s ON s.id=r.branch_id
  LEFT JOIN public.sales_report_revisions rev ON rev.report_id=r.id AND rev.number=r.approved_revision_number
    AND r.approved_revision_number=r.current_revision_number AND r.approved_revision_number=r.submitted_revision_number
    AND r.approved_at IS NOT NULL
  WHERE r.status='APPROVED' AND r.business_date BETWEEN ${from}::date AND ${to}::date
), per_report AS (
  SELECT a.id,a.branch_id,a.net_expected,
    count(l.id) AS lines, count(l.id) FILTER(WHERE (l.quantity>0 AND c.cost IS NULL) OR l.quantity<0) AS missing,
    CASE WHEN count(l.id)>0 AND bool_and(l.quantity=0 OR (c.cost IS NOT NULL AND l.quantity>0)) THEN sum(CASE WHEN l.quantity=0 THEN 0 ELSE l.quantity*c.cost END) END AS cost
  FROM approved a LEFT JOIN public.sales_report_lines l ON l.revision_id=a.revision_id
  LEFT JOIN recipe_costs c ON c.product_id=l.product_id AND c.size=l.size
  GROUP BY a.id,a.branch_id,a.net_expected
), branch_totals AS (
  SELECT s.id,s.code,s.name,count(r.id)::int AS reports,coalesce(sum(r.lines),0)::int AS lines,
    coalesce(sum(r.missing),0)::int AS missing, count(r.id) FILTER(WHERE r.cost IS NULL)::int AS unpriced_reports,
    CASE WHEN count(r.id)>0 AND count(r.net_expected)=count(r.id) THEN sum(r.net_expected) END AS revenue,
    CASE WHEN count(r.id)>0 AND count(r.cost)=count(r.id) AND count(r.net_expected)=count(r.id) THEN sum(r.cost) END AS cost
  FROM scope s LEFT JOIN per_report r ON r.branch_id=s.id GROUP BY s.id,s.code,s.name
), total AS (
  SELECT coalesce(sum(reports),0)::int AS reports, coalesce(sum(lines),0)::int AS lines,coalesce(sum(missing),0)::int AS missing,coalesce(sum(unpriced_reports),0)::int AS unpriced_reports,
    CASE WHEN sum(reports)>0 AND bool_and(reports=0 OR revenue IS NOT NULL) THEN sum(revenue) END AS revenue,
    CASE WHEN sum(reports)>0 AND bool_and(reports=0 OR cost IS NOT NULL) THEN sum(cost) END AS cost FROM branch_totals
), stock AS (
  SELECT 'BRANCH'::text AS kind, i.quantity, p.cost FROM public.inventory_balances i JOIN scope s ON s.id=i.branch_id
    LEFT JOIN prices p ON p.ingredient_id=i.ingredient_id
  UNION ALL
  SELECT 'WAREHOUSE',i.quantity,p.cost FROM public.warehouse_inventory_balances i LEFT JOIN prices p ON p.ingredient_id=i.ingredient_id
    WHERE ${branch}::uuid IS NULL
), stock_totals AS (
  SELECT kind,count(*)::int AS rows,count(*) FILTER(WHERE quantity<0 OR (quantity<>0 AND cost IS NULL))::int AS missing,
    CASE WHEN bool_and(quantity>=0 AND (quantity=0 OR cost IS NOT NULL)) THEN sum(CASE WHEN quantity=0 THEN 0 ELSE quantity*cost END) END AS value
  FROM stock GROUP BY kind
), batches AS (
  SELECT b.id,b.code,w.code AS warehouse,b.posted_at,c.cost
  FROM public.production_batches b JOIN public.warehouses w ON w.id=b.warehouse_id
    JOIN input_costs c ON c.id=b.id
  WHERE ${branch}::uuid IS NULL
    AND (b.posted_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN ${from}::date AND ${to}::date
), output_summary AS (
  SELECT o.batch_id,count(*) AS n,min(o.ingredient_id::text) AS ingredient_id,sum(o.quantity) AS quantity
  FROM public.production_batch_outputs o JOIN batches b ON b.id=o.batch_id GROUP BY o.batch_id
)
SELECT jsonb_build_object('version','R7_REFERENCE_V1','from',${from}::text,'to',${to}::text,'branchId',${branch}::text,
  'asOf',CURRENT_TIMESTAMP,'branchCount',(SELECT count(*)::int FROM scope),
  'totals',(SELECT jsonb_build_object('reports',reports,'lines',lines,'missing',missing,'unpricedReports',unpriced_reports,'revenue',round(revenue,0)::text,
    'cost',round(cost,0)::text,'profit',round(revenue-round(cost,0),0)::text,'margin',CASE WHEN revenue>0 THEN round(100*(revenue-round(cost,0))/revenue,2)::text END) FROM total),
  'branches',coalesce((SELECT jsonb_agg(jsonb_build_object('id',id,'code',code,'name',name,'reports',reports,'lines',lines,'missing',missing,'unpricedReports',unpriced_reports,
    'revenue',round(revenue,0)::text,'cost',round(cost,0)::text,'profit',round(revenue-round(cost,0),0)::text) ORDER BY code) FROM branch_totals),'[]'::jsonb),
  'ingredients',coalesce((SELECT jsonb_agg(jsonb_build_object('id',i.id,'code',i.code,'name',i.name,'unit',i.unit,'cost',round(p.cost,6)::text,
    'reason',CASE WHEN d.ingredient_id IS NOT NULL AND p.cost IS NULL THEN 'PRODUCTION_UNRESOLVED' WHEN d.ingredient_id IS NOT NULL THEN 'PRODUCTION_OR_PURCHASE' WHEN p.cost IS NULL THEN 'NO_VALID_RECEIPTS' ELSE 'DIRECT_PURCHASE' END) ORDER BY i.code)
    FROM public.ingredients i LEFT JOIN prices p ON p.ingredient_id=i.id LEFT JOIN produced d ON d.ingredient_id=i.id WHERE i.is_active),'[]'::jsonb),
  'products',coalesce((SELECT jsonb_agg(jsonb_build_object('id',id,'code',code,'name',name,'size',size,'price',price::text,
    'cost',round(cost,4)::text,'profit',round(price-round(cost,4),4)::text) ORDER BY code,size) FROM recipe_costs),'[]'::jsonb),
  'components',coalesce((SELECT jsonb_agg(jsonb_build_object('id',ri.id,'name',c.name,'size',c.size,'ingredient',i.name,'unit',i.unit,
    'quantity',ri.quantity::text,'unitCost',round(p.cost,6)::text,'cost',round(ri.quantity*p.cost,4)::text) ORDER BY c.code,c.size,i.code)
    FROM recipe_costs c JOIN public.product_variants v ON v.id=c.id JOIN public.recipe_ingredients ri ON ri.recipe_id=v.active_recipe_id
    JOIN public.ingredients i ON i.id=ri.ingredient_id LEFT JOIN prices p ON p.ingredient_id=i.id),'[]'::jsonb),
  'stock',coalesce((SELECT jsonb_agg(jsonb_build_object('kind',kind,'rows',rows,'missing',missing,'value',round(value,0)::text) ORDER BY kind) FROM stock_totals),'[]'::jsonb),
  'batches',coalesce((SELECT jsonb_agg(jsonb_build_object('id',b.id,'code',b.code,'warehouse',b.warehouse,'cost',round(b.cost,0)::text,
    'output',CASE WHEN o.n=1 THEN i.name END,'outputUnit',CASE WHEN o.n=1 THEN i.unit END,
    'unitCost',CASE WHEN o.n=1 AND o.quantity>0 THEN round(b.cost/o.quantity,6)::text END) ORDER BY b.posted_at,b.id)
    FROM batches b LEFT JOIN output_summary o ON o.batch_id=b.id LEFT JOIN public.ingredients i ON i.id::text=o.ingredient_id),'[]'::jsonb)
) AS data`;
    if (rows.length !== 1) throw new Error('Cost overview unavailable');
    return rows[0]!.data;
}
