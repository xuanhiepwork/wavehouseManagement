"""R5.4 offline candidate training. No database/network/active artifact writes."""
from __future__ import annotations
import argparse
from collections import defaultdict, Counter
from dataclasses import replace
from datetime import date, datetime, time, timedelta, timezone
from decimal import Decimal
from hashlib import sha256
import json
from pathlib import Path
from uuid import UUID, uuid5, NAMESPACE_URL
from zoneinfo import ZoneInfo

from app.data.preparation import prepare_dataset
from app.schemas.inputs import PreparationRequest
from app.schemas.common import MappingMode
from app.ml.dataset import build_supervised_samples, feature_names, _eligible
from app.ml.training import (ModelRegistry, TrainedSeries, TrainingSkip,
    _fit, _evaluate, _model_content, _version, registry_from_document)
from app.config.settings import FeatureSettings

VN = ZoneInfo('Asia/Ho_Chi_Minh')
MAX_FILE = 64 * 1024 * 1024
MIN_TRAIN = 24
MIN_TEST = 8
ALPHA = 8.0


def read_json(path):
    path = Path(path)
    if path.stat().st_size > MAX_FILE:
        raise ValueError('Input too large')
    raw = path.read_bytes()
    def unique(pairs):
        out = {}
        for k, v in pairs:
            if k in out:
                raise ValueError('Duplicate JSON key')
            out[k] = v
        return out
    return json.loads(raw.decode('utf-8-sig'), object_pairs_hook=unique,
                      parse_constant=lambda _: (_ for _ in ()).throw(ValueError('Nonfinite JSON'))), sha256(raw).hexdigest()


def request_from_document(doc):
    if isinstance(doc, dict) and set(doc) == {'data'}:
        doc = doc['data']
    request = PreparationRequest.model_validate(doc)
    if request.mapping_mode != MappingMode.VERIFIED_ONLY or not request.export_complete:
        raise ValueError('Only complete VERIFIED_ONLY AI1 exports accepted')
    return request


def audit_feedback(doc, prepared, now):
    """Audit only. Even exact matches are not verified physical consumption."""
    if not isinstance(doc, dict) or not isinstance(doc.get('items'), list):
        raise ValueError('Expected R5.3 history response with items')
    observations = {}
    for row in prepared.observations:
        if _eligible(row) and row.available_at < now:
            key = (str(row.branch_id), row.business_date.isoformat(), row.shift.value,
                   str(row.ingredient_id), row.unit.value)
            if key in observations:
                raise ValueError('Duplicate verified observation')
            observations[key] = row.theoretical_demand
    counts = Counter()
    ids = set()
    for item in doc['items']:
        ident = str(UUID(item['id']))
        if ident in ids:
            raise ValueError('Duplicate feedback ID')
        ids.add(ident)
        outcome = item.get('outcome')
        counts['feedback_records'] += 1
        if outcome is None:
            counts['missing_outcome'] += 1
            continue
        if outcome.get('provenance') != 'MANUAL_UNVERIFIED' or outcome.get('trainingEligible') is not False:
            raise ValueError('Unexpected R5.3 outcome provenance')
        snapshot = item['snapshot']
        if snapshot.get('provenance') != 'CLIENT_ADVISORY_UNVERIFIED' or snapshot.get('trainingEligible') is not False:
            raise ValueError('Unexpected R5.3 snapshot provenance')
        branch = str(UUID(item['branchId']))
        day = str(item['businessDate'])[:10]
        date.fromisoformat(day)
        seen = set()
        for row in outcome['rows']:
            ingredient = str(UUID(row['ingredientId']))
            if ingredient in seen:
                raise ValueError('Duplicate feedback ingredient')
            seen.add(ingredient)
            value = Decimal(row['actual'])
            if not value.is_finite() or value < 0:
                raise ValueError('Invalid feedback quantity')
            key = (branch, day, item['shift'], ingredient, row['unit'])
            reference = observations.get(key)
            counts['manual_rows_excluded_from_training'] += 1
            counts['no_verified_theoretical_reference' if reference is None else
                   'matches_theoretical_only' if value == reference else 'differs_from_theoretical'] += 1
    return dict(counts)


def metrics_dict(m):
    return {'count': m.validation_count, 'from': m.from_date, 'to': m.to_date,
            'mae': m.mae, 'rmse': m.rmse, 'wape': m.wape}


