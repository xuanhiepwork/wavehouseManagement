const assert = require('node:assert/strict');
const { test } = require('node:test');
const { registrationWeek, validateWeeklySlots, parseBusinessDate, MAX_COUNTER_STAFF } = require(process.argv[2] || '../dist/services/weekly-schedule-policy.js');
const thu = new Date('2026-12-03T05:00:00Z');
const week = '2026-12-07';
const slots = Array.from({ length: 4 }, (_, i) => ({ businessDate: `2026-12-${7 + i < 10 ? '0' : ''}${7+i}`, shift: 'MORNING' }));
test('Thursday in Vietnam, not server local timezone', () => {
    assert.deepEqual(registrationWeek(thu), { open: true, weekStart: week, weekEnd: '2026-12-13' });
    assert.equal(registrationWeek(new Date('2026-12-02T16:59:59Z')).open, false);
    assert.equal(registrationWeek(new Date('2026-12-02T17:00:00Z')).open, true);
    assert.equal(registrationWeek(new Date('2026-12-03T17:00:00Z')).open, false);
});
test('accept four distinct slots', () => assert.deepEqual(validateWeeklySlots(week, slots, thu), slots));
test('reject too few or too many', () => {
    assert.equal(validateWeeklySlots(week, slots.slice(0, 3), thu), null);
    assert.equal(validateWeeklySlots(week, Array(22).fill(slots[0]), thu), null);
});
test('reject duplicates and invalid values', () => {
    assert.equal(validateWeeklySlots(week, [slots[0], slots[0], ...slots.slice(1,3)], thu), null);
    assert.equal(validateWeeklySlots(week, [...slots.slice(0,3), { businessDate: '2026-12-10', shift: 'OTHER' }], thu), null);
    assert.equal(validateWeeklySlots(week, [...slots.slice(0,3), { businessDate: '2026-12-14', shift: 'MORNING' }], thu), null);
    assert.equal(parseBusinessDate('2026-02-30'), null);
});
test('reject wrong week and non-Thursday', () => {
    assert.equal(validateWeeklySlots('2026-12-14', slots, thu), null);
    assert.equal(validateWeeklySlots(week, slots, new Date('2026-12-04T05:00:00Z')), null);
});
test('next week crosses year boundary', () => assert.deepEqual(registrationWeek(new Date('2026-12-31T05:00:00Z')), {open:true, weekStart:'2027-01-04', weekEnd:'2027-01-10'}));
test('counter capacity constant', () => assert.equal(MAX_COUNTER_STAFF, 3));
