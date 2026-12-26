/** WH21-02: deterministic policy only. The authenticated service must supply
 * persisted challenge/assignment/geofence facts and Server time, never trust
 * these fields from the HTTP client. PASS_CHECKS is NOT a persisted VERIFIED status.
 */
export const CAPTURE_TYPES = [
    'ARRIVAL', 'CHECK_IN', 'STOP_ACCEPTING_CUSTOMERS', 'END_SHIFT_ICE', 'CLEANUP', 'CHECK_OUT',
] as const;
export type CaptureType = typeof CAPTURE_TYPES[number];
export type MockSignal = 'MOCKED' | 'NOT_REPORTED_MOCKED' | 'UNKNOWN';
export const CAPTURE_LIMITS = Object.freeze({ ttlMs: 120_000, gpsAgeMs: 30_000, clockToleranceMs: 5_000, maxAccuracyM: 50 });
type Point = { latitude: number; longitude: number };
export type CapturePolicyInput = {
    issuedAtMs: number; expiresAtMs: number; receivedAtMs: number; used: boolean;
    deviceCapturedAtMs: number | null; gpsReadAtMs: number | null;
    location: (Point & { accuracyMeters: number | null }) | null;
    geofence: (Point & { radiusMeters: number }) | null;
    mockSignal: MockSignal;
};
export type CaptureDecision = {
    decision: 'PASS_CHECKS' | 'PENDING_REVIEW' | 'REJECTED';
    reasons: string[]; distanceMeters: number | null;
};
export function isCaptureType(value: unknown): value is CaptureType {
    return typeof value === 'string' && (CAPTURE_TYPES as readonly string[]).includes(value);
}
function validPoint(point: Point): boolean {
    return Number.isFinite(point.latitude) && Math.abs(point.latitude) <= 90 &&
        Number.isFinite(point.longitude) && Math.abs(point.longitude) <= 180;
}
export function distanceMeters(a: Point, b: Point): number {
    if (!validPoint(a) || !validPoint(b)) throw new Error('INVALID_COORDINATES');
    const rad = Math.PI / 180;
    const h = Math.sin((b.latitude-a.latitude)*rad/2)**2 +
        Math.cos(a.latitude*rad)*Math.cos(b.latitude*rad)*Math.sin((b.longitude-a.longitude)*rad/2)**2;
    return 2 * 6371000 * Math.asin(Math.sqrt(Math.max(0, Math.min(1, h))));
}
const epoch = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
export function evaluateCapture(input: CapturePolicyInput): CaptureDecision {
    const reject = (reason: string): CaptureDecision => ({ decision: 'REJECTED', reasons: [reason], distanceMeters: null });
    const p = CAPTURE_LIMITS;
    if (!epoch(input.issuedAtMs) || !epoch(input.expiresAtMs) || !epoch(input.receivedAtMs) ||
        input.expiresAtMs <= input.issuedAtMs || input.expiresAtMs-input.issuedAtMs > p.ttlMs ||
        input.receivedAtMs < input.issuedAtMs || typeof input.used !== 'boolean') return reject('INVALID_SERVER_SESSION');
    if (input.used) return reject('CHALLENGE_ALREADY_USED');
    if (input.receivedAtMs >= input.expiresAtMs) return reject('CHALLENGE_EXPIRED');
    if (input.mockSignal === 'MOCKED') return reject('MOCK_LOCATION_REPORTED');
    const review: string[] = [];
    if (input.mockSignal !== 'NOT_REPORTED_MOCKED') review.push('MOCK_SIGNAL_UNKNOWN');
    const captured = input.deviceCapturedAtMs;
    if (!epoch(captured)) review.push('DEVICE_TIME_MISSING');
    else if (captured < input.issuedAtMs-p.clockToleranceMs || captured > input.receivedAtMs+p.clockToleranceMs) review.push('DEVICE_TIME_OUTSIDE_SESSION');
    const gps = input.gpsReadAtMs;
    if (!epoch(gps) || !epoch(captured) || gps > captured+p.clockToleranceMs || captured-gps > p.gpsAgeMs) review.push('GPS_NOT_FRESH');
    let distance: number | null = null;
    const fix = input.location;
    const fence = input.geofence;
    if (!fence || !validPoint(fence) || !Number.isFinite(fence.radiusMeters) || fence.radiusMeters <= 0) review.push('GEOFENCE_NOT_CONFIGURED');
    if (!fix || !validPoint(fix)) review.push('GPS_MISSING_OR_INVALID');
    else if (fence && validPoint(fence) && Number.isFinite(fence.radiusMeters) && fence.radiusMeters > 0) {
        distance = distanceMeters(fix, fence);
        const accuracy = fix.accuracyMeters;
        if (typeof accuracy !== 'number' || !Number.isFinite(accuracy) || accuracy < 0 || accuracy > p.maxAccuracyM) review.push('GPS_ACCURACY_UNACCEPTABLE');
        else if (distance-accuracy > fence.radiusMeters) return { decision: 'REJECTED', reasons: ['OUTSIDE_GEOFENCE'], distanceMeters: distance };
        else if (distance+accuracy > fence.radiusMeters) review.push('GEOFENCE_UNCERTAIN');
    }
    return { decision: review.length ? 'PENDING_REVIEW' : 'PASS_CHECKS', reasons: review, distanceMeters: distance };
}
