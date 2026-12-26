// Exact fixed-point arithmetic: quantities and prices have up to six decimals.
const SCALE = 1000000n;
function fixed(s: string): bigint {
    if (s.length > 48 || !/^(0|[1-9]\d*)(\.\d{1,6})?$/.test(s)) throw new Error('Giá trị không hợp lệ');
    const [a,b=''] = s.split('.'); return BigInt(a)*SCALE+BigInt(b.padEnd(6,'0'));
}
export type BudgetLine = { id: string; base: string; reserve: string };
export function compareBudget(lines: BudgetLine[], prices: Readonly<Record<string,string>>, budget: string) {
    let base=0n, reserve=0n;
    const missing: string[] = [], invalid: string[] = [];
    const seen = new Set<string>();
    for (const line of lines) {
        if (seen.has(line.id)) throw new Error('Trùng nguyên liệu');
        seen.add(line.id);
        const a=fixed(line.base), b=fixed(line.reserve);
        if (a===0n && b===0n) continue;
        const raw=prices[line.id] ?? '';
        if (!raw.trim()) { missing.push(line.id); continue; }
        let p: bigint;
        try { p=fixed(raw); if (p<=0n) throw new Error(); }
        catch { invalid.push(line.id); continue; }
        base+=a*p; reserve+=b*p;
    }
    const denominator=SCALE*SCALE;
    const complete=lines.length>0 && !missing.length && !invalid.length;
    const cap=/^(0|[1-9]\d{0,17})$/.test(budget) ? BigInt(budget) : null;
    const cost=(n:bigint)=>complete ? (n+denominator-1n)/denominator : null;
    const baseCost=cost(base), reserveCost=cost(reserve);
    return { missing, invalid, cap, baseCost, reserveCost,
        baseFits: cap===null || baseCost===null ? null : baseCost<=cap,
        reserveFits: cap===null || reserveCost===null ? null : reserveCost<=cap };
}
