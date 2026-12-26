import { Router } from 'express';
import { readFileSync, statSync } from 'node:fs';
import { requestAiForecast } from '../services/ai/client';
import type { AiForecastRequest } from '../services/ai/types';
export function createAiDemoRouter() {
    const router = Router();
    router.get('/forecast', async (req, res) => {
        res.setHeader('Cache-Control', 'no-store');
        if (process.env.WAVEHOUSE_AI_DEMO_ENABLED !== '1' || process.env.NODE_ENV === 'production' || process.env.HOST !== '127.0.0.1') { res.status(404).json({error:'Demo disabled'}); return; }
        if (res.locals.authUser?.role !== 'ADMIN') { res.status(403).json({error:'ADMIN required'}); return; }
        const {branch, shift} = req.query;
        if (Object.keys(req.query).length !== 2 || typeof branch !== 'string' || !['HS-1','HS-2'].includes(branch) || typeof shift !== 'string' || !['MORNING','AFTERNOON','EVENING'].includes(shift)) { res.status(400).json({error:'Invalid demo selection'}); return; }
        try {
            const path = process.env.WAVEHOUSE_AI_DEMO_FIXTURE;
            if (!path || statSync(path).size > 16*1024*1024) throw new Error('Fixture unavailable');
            const fixture = JSON.parse(readFileSync(path, 'utf8'));
            if (fixture.experiment !== 'SYNTHETIC_ONLY_NOT_FOR_PRODUCTION') throw new Error('Invalid fixture');
            const payload: AiForecastRequest = fixture.requests[`${branch}/${shift}`];
            if (!payload || payload.shift !== shift || payload.businessDate !== fixture.date || payload.ingredients.length !== 12) throw new Error('Invalid request');
            const forecast = await requestAiForecast(payload, true);
            res.json({experiment:fixture.experiment, branch, historyEnd:fixture.historyEnd, metrics:fixture.metrics, forecast, labels:fixture.labels});
        } catch { res.status(503).json({error:'AI Demo unavailable'}); }
    });
    return router;
}
