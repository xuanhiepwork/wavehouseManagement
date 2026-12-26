// Dependency-free tests against the isolated TypeScript compilation output.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const dir = process.env.WH21_TEST_OUT;
if (!dir) throw new Error('WH21_TEST_OUT missing');
const { cleanAttributionPath: clean } = require(path.join(dir,'web/src/utils/clean-attribution.js'));
const { evaluateCapture: evaluate, distanceMeters, CAPTURE_TYPES, isCaptureType } = require(path.join(dir,'backend/src/services/capture-verification-policy.js'));
const base = 'https://wavehouse-web-iota.vercel.app';
for (const [name,url,want] of [
 ['remove exact source','/?utm_source=chatgpt.com','/'],
 ['clean unchanged','/',null],
 ['keep query bytes and hash','/login?a=%20&utm_source=chatgpt.com&b=2#frag','/login?a=%20&b=2#frag'],
 ['other attribution untouched','/?utm_source=school',null],
 ['duplicates','/?utm_source=school&utm_source=chatgpt.com&utm_source=chatgpt.com','/?utm_source=school'],
 ['encoded source','/?utm%5Fsource=chatgpt%2Ecom','/'],
 ['substring not removed','/?next=utm_source%3Dchatgpt.com',null],
 ['literal question-mark key','/??utm_source=chatgpt.com',null],
 ['deep link','/report/42?utm_source=chatgpt.com#tab','/report/42#tab'],
]) test('URL '+name,()=>assert.equal(clean(base+url),want));
const t=1760000000000;
const valid={issuedAtMs:t,expiresAtMs:t+120000,receivedAtMs:t+20000,used:false,deviceCapturedAtMs:t+15000,gpsReadAtMs:t+10000,location:{latitude:10,longitude:106,accuracyMeters:10},geofence:{latitude:10,longitude:106,radiusMeters:100},mockSignal:'NOT_REPORTED_MOCKED'};
for (const [name,overrides,want,reason] of [
 ['valid',{},'PASS_CHECKS'],
 ['expired',{receivedAtMs:t+120000},'REJECTED','CHALLENGE_EXPIRED'],
 ['replay',{used:true},'REJECTED','CHALLENGE_ALREADY_USED'],
 ['invalid server clock',{receivedAtMs:t-1},'REJECTED','INVALID_SERVER_SESSION'],
 ['excessive ttl',{expiresAtMs:t+120001},'REJECTED','INVALID_SERVER_SESSION'],
 ['mock',{mockSignal:'MOCKED'},'REJECTED','MOCK_LOCATION_REPORTED'],
 ['unknown mock',{mockSignal:'UNKNOWN'},'PENDING_REVIEW','MOCK_SIGNAL_UNKNOWN'],
 ['clock changed',{deviceCapturedAtMs:t-60000},'PENDING_REVIEW','DEVICE_TIME_OUTSIDE_SESSION'],
 ['future clock',{deviceCapturedAtMs:t+30000},'PENDING_REVIEW','DEVICE_TIME_OUTSIDE_SESSION'],
 ['GPS stale',{gpsReadAtMs:t-40000},'PENDING_REVIEW','GPS_NOT_FRESH'],
 ['GPS future',{gpsReadAtMs:t+25000},'PENDING_REVIEW','GPS_NOT_FRESH'],
 ['missing GPS',{location:null},'PENDING_REVIEW','GPS_MISSING_OR_INVALID'],
 ['bad coordinates',{location:{...valid.location,latitude:Infinity}},'PENDING_REVIEW','GPS_MISSING_OR_INVALID'],
 ['no fence',{geofence:null},'PENDING_REVIEW','GEOFENCE_NOT_CONFIGURED'],
 ['inaccurate',{location:{...valid.location,accuracyMeters:51}},'PENDING_REVIEW','GPS_ACCURACY_UNACCEPTABLE'],
 ['accuracy missing',{location:{...valid.location,accuracyMeters:null}},'PENDING_REVIEW','GPS_ACCURACY_UNACCEPTABLE'],
 ['outside',{location:{...valid.location,latitude:10.002}},'REJECTED','OUTSIDE_GEOFENCE'],
 ['boundary uncertain',{location:{...valid.location,latitude:10.00085,accuracyMeters:15}},'PENDING_REVIEW','GEOFENCE_UNCERTAIN'],
]) test('CAP '+name,()=>{const result=evaluate({...valid,...overrides});assert.equal(result.decision,want); if(reason)assert.ok(result.reasons.includes(reason));});
test('CAP all six types',()=>{assert.equal(CAPTURE_TYPES.length,6);CAPTURE_TYPES.forEach(x=>assert.ok(isCaptureType(x)));assert.equal(isCaptureType('OTHER'),false)});
test('CAP distance',()=>{assert.equal(distanceMeters(valid.location,valid.geofence),0);assert.ok(Math.abs(distanceMeters({latitude:0,longitude:0},{latitude:0,longitude:1})-111194.9)<1);});
