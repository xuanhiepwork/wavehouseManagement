import unittest
from datetime import date, datetime
from dataclasses import replace
from uuid import uuid4
from app.ml.r54_retrain import (demo_request, demo_run, train_candidate, audit_feedback,
    request_from_document, VN)
from app.ml.training import registry_from_document
from app.schemas.common import MappingMode
from app.data.preparation import prepare_dataset

NOW = datetime(2025,3,23,1,tzinfo=VN)

class R54Tests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.req = demo_request()
        cls.candidate, cls.report, cls.old = demo_run()

    def test_fixture_same_holdout(self):
        d = self.report['series'][0]
        self.assertEqual((d['old']['from'],d['old']['to'],d['old']['count']),
                         (d['candidate']['from'],d['candidate']['to'],d['candidate']['count']))
        self.assertLess(d['candidate']['wape'], d['old']['wape'])
        self.assertEqual(self.report['recommendation'], 'REVIEW_CANDIDATE')
        self.assertFalse(self.report['active_model_changed'])

    def test_registry_loader(self):
        result = registry_from_document(self.candidate.to_document())
        self.assertEqual(result.models[0].model_version, self.candidate.models[0].model_version)

    def test_no_old(self):
        _, report, _ = train_candidate(self.req, NOW)
        self.assertEqual(report['recommendation'], 'KEEP_EXISTING_ARTIFACT')

    def test_noncomparable(self):
        _, report, _ = train_candidate(self.req, NOW, self.old, comparable=False)
        self.assertEqual(report['series'][0]['decision'], 'NO_COMPARABLE_OLD_MODEL')

    def test_old_after_cutoff(self):
        _, report, _ = train_candidate(self.req, NOW, self.candidate, comparable=True)
        self.assertEqual(report['series'][0]['decision'], 'OLD_MODEL_NOT_PRE_HOLDOUT')
        self.assertEqual(report['recommendation'], 'KEEP_EXISTING_ARTIFACT')

    def test_insufficient(self):
        _, report, _ = train_candidate(self.req, NOW, holdout_start=date(2025,3,20))
        self.assertEqual(report['candidate_series'],0)

    def test_incomplete_and_approximate(self):
        for update in ({'export_complete':False},{'mapping_mode':MappingMode.ALLOW_CURRENT_APPROXIMATION}):
            with self.assertRaises(ValueError):
                train_candidate(self.req.model_copy(update=update), NOW)

    def test_feedback_only_audit(self):
        prepared = prepare_dataset(self.req)
        o = next(r for r in prepared.observations if r.business_date==date(2025,3,20))
        item = {'id':str(uuid4()),'branchId':str(o.branch_id),'businessDate':o.business_date.isoformat(),'shift':o.shift.value,
                'snapshot':{'provenance':'CLIENT_ADVISORY_UNVERIFIED','trainingEligible':False},
                'outcome':{'provenance':'MANUAL_UNVERIFIED','trainingEligible':False,'rows':[{'ingredientId':str(o.ingredient_id),'unit':o.unit.value,'actual':str(o.theoretical_demand)}]}}
        audit = audit_feedback({'items':[item]},prepared,NOW)
        self.assertEqual(audit['matches_theoretical_only'],1)
        self.assertEqual(audit['manual_rows_excluded_from_training'],1)
        item['outcome']['trainingEligible']=True
        with self.assertRaises(ValueError): audit_feedback({'items':[item]},prepared,NOW)

    def test_holdout_not_refitted(self):
        self.assertLess(self.candidate.models[0].last_training_date,self.report['holdout_start'])
        self.assertEqual(self.candidate.models[0].training_count,71)

    def test_feedback_duplicate(self):
        item={'id':str(uuid4()),'outcome':None}
        with self.assertRaises(ValueError): audit_feedback({'items':[item,item]},prepare_dataset(self.req),NOW)

if __name__=='__main__': unittest.main(verbosity=2)
