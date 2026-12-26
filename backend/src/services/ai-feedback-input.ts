// R5.3: client-submitted advisory snapshots and manually reported outcomes.
// Neither is verified historical training data. Never infer actual consumption from delivery.
export class FeedbackInputError extends Error {}
const fail = (): never => { throw new FeedbackInputError('INVALID_FEEDBACK_INPUT'); };
function object(v: unknown, keys: string[]): Record<string, unknown> {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return fail();
    const r = v as Record<string, unknown>;
    if (Object.keys(r).length !== keys.length || keys.some(k => !Object.prototype.hasOwnProperty.call(r,k))) return fail();
    return r;
}
export function feedbackUuid(v: unknown): string {
    if (typeof v !== 'string' || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(v)) return fail();
    return v.toLowerCase();
}
export function feedbackDate(v: unknown): Date {
    if (typeof v !== 'string' || !/^20\d{2}-\d{2}-\d{2}$/.test(v)) return fail();
    const d = new Date(v+'T00:00:00.000Z');
    if (!Number.isFinite(d.getTime()) || d.toISOString().slice(0,10)!==v) return fail();
    return d;
}
function qty(v: unknown): string {
    if (typeof v !== 'string' || !/^(0|[1-9]\d{0,17})(\.\d{1,6})?$/.test(v)) return fail();
    return v;
}
function money(v:unknown): string | null {
    if (v===null) return null;
    if (typeof v!=='string' || !/^(0|[1-9]\d{0,35})$/.test(v)) return fail();
    return v;
}
function note(v:unknown): string {
    if (typeof v!=='string' || !v.trim() || v.trim().length>500) return fail();
    return v.trim();
}
function oneOf<T extends string>(v:unknown, options: readonly T[]): T {
    if (typeof v!=='string' || !options.includes(v as T)) return fail();
    return v as T;
}
export function fixedFeedback(v:string): bigint {
    const [a='0',b='']=qty(v).split('.'); return BigInt(a)*1000000n+BigInt(b.padEnd(6,'0'));
}
export function formatSignedFeedback(v:bigint): string {
    const sign=v<0n?'-':''; const n=v<0n?-v:v;
    return sign+`${n/1000000n}.${(n%1000000n).toString().padStart(6,'0')}`.replace(/\.?0+$/, '');
}
function rowsOf(v:unknown): unknown[] {
    if (!Array.isArray(v) || v.length<1 || v.length>64) return fail(); return v;
}
export function decisionInput(v:unknown, today:Date) {
    const x=object(v,['branchId','sourceBranchId','businessDate','shift','choice','reason','budget','baseCost','reserveCost','rows']);
    const branchId=feedbackUuid(x.branchId), sourceBranchId=feedbackUuid(x.sourceBranchId), businessDate=feedbackDate(x.businessDate);
    if (branchId===sourceBranchId || businessDate<=today || businessDate.getTime()-today.getTime()>31*86400000) return fail();
    const shift=oneOf(x.shift,['MORNING','AFTERNOON','EVENING'] as const);
    const choice=oneOf(x.choice,['BASE','RESERVE'] as const);
    const budget=money(x.budget), baseCost=money(x.baseCost), reserveCost=money(x.reserveCost);
    const seen=new Set<string>();
    const rows=rowsOf(x.rows).map(item=>{
        const r=object(item,['ingredientId','unit','source','modelVersion','forecast','onHand','b7Cap','baseDelivery','reserveDelivery','unitPrice']);
        const ingredientId=feedbackUuid(r.ingredientId);
        if(seen.has(ingredientId)) return fail(); seen.add(ingredientId);
        const unit=oneOf(r.unit,['g','ml','piece'] as const), source=oneOf(r.source,['AI2_ML','B7_HEURISTIC'] as const);
        const modelVersion=r.modelVersion;
        if(source==='AI2_ML' ? typeof modelVersion!=='string'||!modelVersion.trim()||modelVersion.length>120 : modelVersion!==null) return fail();
        const forecast=qty(r.forecast), onHand=qty(r.onHand), b7Cap=qty(r.b7Cap), baseDelivery=qty(r.baseDelivery), reserveDelivery=qty(r.reserveDelivery);
        const demand=fixedFeedback(forecast), stock=fixedFeedback(onHand), cap=fixedFeedback(b7Cap);
        const expected=(reserve:bigint)=>{
            let target=(demand*(100n+reserve)+99n)/100n;
            if(unit==='piece') target=(target+999999n)/1000000n*1000000n;
            const short=target>stock?target-stock:0n; let delivery=short<cap?short:cap;
            if(unit==='piece') delivery=delivery/1000000n*1000000n; return delivery;
        };
        if(fixedFeedback(baseDelivery)!==expected(0n)||fixedFeedback(reserveDelivery)!==expected(10n)) return fail();
        const unitPrice=r.unitPrice===null?null:qty(r.unitPrice);
        if(unitPrice!==null&&fixedFeedback(unitPrice)<=0n) return fail();
        return {ingredientId,unit,source,modelVersion:modelVersion as string|null,forecast,onHand,b7Cap,baseDelivery,reserveDelivery,unitPrice};
    });
    const complete=rows.every(r=>r.unitPrice!==null || (fixedFeedback(r.baseDelivery)===0n&&fixedFeedback(r.reserveDelivery)===0n));
    const cost=(key:'baseDelivery'|'reserveDelivery')=>complete?((rows.reduce((s,r)=>s+fixedFeedback(r[key])*(r.unitPrice===null?0n:fixedFeedback(r.unitPrice)),0n)+999999999999n)/1000000000000n).toString():null;
    if(baseCost!==cost('baseDelivery')||reserveCost!==cost('reserveDelivery')) return fail();
    return {branchId,sourceBranchId,businessDate,shift,choice,reason:note(x.reason),snapshot:{budget,baseCost,reserveCost,rows,provenance:'CLIENT_ADVISORY_UNVERIFIED',trainingEligible:false}};
}
export function outcomeInput(v:unknown, snapshotRows: {ingredientId:string;unit:string;forecast:string}[]) {
    const x=object(v,['note','rows']);
    const expected=new Map(snapshotRows.map(r=>[r.ingredientId,r]));
    const rows=rowsOf(x.rows).map(item=>{
        const r=object(item,['ingredientId','actual']); const ingredientId=feedbackUuid(r.ingredientId), prev=expected.get(ingredientId);
        if(!prev) return fail(); expected.delete(ingredientId);
        const actual=qty(r.actual);
        if(prev.unit==='piece'&&fixedFeedback(actual)%1000000n!==0n) return fail();
        const error=fixedFeedback(actual)-fixedFeedback(prev.forecast);
        return {ingredientId,unit:prev.unit,actual,signedError:formatSignedFeedback(error),absoluteError:formatSignedFeedback(error<0n?-error:error)};
    });
    if(expected.size) return fail();
    return {note:note(x.note),rows,provenance:'MANUAL_UNVERIFIED',trainingEligible:false};
}
