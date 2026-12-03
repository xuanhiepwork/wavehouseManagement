import { addDays, parseBusinessDate, vietnamDate, MAX_COUNTER_STAFF } from './weekly-schedule-policy';
import { isCounterStaff, isStoreStaff, type WorkforceActor } from './workforce-policy';

export const SITE_KINDS = ['UNCLASSIFIED', 'COUNTER', 'STORE'] as const;
export type SiteKind = typeof SITE_KINDS[number];
export function isSiteKind(value: unknown): value is SiteKind {
    return typeof value === 'string' && (SITE_KINDS as readonly string[]).includes(value);
}
export const TASKS = ['KITCHEN', 'WAREHOUSE', 'DELIVERY'] as const;
export function readTasks(value: unknown): string[] | null {
    if (!Array.isArray(value) || value.length < 1 || value.length > TASKS.length || new Set(value).size !== value.length || value.some(t => typeof t !== 'string' || !(TASKS as readonly string[]).includes(t))) return null;
    return TASKS.filter(t => value.includes(t));
}
export function isOperationsStaff(actor: WorkforceActor): boolean {
    return actor.role === 'STAFF' && actor.workKind === 'KITCHEN_DELIVERY';
}
export function canStaffSite(staff: WorkforceActor, branch: {id: string; areaId: string | null; siteKind: string}): boolean {
    return !!branch.areaId && (branch.siteKind === 'COUNTER' && isCounterStaff(staff) && staff.areaId === branch.areaId || branch.siteKind === 'STORE' && isStoreStaff(staff) && staff.branchId === branch.id);
}
export function siteCapacity(kind: string): number | null {
    return kind === 'COUNTER' ? MAX_COUNTER_STAFF : null; // no unapproved store capacity limit
}
export function validCoverage(kind: string, count: number): boolean {
    return Number.isSafeInteger(count) && count >= 1 && (kind === 'COUNTER' ? count <= MAX_COUNTER_STAFF : kind === 'STORE');
}
export function readWeek(value: unknown): {from: Date; to: Date} | null {
    const from = parseBusinessDate(value);
    return from && from.getUTCDay() === 1 ? {from, to: addDays(from, 6)} : null;
}
export function isFutureSlot(date: Date, now = new Date()): boolean {
    return date > vietnamDate(now);
}
