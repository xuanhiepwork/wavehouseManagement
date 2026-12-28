// Only copy valid positive references for the exact ingredient and unit; preserve manual entries.
export function mergeReferencePrices(rows: readonly {ingredientId:string;unit:string}[], existing: Readonly<Record<string,string>>, raw: unknown): Record<string,string> {
    if (!Array.isArray(raw)) throw new Error('Danh sách đơn giá không hợp lệ.');
    const available = new Map<string,{unit:string;cost:unknown}>();
    for (const item of raw) {
        if (!item || typeof item !== 'object' || typeof item.id !== 'string' || typeof item.unit !== 'string' || available.has(item.id)) throw new Error('Danh sách đơn giá không hợp lệ.');
        available.set(item.id,{unit:item.unit,cost:item.cost});
    }
    const next={...existing};
    for(const r of rows){
        if((next[r.ingredientId]??'').trim()) continue;
        const p=available.get(r.ingredientId);
        if(p?.unit!==r.unit || typeof p.cost!=='string' || p.cost.length>48 || !/^(0|[1-9]\d*)(\.\d{1,6})?$/.test(p.cost) || !/[1-9]/.test(p.cost)) continue;
        next[r.ingredientId]=p.cost;
    }
    return next;
}
