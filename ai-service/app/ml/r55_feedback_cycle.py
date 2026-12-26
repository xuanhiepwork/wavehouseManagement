"""R55-A: offline audit of R53 feedback against AI1, and isolated AI3 inference QA.
Never write database, activate a model, or treat manual quantities as labels.
"""
from __future__ import annotations
import argparse
from collections import Counter
from datetime import date, datetime, time, timedelta, timezone
from decimal import Decimal
from hashlib import sha256
import json
import os
from pathlib import Path
from unittest.mock import patch
from uuid import UUID, uuid5, NAMESPACE_URL
from tempfile import TemporaryDirectory

from app.ml.r54_retrain import (VN, audit_feedback, demo_request, demo_run, read_json,
    request_from_document, train_candidate, write_new)
from app.ml.dataset import build_supervised_samples, _eligible
from app.ml.training import registry_from_document
from app.schemas.inputs import ForecastRequest
from app.data.preparation import prepare_dataset


def reconcile(documents, prepared, request, registry, report, now):
    """Link completed feedback to independent theoretical labels; do not certify physical use."""
    if prepared.validation_failed or any(w.severity == 'ERROR' for w in prepared.warnings):
        raise ValueError('Invalid AI1 preparation')
    observations = {}
    for row in prepared.observations:
        if _eligible(row) and row.available_at < now:
            key = (str(row.branch_id), row.business_date.isoformat(), row.shift.value, str(row.ingredient_id), row.unit.value)
            if key in observations: raise ValueError('Duplicate reference')
            observations[key] = row
    samples, _ = build_supervised_samples(prepared, request.ingredients, now, registry.settings)
    holdout = report['holdout_start']
    models = {m.key.text(): m for m in registry.models}
    training = set()
    if holdout:
        cutoff = datetime.combine(date.fromisoformat(holdout), time.min, tzinfo=VN)
        for s in samples:
            m = models.get(s.series.text())
            if m and s.business_date < cutoff.date() and s.available_at < cutoff and m.first_training_date <= s.business_date.isoformat() <= m.last_training_date:
                training.add((str(s.series.branch_id),s.business_date.isoformat(),s.series.shift.value,str(s.series.ingredient_id),s.series.unit.value))
    ids, slots, counts, links = set(), set(), Counter(), []
    for doc in documents:
        audit_feedback(doc, prepared, now)
        for item in doc['items']:
            ident = str(UUID(item['id']))
            if ident in ids: raise ValueError('Duplicate feedback ID across files')
            ids.add(ident)
            branch = str(UUID(item['branchId']))
            day = str(item['businessDate'])[:10]
            date.fromisoformat(day)
            shift = item['shift']
            if shift not in ('MORNING','AFTERNOON','EVENING'): raise ValueError('Invalid shift')
            slot = (branch,day,shift)
            if slot in slots: raise ValueError('Duplicate feedback slot across files')
            slots.add(slot)
            counts['feedback_records'] += 1
            outcome = item.get('outcome')
            if outcome is None:
                counts['pending_outcomes'] += 1
                continue
            if date.fromisoformat(day) >= now.astimezone(VN).date(): raise ValueError('Outcome day not finished')
            snap = item['snapshot']
            original = {str(UUID(r['ingredientId'])): r for r in snap['rows']}
            if len(original) != len(snap['rows']): raise ValueError('Duplicate snapshot ingredient')
            seen = set()
            for row in outcome['rows']:
                ingredient = str(UUID(row['ingredientId']))
                prev = original.get(ingredient)
                if ingredient in seen or not prev or prev['unit'] != row['unit']: raise ValueError('Outcome/snapshot mismatch')
                seen.add(ingredient)
                key = (*slot, ingredient, row['unit'])
                manual, forecast = Decimal(row['actual']), Decimal(prev['forecast'])
                if any(not x.is_finite() or x < 0 for x in (manual,forecast)): raise ValueError('Invalid quantity')
                if row['unit']=='piece' and manual != manual.to_integral_value(): raise ValueError('Fractional piece')
                ref = observations.get(key)
                counts['manual_rows_excluded'] += 1
                state = 'NO_VERIFIED_THEORETICAL_REFERENCE' if ref is None else 'MATCH_THEORETICAL_ONLY' if manual == ref.theoretical_demand else 'DIFFERS_FROM_THEORETICAL'
                counts[state] += 1
                linked = key in training and ref is not None
                counts['linked_training_labels'] += int(linked)
                links.append({'feedbackId':ident,'branchId':branch,'businessDate':day,'shift':shift,'ingredientId':ingredient,'unit':row['unit'],
                    'manualActual':str(manual),'forecast':str(forecast),'theoreticalReference':str(ref.theoretical_demand) if ref else None,
                    'forecastAbsoluteErrorVsTheoretical':str(abs(forecast-ref.theoretical_demand)) if ref else None,
                    'status':state,'independentReferenceInCandidateTraining':linked,'manualTrainingEligible':False})
            if seen != set(original): raise ValueError('Incomplete outcome')
    return {'counts':dict(counts),'links':links,'manual_values_used_as_labels':False,'physical_consumption_verified':False}


def isolated_forecast(artifact, payload):
    """Exercise actual FastAPI router in-process, no server/socket or live service changes."""
    from fastapi.testclient import TestClient
    from app.ai3_main import app
    from app.api.internal import _provider
    key='r55-local-fixture-key-not-production-0001'
    _provider.cache_clear()
    try:
        with patch.dict(os.environ, {'WAVEHOUSE_AI3_SHARED_KEY':key,'WAVEHOUSE_AI3_MODEL_ARTIFACT':str(artifact)}):
            with TestClient(app) as client:
                path='/internal/ai/v1/forecast'
                wire=payload.model_dump(mode='json',by_alias=True)
                if client.post(path,json=wire).status_code!=401: raise RuntimeError('Unauthorized request accepted')
                res=client.post(path,json=wire,headers={'X-WaveHouse-AI-Key':key})
                if res.status_code!=200: raise RuntimeError('AI3 forecast failed: '+str(res.status_code))
                return res.json()
    finally:
        _provider.cache_clear()


