// Local report viewer only. Imported JSON is not proof of provenance or approval.
const object = (v: unknown): Record<string, unknown> => {
    if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error('INVALID_OBJECT');
    return v as Record<string, unknown>;
};
const count = (v: unknown): number => {
    if (typeof v !== 'number' || !Number.isSafeInteger(v) || v < 0) throw new Error('INVALID_COUNT');
    return v;
};
const metric = (v: unknown): number | null => {
    if (v === null) return null;
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) throw new Error('INVALID_METRIC');
    return v;
};
const short = (v: unknown): string => {
    if (typeof v !== 'string' || !v.length || v.length > 180) throw new Error('INVALID_TEXT');
    return v;
};
const metrics = (v: unknown) => {
    if (v === undefined) return null;
    const m = object(v);
    return { mae: metric(m.mae), rmse: metric(m.rmse), wape: metric(m.wape), count: count(m.count), from: short(m.from), to: short(m.to) };
};
export function parseEvaluationReport(raw: unknown) {
    const doc = object(raw);
    if (doc.schemaVersion !== 'R55_A_V1' || doc.active_model_changed !== false || doc.production_ready !== false) throw new Error('INVALID_REPORT');
    if (doc.data_kind !== 'SYNTHETIC_DEMO_ONLY' && doc.data_kind !== 'AUTHORIZED_AI1_EXPORT') throw new Error('INVALID_KIND');
    const e = object(doc.evaluation), a = object(doc.reconciliation), c = object(a.counts);
    if (e.schemaVersion !== 'R54_REPORT_V1' || e.target !== 'VERIFIED_HISTORICAL_THEORETICAL' || e.active_model_changed !== false || e.production_ready !== false || e.feedback_used_as_labels !== false || a.manual_values_used_as_labels !== false || a.physical_consumption_verified !== false || e.data_kind !== doc.data_kind) throw new Error('INVALID_PROVENANCE');
    if (!Array.isArray(e.series) || e.series.length > 5000) throw new Error('INVALID_SERIES');
    const seen = new Set<string>();
    const rows = e.series.map(value => {
        const r = object(value), series = short(r.series);
        if (seen.has(series)) throw new Error('DUPLICATE_SERIES');
        seen.add(series);
        const candidate = metrics(r.candidate), old = metrics(r.old), testCount = count(r.test_count);
        if (candidate && candidate.count !== testCount || old && (!candidate || old.count !== candidate.count || old.from !== candidate.from || old.to !== candidate.to)) throw new Error('HOLDOUT_MISMATCH');
        return { series, trainCount: count(r.train_count), testCount, candidate, old, decision: short(r.decision), candidateVersion: r.candidate_version === undefined ? null : short(r.candidate_version), oldVersion: r.old_version === undefined ? null : short(r.old_version) };
    });
    const candidates = count(e.candidate_series);
    if (candidates !== rows.filter(r => r.candidate).length) throw new Error('CANDIDATE_COUNT_MISMATCH');
    return { kind: doc.data_kind, candidates, oldSeries: count(e.old_series), recommendation: short(e.recommendation), holdout: e.holdout_start === null ? null : short(e.holdout_start), feedback: count(c.feedback_records ?? 0), excluded: count(c.manual_rows_excluded ?? 0), linked: count(c.linked_training_labels ?? 0), rows };
}
export type EvaluationReport = ReturnType<typeof parseEvaluationReport>;
