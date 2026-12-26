import type { AI4Row } from './ai4.logic';
const SCALE = 1000000n;
function fixed(s: string): bigint {
    if (!/^(0|[1-9]\d*)(\.\d{1,6})?$/.test(s) || s.length > 48) throw new Error('Số lượng không hợp lệ');
    const [a,b=''] = s.split('.'); return BigInt(a)*SCALE + BigInt(b.padEnd(6,'0'));
}
function display(n: bigint): string { return `${n/SCALE}.${(n%SCALE).toString().padStart(6,'0')}`.replace(/\.?0+$/, ''); }
const positive = (n: bigint) => n > 0n ? n : 0n;
export function planRow(row: AI4Row, reserve: 0 | 10) {
    const demand = fixed(row.effectiveDemand), stock = fixed(row.onHand), cap = fixed(row.proposedDeliveryQuantity);
    const target = (demand * BigInt(100+reserve)+99n)/100n;
    const rounded = row.unit === 'piece' ? ((target+SCALE-1n)/SCALE)*SCALE : target;
    const shortage = positive(rounded-stock);
    const delivery = shortage < cap ? shortage : cap;
    const safeDelivery = row.unit === 'piece' ? delivery/SCALE*SCALE : delivery;
    return { target: display(rounded), shortage: display(shortage), delivery: display(safeDelivery), remaining: display(shortage-safeDelivery) };
}