def demo_cycle(out):
    req=demo_request(); now=datetime(2025,3,23,1,tzinfo=VN)
    candidate,report,old=demo_run(); prepared=prepare_dataset(req)
    row=next(r for r in prepared.observations if r.business_date==date(2025,3,10) and _eligible(r))
    item={'id':str(uuid5(NAMESPACE_URL,'wavehouse-r55-fixture')),'branchId':str(row.branch_id),'businessDate':row.business_date.isoformat(),'shift':row.shift.value,
          'snapshot':{'provenance':'CLIENT_ADVISORY_UNVERIFIED','trainingEligible':False,'rows':[{'ingredientId':str(row.ingredient_id),'unit':row.unit.value,'forecast':'100'}]},
          'outcome':{'provenance':'MANUAL_UNVERIFIED','trainingEligible':False,'rows':[{'ingredientId':str(row.ingredient_id),'unit':row.unit.value,'actual':str(row.theoretical_demand)}]}}
    audit=reconcile([{'items':[item]}],prepared,req,candidate,report,now)
    if audit['counts'].get('linked_training_labels')!=1: raise RuntimeError('Fixture linkage failed')
    write_new(out,candidate,report,old)
    oldpath=out/'demo-old-registry.json'; newpath=out/'candidate-registry.json'
    before={p.name:sha256(p.read_bytes()).hexdigest() for p in (oldpath,newpath)}
    payload=ForecastRequest(branch_id=row.branch_id,business_date=date(2025,3,24),shift=row.shift,ingredients=req.ingredients,historical_observations=prepared.observations)
    forecasts={name:isolated_forecast(path,payload) for name,path in [('old',oldpath),('candidate',newpath),('rollback',oldpath)]}
    for name,data in forecasts.items():
        expected=(candidate if name=='candidate' else old).models[0].model_version
        pred=data['predictions'][0]
        if pred['status']!='AVAILABLE' or pred['modelVersion']!=expected: raise RuntimeError('Model inference mismatch '+name)
    if forecasts['old']['predictions']!=forecasts['rollback']['predictions']: raise RuntimeError('Rollback prediction mismatch')
    if before!={p.name:sha256(p.read_bytes()).hexdigest() for p in (oldpath,newpath)}: raise RuntimeError('Artifact mutated')
    result={'schemaVersion':'R55_A_V1','data_kind':'SYNTHETIC_DEMO_ONLY','reconciliation':audit,'evaluation':report,'isolated_api':{'auth':'PASS','candidate':'PASS','rollback':'PASS','old_version':old.models[0].model_version,'candidate_version':candidate.models[0].model_version,'artifact_hashes':before,'forecasts':forecasts},'active_model_changed':False,'production_ready':False}
    (out/'cycle-report.json').write_text(json.dumps(result,ensure_ascii=False,indent=2,allow_nan=False),encoding='utf-8')
    return result


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--demo',action='store_true'); p.add_argument('--export',type=Path); p.add_argument('--feedback',type=Path,action='append',default=[])
    p.add_argument('--old-registry',type=Path); p.add_argument('--old-kind',choices=['AUTHORIZED_AI1_EXPORT','SYNTHETIC_DEMO_ONLY','UNKNOWN']); p.add_argument('--data-kind',choices=['AUTHORIZED_AI1_EXPORT','SYNTHETIC_DEMO_ONLY']); p.add_argument('--output',type=Path,required=True)
    a=p.parse_args()
    if a.demo:
        if a.export or a.feedback or a.old_registry or a.old_kind or a.data_kind: p.error('Demo cannot use inputs')
        demo_cycle(a.output)
        print('R55_SYNTHETIC_LINKAGE=PASS\nR55_AI3_AUTH_INFERENCE_ROLLBACK=PASS')
    else:
        if not a.export or not a.feedback or not a.data_kind or bool(a.old_registry)!=bool(a.old_kind): p.error('Supply export, feedback, data kind; old registry requires old kind')
        doc,digest=read_json(a.export); req=request_from_document(doc); now=datetime.now(timezone.utc)
        old=None; old_hash=None
        if a.old_registry:
            raw,old_hash=read_json(a.old_registry); old=registry_from_document(raw)
        candidate,report,prepared=train_candidate(req,now,old,comparable=bool(old and a.old_kind==a.data_kind))
        inputs=[read_json(f) for f in a.feedback]
        audit=reconcile([x[0] for x in inputs],prepared,req,candidate,report,now)
        report.update(data_kind=a.data_kind,old_kind=a.old_kind,export_sha256=digest,old_registry_sha256=old_hash,feedback_sha256=[x[1] for x in inputs],provenance_notice='Operator supplied export; not cryptographically verified')
        write_new(a.output,candidate,report)
        result={'schemaVersion':'R55_A_V1','data_kind':a.data_kind,'reconciliation':audit,'evaluation':report,'isolated_api':'NOT_RUN','active_model_changed':False,'production_ready':False}
        (a.output/'cycle-report.json').write_text(json.dumps(result,ensure_ascii=False,indent=2,allow_nan=False),encoding='utf-8')
        print('R55_OFFLINE_RECONCILIATION=PASS')
    print('REPORT='+str(a.output/'cycle-report.json'))
    print('ACTIVE_MODEL_CHANGED=NO\nDATABASE_CHANGES=NONE')

if __name__=='__main__': main()
