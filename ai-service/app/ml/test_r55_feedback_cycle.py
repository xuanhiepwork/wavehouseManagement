import unittest
from datetime import date, datetime
from copy import deepcopy
from pathlib import Path
from tempfile import TemporaryDirectory
from uuid import uuid4
from app.ml.r55_feedback_cycle import reconcile, demo_cycle
from app.ml.r54_retrain import demo_request, demo_run, VN
from app.data.preparation import prepare_dataset

class R55Tests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.req=demo_request(); cls.prepared=prepare_dataset(cls.req)
        cls.candidate,cls.report,_=demo_run(); cls.now=datetime(2025,3,23,1,tzinfo=VN)
    def item(self, day=date(2025,3,10)):
        r=next(r for r in self.prepared.observations if r.business_date==day)
        return {'id':str(uuid4()),'branchId':str(r.branch_id),'businessDate':day.isoformat(),'shift':r.shift.value,'snapshot':{'provenance':'CLIENT_ADVISORY_UNVERIFIED','trainingEligible':False,'rows':[{'ingredientId':str(r.ingredient_id),'unit':r.unit.value,'forecast':'100'}]},'outcome':{'provenance':'MANUAL_UNVERIFIED','trainingEligible':False,'rows':[{'ingredientId':str(r.ingredient_id),'unit':r.unit.value,'actual':str(r.theoretical_demand)}]}}
    def run_audit(self,*items):
        return reconcile([{'items':[x]} for x in items],self.prepared,self.req,self.candidate,self.report,self.now)
    def test_link(self):
        a=self.run_audit(self.item()); self.assertEqual(a['counts']['linked_training_labels'],1); self.assertFalse(a['manual_values_used_as_labels']); self.assertFalse(a['physical_consumption_verified'])
    def test_holdout_not_training(self):
        a=self.run_audit(self.item(date(2025,3,20))); self.assertEqual(a['counts']['linked_training_labels'],0)
    def test_manual_difference(self):
        i=self.item(); i['outcome']['rows'][0]['actual']='999'; a=self.run_audit(i); self.assertEqual(a['counts']['DIFFERS_FROM_THEORETICAL'],1); self.assertTrue(a['links'][0]['independentReferenceInCandidateTraining']); self.assertFalse(a['links'][0]['manualTrainingEligible'])
    def test_duplicate_id(self):
        i=self.item(); j=deepcopy(i); j['businessDate']='2025-03-11'
        with self.assertRaises(ValueError): self.run_audit(i,j)
    def test_duplicate_slot(self):
        with self.assertRaises(ValueError): self.run_audit(self.item(),self.item())
    def test_forged_flag(self):
        i=self.item(); i['outcome']['trainingEligible']=True
        with self.assertRaises(ValueError): self.run_audit(i)
    def test_no_reference(self):
        i=self.item(); i['branchId']=str(uuid4()); a=self.run_audit(i); self.assertEqual(a['counts']['NO_VERIFIED_THEORETICAL_REFERENCE'],1); self.assertEqual(a['counts']['linked_training_labels'],0)
    def test_incomplete(self):
        i=self.item(); i['outcome']['rows']=[]
        with self.assertRaises(ValueError): self.run_audit(i)
    def test_future(self):
        i=self.item(); i['businessDate']='2025-03-24'
        with self.assertRaises(ValueError): self.run_audit(i)
    def test_api_cycle(self):
        with TemporaryDirectory() as d:
            a=demo_cycle(Path(d)/'demo'); self.assertEqual(a['isolated_api']['rollback'],'PASS'); self.assertFalse(a['active_model_changed'])

if __name__=='__main__': unittest.main()
