"""Read-only AI1 export readiness. No physical usage certification or activation."""
from __future__ import annotations
import argparse,json
from collections import Counter
from datetime import datetime,timezone
from pathlib import Path
from app.ml.r54_retrain import read_json,request_from_document,train_candidate,demo_request
from app.ml.dataset import _eligible

def readiness(req, now):
    candidate, report, prepared = train_candidate(req,now)
    if prepared.validation_failed or any(w.severity=='ERROR' for w in prepared.warnings):
        raise ValueError('AI1 preparation failed')
    eligible = [r for r in prepared.observations if _eligible(r) and r.available_at < now]
    return {'schemaVersion':'R55B_READINESS_V1','target':'VERIFIED_HISTORICAL_THEORETICAL',
            'observations':len(prepared.observations),'eligible_observations':len(eligible),
            'warning_counts':dict(Counter(w.code for w in prepared.warnings)),
            'candidate_series':len(candidate.models),'series':report['series'],
            'holdout_start':report['holdout_start'],'status':'CANDIDATE_EVALUATED_OFFLINE' if candidate.models else 'INSUFFICIENT_ELIGIBLE_HISTORY',
            'physical_consumption_verified':False,'active_model_changed':False,'production_ready':False}

def main():
    p=argparse.ArgumentParser(description=__doc__)
    g=p.add_mutually_exclusive_group(required=True);g.add_argument('--export',type=Path);g.add_argument('--demo',action='store_true')
    p.add_argument('--output',required=True,type=Path); a=p.parse_args()
    if a.demo:
        req=demo_request(); now=datetime(2025,3,23,1,tzinfo=timezone.utc); digest=None
    else:
        doc,digest=read_json(a.export);req=request_from_document(doc);now=datetime.now(timezone.utc)
    result=readiness(req,now);result.update(data_kind='SYNTHETIC_DEMO_ONLY' if a.demo else 'OPERATOR_SUPPLIED_AI1_EXPORT_UNVERIFIED_ORIGIN',export_sha256=digest)
    with a.output.open('x',encoding='utf-8') as f: json.dump(result,f,ensure_ascii=False,indent=2,allow_nan=False)
    print('R55B_READINESS='+result['status']);print('ELIGIBLE_OBSERVATIONS='+str(result['eligible_observations']));print('CANDIDATE_SERIES='+str(result['candidate_series']));print('REPORT='+str(a.output));print('ACTIVE_MODEL_CHANGED=NO')
if __name__=='__main__':main()