def train_candidate(request, now, old=None, holdout_start=None, comparable=False):
    """One frozen chronological holdout, no refit on held-out rows."""
    if now.tzinfo is None or request.exported_at >= now:
        raise ValueError('Export must predate timezone-aware training time')
    if request.mapping_mode != MappingMode.VERIFIED_ONLY or not request.export_complete:
        raise ValueError('Only complete VERIFIED_ONLY exports accepted')
    prepared = prepare_dataset(request)
    settings = old.settings if old is not None else FeatureSettings()
    samples, source = build_supervised_samples(prepared, request.ingredients, now, settings)
    groups = defaultdict(list)
    for row in samples:
        groups[row.series].append(row)
    dates = sorted({row.business_date for row in samples})
    if holdout_start is None and len(dates) >= MIN_TRAIN + MIN_TEST:
        holdout_start = dates[-MIN_TEST]
    cutoff = datetime.combine(holdout_start, time.min, tzinfo=VN) if holdout_start else None
    old_models = {m.key: m for m in old.models} if old else {}
    models, skips, details = [], [], []
    for key, rows in sorted(groups.items(), key=lambda x: x[0].text()):
        rows = sorted(rows, key=lambda r: r.business_date)
        tr = [r for r in rows if cutoff and r.business_date < holdout_start and r.available_at < cutoff]
        te = [r for r in rows if cutoff and r.business_date >= holdout_start]
        detail = {'series': key.text(), 'train_count': len(tr), 'test_count': len(te)}
        if len({r.business_date for r in tr}) < MIN_TRAIN or len({r.business_date for r in te}) < MIN_TEST:
            reason = 'INSUFFICIENT_CHRONOLOGICAL_HISTORY'
            skips.append(TrainingSkip(key, reason, len(rows)))
            details.append({**detail, 'decision': reason})
            continue
        try:
            params = _fit(tr, ALPHA)
            new_metrics = _evaluate(params, te, .90)
            draft = TrainedSeries(key, '', now.astimezone(timezone.utc), tr[0].business_date.isoformat(),
                tr[-1].business_date.isoformat(), len(tr), ALPHA, feature_names(settings), params, new_metrics)
            model = replace(draft, model_version=_version(_model_content(draft)))
            models.append(model)
            detail.update(candidate=metrics_dict(new_metrics), candidate_version=model.model_version)
            prior = old_models.get(key)
            if not comparable or prior is None:
                decision = 'NO_COMPARABLE_OLD_MODEL'
            elif prior.trained_at >= cutoff or date.fromisoformat(prior.last_training_date) >= holdout_start:
                decision = 'OLD_MODEL_NOT_PRE_HOLDOUT'
            else:
                old_metrics = _evaluate(prior.parameters, te, .90)
                detail.update(old=metrics_dict(old_metrics), old_version=prior.model_version)
                # Require improvement in WAPE, no MAE/RMSE deterioration; all-zero holdout cannot rank by WAPE.
                decision = ('IMPROVED_ON_HOLDOUT' if old_metrics.wape is not None and new_metrics.wape is not None
                    and new_metrics.wape < old_metrics.wape and new_metrics.mae <= old_metrics.mae
                    and new_metrics.rmse <= old_metrics.rmse else 'KEEP_OLD')
            details.append({**detail, 'decision': decision})
        except (ValueError, ArithmeticError, OverflowError):
            # No unusable model enters candidate registry.
            models = [m for m in models if m.key != key]
            skips.append(TrainingSkip(key, 'NUMERICAL_FAILURE', len(rows)))
            details.append({**detail, 'decision': 'NUMERICAL_FAILURE'})
    registry = ModelRegistry(now.astimezone(timezone.utc), settings, tuple(models), tuple(skips), source)
    # Whole artifact cannot replace old registry if any original series is missing or any candidate fails.
    improves = bool(old_models) and set(old_models) == {m.key for m in models} and not skips and all(
        d['decision'] == 'IMPROVED_ON_HOLDOUT' for d in details)
    report = {'schemaVersion': 'R54_REPORT_V1', 'target': 'VERIFIED_HISTORICAL_THEORETICAL',
        'holdout_start': holdout_start.isoformat() if holdout_start else None,
        'train_min_days': MIN_TRAIN, 'test_min_days': MIN_TEST, 'alpha': ALPHA,
        'old_series': len(old_models), 'candidate_series': len(models), 'sample_report': registry.to_document()['sourceReport'],
        'quality_warning_counts': dict(Counter(w.code for w in prepared.warnings)),
        'series': details, 'recommendation': 'REVIEW_CANDIDATE' if improves else 'KEEP_EXISTING_ARTIFACT',
        'active_model_changed': False, 'production_ready': False, 'feedback_used_as_labels': False,
        'evaluation': 'ONE_STEP_AHEAD_AS_OF_DATE_NO_REFIT_ON_HOLDOUT'}
    if models:
        registry_from_document(registry.to_document())
    return registry, report, prepared


