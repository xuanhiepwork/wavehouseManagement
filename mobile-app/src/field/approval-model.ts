import type { MobileUser } from '../auth/session.ts';

export type ReviewDecision = 'POSTED' | 'REJECTED';
export type Classification = 'SHORTAGE' | 'DAMAGED' | 'COUNT_ERROR' | 'OTHER';
export type IngredientLine = { ingredientId:string; ingredient:{code:string;name:string;unit:string}; quantity:string };
export type ReviewEvent = { action:string; note:string|null; createdAt:string; actor:{displayName:string} };
export type ReviewRecord = { id:string; status:string; createdById:string; createdBy:{displayName:string}; evidence:string;
  reviewedBy:{displayName:string}|null; reviewNote:string|null; createdAt:string; lines:IngredientLine[]; events:ReviewEvent[] };
export type WriteOffRecord = ReviewRecord & { reason:string; branch:{name:string;code:string}|null; warehouse:{name:string;code:string}|null };
export type RecoveryRecord = ReviewRecord & { branch:{name:string;code:string}; discrepancy:{stop:{receivedById:string|null;trip:{code:string;businessDate:string}}} };
export type DiscrepancyRecord = { id:string; stopId:string; status:string; classification:string|null; resolutionNote:string|null;
  resolvedBy:{displayName:string}|null; stop:{receivedById:string|null;branch:{name:string};trip:{code:string};note:string|null;
    items:{ingredientId:string;ingredient:{name:string;unit:string;code:string};plannedQuantity:string;receivedQuantity:string|null;damagedQuantity:string|null}[]}; events:ReviewEvent[] };
export type ReconciliationRecord = {id:string;status:string;classification:string|null;branch:{name:string};trip:{code:string};resolutionNote:string|null;
  items:{ingredientId:string;ingredient:{name:string;unit:string;code:string};plannedQuantity:string;receivedQuantity:string;damagedQuantity:string;missingQuantity:string;recoveredQuantity:string;outstandingQuantity:string}[]};
export const classifications:readonly {code:Classification;label:string}[] = [
  {code:'SHORTAGE',label:'Thiếu hàng'},{code:'DAMAGED',label:'Hư hỏng'},{code:'COUNT_ERROR',label:'Sai kiểm đếm'},{code:'OTHER',label:'Khác'},
];
const reasons:Record<string,string> = {EXPIRED:'Hết hạn',DAMAGED:'Hư hỏng',SPOILAGE:'Hao hụt chế biến/bảo quản',LOSS:'Mất mát',COUNT_VARIANCE:'Thiếu sau kiểm kê'};
export function classificationLabel(value:string|null){return classifications.find(x=>x.code===value)?.label??(value||'Chưa phân loại');}
export function writeOffReason(value:string){return reasons[value]??value;}
export function canSeeReconciliation(user:MobileUser|null){return !!user&&(user.role==='ADMIN'||(user.role==='BRANCH_MANAGER'&&(user.workKind==='GENERAL_MANAGER'?user.areaId===null&&user.branchId===null:!!user.areaId)));}
export function canSeeWriteOffs(user:MobileUser|null){return canSeeReconciliation(user)||!!user&&(user.role==='STAFF'&&user.workKind==='KITCHEN_DELIVERY');}
export function canReviewStock(user:MobileUser|null, record:Pick<ReviewRecord,'status'|'createdById'>, receivedById?:string|null){
  return !!user&&(user.role==='ADMIN'||(user.role==='BRANCH_MANAGER'&&user.workKind==='GENERAL_MANAGER'&&user.areaId===null&&user.branchId===null))
    &&record.status==='SUBMITTED'&&record.createdById!==user.id&&receivedById!==user.id;
}
export function canResolveDiscrepancy(user:MobileUser|null, record:DiscrepancyRecord){return !!user&&canSeeReconciliation(user)&&record.status==='OPEN'&&record.stop.receivedById!==user.id;}
export function validExplanation(value:string){const length=value.trim().length;return length>=10&&length<=500;}
export function validBusinessDay(value:string){if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;const d=new Date(`${value}T00:00:00.000Z`);return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===value;}
