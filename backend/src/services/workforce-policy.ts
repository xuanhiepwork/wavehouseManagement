export const POSITIONS = ['COUNTER_STAFF', 'STORE_STAFF', 'OPERATIONS_STAFF', 'AREA_MANAGER', 'GENERAL_MANAGER', 'ADMIN'] as const;
export type Position = typeof POSITIONS[number];
export type WorkforceActor = { role: string; workKind?: string | null; areaId?: string | null; branchId?: string | null };
export function isPosition(value: unknown): value is Position { return typeof value === 'string' && (POSITIONS as readonly string[]).includes(value); }
export function isGeneralManager(actor: WorkforceActor): boolean { return actor.role === 'BRANCH_MANAGER' && actor.workKind === 'GENERAL_MANAGER' && actor.areaId === null && actor.branchId === null; }
export function isChainManager(actor: WorkforceActor): boolean { return actor.role === 'ADMIN' || isGeneralManager(actor); }
export function isStoreStaff(actor: WorkforceActor): boolean { return actor.role === 'STAFF' && actor.workKind === 'STORE' && !!actor.branchId && actor.areaId === null; }
export function isCounterStaff(actor: WorkforceActor): boolean { return actor.role === 'STAFF' && actor.workKind === 'SALES' && !!actor.areaId; }
export function isSalesStaff(actor: WorkforceActor): boolean { return isCounterStaff(actor) || isStoreStaff(actor); }
export function positionOf(actor: WorkforceActor): Position | null {
    if (actor.role === 'ADMIN') return 'ADMIN';
    if (isGeneralManager(actor)) return 'GENERAL_MANAGER';
    if (actor.role === 'BRANCH_MANAGER' && actor.areaId && actor.workKind === 'SALES') return 'AREA_MANAGER';
    if (isCounterStaff(actor)) return 'COUNTER_STAFF';
    if (isStoreStaff(actor)) return 'STORE_STAFF';
    if (actor.role === 'STAFF' && actor.workKind === 'KITCHEN_DELIVERY') return 'OPERATIONS_STAFF';
    return null;
}
export function positionScope(position: Position) {
    switch (position) {
        case 'COUNTER_STAFF': return { role: 'STAFF', workKind: 'SALES', scope: 'area' } as const;
        case 'STORE_STAFF': return { role: 'STAFF', workKind: 'STORE', scope: 'branch' } as const;
        case 'OPERATIONS_STAFF': return { role: 'STAFF', workKind: 'KITCHEN_DELIVERY', scope: 'none' } as const;
        case 'AREA_MANAGER': return { role: 'BRANCH_MANAGER', workKind: 'SALES', scope: 'area' } as const;
        case 'GENERAL_MANAGER': return { role: 'BRANCH_MANAGER', workKind: 'GENERAL_MANAGER', scope: 'none' } as const;
        case 'ADMIN': return { role: 'ADMIN', workKind: 'SALES', scope: 'none' } as const;
    }
}
// Deny unreviewed routes for the new chain-manager profile; never grant admin middleware.
export function generalManagerRouteAllowed(method: string, url: string): boolean {
    const path = (url.split('?')[0] ?? '').replace(/\/+$/, '');
    const read = method === 'GET' || method === 'HEAD';
    if (read && /^\/api\/(areas|scheduling|sales-reports|shift-stock-counts|operational-branches|ingredients|products|recipes)(?:\/|$)/.test(path)) return true;
    if (read && path === '/api/auth/me/avatar') return true;
    if (read && (path === '/api/branches' || path === '/api/dashboard/summary' || path === '/api/restock-planning/recommendations' || path === '/api/restock-planning/calendar')) return true;
    if (method === 'POST' && ['/api/scheduling/assignments', '/api/scheduling/plans', '/api/scheduling/publish', '/api/scheduling/operations/assignments', '/api/scheduling/operations/publish'].includes(path)) return true;
    if (method === 'PATCH' && /^\/api\/scheduling\/(?:operations\/)?assignments\/[0-9a-f-]+$/i.test(path)) return true;
    if (method === 'POST' && /^\/api\/(sales-reports|shift-stock-counts)\/[0-9a-f-]+\/(approve|return)$/i.test(path)) return true;
    if (read && /^\/api\/inventory\/(balances|movements)$/.test(path)) return true;
    if (read && /^\/api\/kitchen\/(warehouses|ingredients|warehouses\/[0-9a-f-]+\/(balances|movements|receipts|batches|workers))$/i.test(path)) return true;
    if (method === 'POST' && /^\/api\/kitchen\/(warehouses\/[0-9a-f-]+\/(receipts|batches)|(receipts|batches)\/[0-9a-f-]+\/post)$/i.test(path)) return true;
    if (read && /^\/api\/distribution\/(branches|trips(?:\/[0-9a-f-]+)?)$/i.test(path)) return true;
    if (method === 'POST' && /^\/api\/distribution\/(trips\/[0-9a-f-]+\/dispatch|stops\/[0-9a-f-]+\/receive)$/i.test(path)) return true;
    if (read && /^\/api\/kitchen-planning\/(reference|recommendations|operations)$/.test(path)) return true;
    if (read && /^\/api\/restock-approval\/plans(?:\/[0-9a-f-]+)?$/i.test(path)) return true;
    if (method === 'POST' && /^\/api\/restock-approval\/plans(?:\/[0-9a-f-]+\/(review|convert))?$/i.test(path)) return true;
    if (read && /^\/api\/delivery-discrepancies\/cases(?:\/[0-9a-f-]+)?$/i.test(path)) return true;
    if (method === 'POST' && /^\/api\/delivery-discrepancies\/cases\/[0-9a-f-]+\/resolve$/i.test(path)) return true;
    if (read && /^\/api\/delivery-reconciliation\/(report|requests)$/.test(path)) return true;
    if (method === 'POST' && /^\/api\/delivery-reconciliation\/requests(?:\/[0-9a-f-]+\/review)?$/i.test(path)) return true;
    if (read && /^\/api\/stock-writeoffs\/(targets|balances|requests)$/.test(path)) return true;
    if (method === 'POST' && /^\/api\/stock-writeoffs\/requests(?:\/[0-9a-f-]+\/review)?$/i.test(path)) return true;
    if (read && path === '/api/stock-audit/snapshot') return true;
    if (read && /^\/api\/capture-sessions(?:\/[0-9a-f-]+\/image)?$/i.test(path)) return true;
    if (method === 'POST' && /^\/api\/capture-sessions\/[0-9a-f-]+\/review$/i.test(path)) return true;
    if (method === 'POST' && (path === '/api/auth/change-password' || /^\/api\/scheduling\/(operations\/)?assignments\/[0-9a-f-]+\/amend$/i.test(path))) return true;
    return false;
}
