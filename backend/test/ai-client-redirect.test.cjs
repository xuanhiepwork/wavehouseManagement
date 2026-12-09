const { test } = require('node:test');
const assert = require('node:assert/strict');
const { requestAiForecast } = require('../dist/services/ai/client');
test('AI transport rejects redirects and preserves fallback reason without following a new host', async () => {
    const keys=['WAVEHOUSE_AI3_ORIGIN','WAVEHOUSE_AI3_SHARED_KEY'];
    const old=Object.fromEntries(keys.map(k=>[k,process.env[k]]));
    const fetcher=global.fetch;
    try {
        process.env.WAVEHOUSE_AI3_ORIGIN='https://ai.example.invalid';
        process.env.WAVEHOUSE_AI3_SHARED_KEY='synthetic-test-key-not-a-real-secret-1234';
        let calls=0;
        global.fetch=async (url, options)=>{calls++;assert.equal(url,'https://ai.example.invalid/internal/ai/v1/forecast');assert.equal(options.redirect,'error');return new Response(null,{status:307,headers:{Location:'https://other.example.invalid'}});};
        await assert.rejects(requestAiForecast({ingredients:[{id:'fixture'}]}),e=>e.reason==='SERVICE_UNAVAILABLE');
        assert.equal(calls,1);
    } finally {global.fetch=fetcher;for(const key of keys){if(old[key]===undefined)delete process.env[key];else process.env[key]=old[key];}}
});
