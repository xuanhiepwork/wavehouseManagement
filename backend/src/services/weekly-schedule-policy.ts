/** Pure business rules for weekly availability (Vietnam time). */
export const MIN_WEEKLY_AVAILABILITY = 4;
export const MAX_COUNTER_STAFF = 3;
export const WORK_SHIFTS = ['MORNING', 'AFTERNOON', 'EVENING'] as const;
export type WeeklyShift = typeof WORK_SHIFTS[number];
export type WeeklySlot = { businessDate: string; shift: WeeklyShift };
export function parseBusinessDate(value: unknown): Date | null {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const date = new Date(`${value}T00:00:00.000Z`);
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? date : null;
}
export function addDays(date: Date, count: number): Date {
    return new Date(date.getTime() + count * 86400000);
}
export function vietnamDate(now = new Date()): Date {
    // Vietnam uses UTC+7 throughout the year. Convert to a calendar-only UTC date.
    return new Date(new Date(now.getTime() + 7 * 3600000).toISOString().slice(0, 10) + 'T00:00:00.000Z');
}
export function registrationWeek(now = new Date()): { open: boolean; weekStart: string; weekEnd: string } {
    const today = vietnamDate(now);
    const monday = addDays(today, -((today.getUTCDay() + 6) % 7));
    const next = addDays(monday, 7);
    return { open: today.getUTCDay() === 4, weekStart: next.toISOString().slice(0, 10), weekEnd: addDays(next, 6).toISOString().slice(0, 10) };
}
export function validateWeeklySlots(weekStart: unknown, slots: unknown, now = new Date()): WeeklySlot[] | null {
    const window = registrationWeek(now);
    if (!window.open || weekStart !== window.weekStart || !Array.isArray(slots) || slots.length < MIN_WEEKLY_AVAILABILITY || slots.length > 21) return null;
    const unique = new Set<string>();
    const result: WeeklySlot[] = [];
    for (const slot of slots) {
        if (!slot || typeof slot !== 'object' || Object.keys(slot).some(key => key !== 'businessDate' && key !== 'shift')) return null;
        if (!parseBusinessDate(slot.businessDate) || slot.businessDate < window.weekStart || slot.businessDate > window.weekEnd || !WORK_SHIFTS.includes(slot.shift)) return null;
        const key = `${slot.businessDate}:${slot.shift}`;
        if (unique.has(key)) return null;
        unique.add(key);
        result.push({ businessDate: slot.businessDate, shift: slot.shift });
    }
    return result;
}
