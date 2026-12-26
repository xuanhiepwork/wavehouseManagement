import { createHash, timingSafeEqual } from 'node:crypto';
import { isCaptureType, type CaptureType, type MockSignal } from './capture-verification-policy';
export const MAX_CAPTURE_BYTES = 512 * 1024;
export class CaptureError extends Error {
    constructor(readonly status: number, readonly code: string) { super(code); }
}
export const reject = (status: number, code: string): never => { throw new CaptureError(status, code); };
export function uuid(value: unknown): string {
    if (typeof value !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) return reject(400, 'INVALID_ID');
    return value.toLowerCase();
}
function object(value: unknown, allowed: string[]): Record<string, unknown> {
    if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).some(k => !allowed.includes(k))) return reject(400, 'INVALID_BODY');
    return value as Record<string, unknown>;
}
export function issueInput(value: unknown): { assignmentId: string; captureType: CaptureType } {
    const b = object(value, ['assignmentId','captureType']);
    if (!isCaptureType(b.captureType)) return reject(400, 'INVALID_CAPTURE_TYPE');
    return { assignmentId: uuid(b.assignmentId), captureType: b.captureType };
}
export function hash(value: string | Buffer): string { return createHash('sha256').update(value).digest('hex'); }
export function matchesToken(token: string, tokenHash: string): boolean {
    if (!/^[0-9a-f]{64}$/.test(tokenHash)) return false;
    return timingSafeEqual(Buffer.from(hash(token),'hex'), Buffer.from(tokenHash,'hex'));
}
function num(value: unknown, min: number, max: number, integer = false): number | null {
    if (value === null || value === undefined) return null;
    if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max || (integer && !Number.isSafeInteger(value))) return reject(400, 'INVALID_DEVICE_FACT');
    return value;
}
export function completeInput(value: unknown) {
    const b = object(value, ['token','dataBase64','deviceCapturedAtMs','gpsReadAtMs','latitude','longitude','accuracyMeters','mockSignal']);
    if (typeof b.token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(b.token)) return reject(400, 'INVALID_TOKEN');
    const data = b.dataBase64;
    if (typeof data !== 'string' || data.length < 16 || data.length > 4 * Math.ceil(MAX_CAPTURE_BYTES/3) || data.length % 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) return reject(400, 'INVALID_IMAGE');
    const photo = Buffer.from(data, 'base64');
    if (photo.length > MAX_CAPTURE_BYTES || photo.toString('base64') !== data || photo[0] !== 255 || photo[1] !== 216 || photo[photo.length-2] !== 255 || photo[photo.length-1] !== 217) return reject(415, 'JPEG_REQUIRED');
    const latitude = num(b.latitude, -90, 90), longitude = num(b.longitude,-180,180);
    const accuracyMeters = num(b.accuracyMeters,0,100000);
    const deviceCapturedAtMs = num(b.deviceCapturedAtMs,1,Number.MAX_SAFE_INTEGER,true);
    const gpsReadAtMs = num(b.gpsReadAtMs,1,Number.MAX_SAFE_INTEGER,true);
    const mockSignal: MockSignal = b.mockSignal === 'MOCKED' || b.mockSignal === 'NOT_REPORTED_MOCKED' ? b.mockSignal : 'UNKNOWN';
    const location = latitude === null || longitude === null ? null : {latitude,longitude,accuracyMeters};
    return {token:b.token, photo, sha256:hash(photo), deviceCapturedAtMs, gpsReadAtMs, location, mockSignal};
}
export function reviewInput(value: unknown): {decision:'ACCEPTED'|'DECLINED';reason:string} {
    const b=object(value,['decision','reason']);
    if ((b.decision !== 'ACCEPTED' && b.decision !== 'DECLINED') || typeof b.reason !== 'string' || !b.reason.trim() || b.reason.trim().length > 500) return reject(400,'INVALID_REVIEW');
    return {decision:b.decision,reason:b.reason.trim()};
}
