import { isFutureSlot, validCoverage } from './schedule-publication-policy';

export function amendmentReason(value: unknown): string | null {
    if (typeof value !== 'string') return null;
    const reason = value.trim();
    return reason.length >= 8 && reason.length <= 500 ? reason : null;
}
export function mayAmendPublished(status: string, date: Date, version: number, expected: unknown, now = new Date()): boolean {
    return status === 'SCHEDULED' && Number.isSafeInteger(expected) && version === expected && version > 0 && isFutureSlot(date, now);
}
export function mayReplaceAtSite(siteKind: string, scheduledCount: number, hasDocuments: boolean): boolean {
    return !hasDocuments && validCoverage(siteKind, scheduledCount);
}