def demo_request():
    """Clearly synthetic AI1 fixture; no real operational UUIDs or data."""
    uid = lambda text: str(uuid5(NAMESPACE_URL, 'wavehouse-r54-demo/'+text))
    start = date(2025, 1, 1)
    before = '2024-12-01T00:00:00+07:00'
    slots, reports = [], []
    for i in range(80):
        day = start + timedelta(days=i)
        d = day.isoformat()
        slot = {'branchId': uid('branch'), 'businessDate': d, 'shift': 'MORNING'}
        slots.append(slot)
        created = d+'T12:00:00+07:00'
        approved = d+'T13:00:00+07:00'
        reportid = uid('report/'+d)
        quantity = (10 if i < 40 else 30) + (5 if day.weekday() >= 5 else 0)
        reports.append({**slot, 'id': reportid, 'status': 'APPROVED', 'currentRevisionNumber': 1,
          'submittedRevisionNumber': 1, 'approvedRevisionNumber': 1, 'approvedAt': approved, 'availableAt': approved,
          'revisions': [{'id': uid('revision/'+d), 'reportId': reportid, 'number': 1, 'createdAt': created,
             'lines': [{'id': uid('line/'+d), 'productId': uid('product'), 'size': 'M', 'quantity': quantity,
                'recipeReference': {'recipeId': uid('recipe'), 'recipeVersion': 1, 'productVariantId': uid('variant'),
                     'evidenceId': uid('evidence/'+d), 'availableAt': before}}]}]})
    return request_from_document({'exportedAt': '2025-03-23T00:00:00+07:00', 'expectedSlots': slots,
        'ingredients': [{'id': uid('ingredient'), 'unit':'g', 'availableAt': before}], 'reports': reports,
        'historicalRecipes': [{'id': uid('recipe'), 'productVariantId': uid('variant'), 'productId': uid('product'),
            'size':'M', 'version':1, 'createdAt': before, 'availableAt': before,
            'ingredients':[{'ingredientId':uid('ingredient'), 'quantity':'10', 'unit':'g'}]}]})


def demo_run():
    request = demo_request()
    cutoff = date(2025, 2, 10)
    early = request.model_copy(update={'reports': tuple(r for r in request.reports if r.business_date < cutoff),
      'expected_slots': tuple(r for r in request.expected_slots if r.business_date < cutoff),
      'exported_at': datetime(2025, 2, 10, 0, tzinfo=VN)})
    old, _, _ = train_candidate(early, datetime(2025, 2, 10, 1, tzinfo=VN))
    if len(old.models) != 1:
        raise RuntimeError('Demo baseline failed')
    candidate, report, _ = train_candidate(request, datetime(2025,3,23,1,tzinfo=VN), old, comparable=True)
    report.update(data_kind='SYNTHETIC_DEMO_ONLY', old_kind='SYNTHETIC_DEMO_ONLY')
    return candidate, report, old


def write_new(out, registry, report, old=None):
    out = Path(out)
    out.mkdir(parents=True, exist_ok=False)
    if registry.models:
        (out/'candidate-registry.json').write_text(registry.to_json(), encoding='utf-8')
    (out/'evaluation.json').write_text(json.dumps(report, ensure_ascii=False, indent=2, allow_nan=False), encoding='utf-8')
    if old is not None:
        (out/'demo-old-registry.json').write_text(old.to_json(), encoding='utf-8')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--demo', action='store_true')
    parser.add_argument('--export', type=Path)
    parser.add_argument('--old-registry', type=Path)
    parser.add_argument('--data-kind', choices=['AUTHORIZED_AI1_EXPORT','SYNTHETIC_DEMO_ONLY'])
    parser.add_argument('--old-kind', choices=['AUTHORIZED_AI1_EXPORT','SYNTHETIC_DEMO_ONLY','UNKNOWN'])
    parser.add_argument('--holdout-start', type=date.fromisoformat)
    parser.add_argument('--feedback', type=Path, action='append', default=[])
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    if args.demo:
        if args.export or args.old_registry or args.feedback or args.data_kind or args.old_kind or args.holdout_start:
            parser.error('--demo cannot be combined with data inputs')
        candidate, report, old = demo_run()
        write_new(args.output, candidate, report, old)
    else:
        if not args.export or not args.data_kind or bool(args.old_registry) != bool(args.old_kind):
            parser.error('Supply --export and --data-kind; old registry requires --old-kind')
        raw, digest = read_json(args.export)
        request = request_from_document(raw)
        old, old_digest = None, None
        if args.old_registry:
            old_raw, old_digest = read_json(args.old_registry)
            old = registry_from_document(old_raw)
        now = datetime.now(timezone.utc)
        comparable = bool(old and args.data_kind == args.old_kind)
        candidate, report, prepared = train_candidate(request, now, old, args.holdout_start, comparable)
        report.update(data_kind=args.data_kind, old_kind=args.old_kind, export_sha256=digest, old_registry_sha256=old_digest,
            provenance_notice='Operator-supplied provenance; not a cryptographic attestation',
            feedback_audits=[{'sha256': h, 'counts': audit_feedback(d, prepared, now)} for d,h in map(read_json,args.feedback)])
        write_new(args.output, candidate, report)
    print('R54_EVALUATION=PASS')
    print('CANDIDATE_SERIES='+str(report['candidate_series']))
    print('RECOMMENDATION='+report['recommendation'])
    print('ACTIVE_MODEL_CHANGED=NO')
    print('DATABASE_CHANGES=NONE')
    print('REPORT='+str(args.output/'evaluation.json'))


if __name__ == '__main__':
    main()
