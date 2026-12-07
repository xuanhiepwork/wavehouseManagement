import { useCallback, useRef, useState, useSyncExternalStore } from 'react';
import { getAuthSnapshot, subscribeAuth, type MobileUser } from '../auth/session.ts';
import { approvalApi } from './field.api.ts';
import { Action, Copy, FieldInput, Header, LoadControl, Page, Panel, Selection, StateNotice, Status, Warning, businessToday, useFieldRead, useSafeMutation } from './field.ui.tsx';
import { EvidenceContextCard } from './EvidenceContextCard.tsx';
import { canResolveDiscrepancy, canReviewStock, canSeeReconciliation, canSeeWriteOffs, classificationLabel, classifications, validBusinessDay, validExplanation, writeOffReason, type Classification, type DiscrepancyRecord, type ReviewDecision, type ReviewEvent, type ReviewRecord } from './approval-model.ts';

function EventHistory({events}:{events:ReviewEvent[]}) {
  return <><Header>Lịch sử xử lý</Header>{events.length===0?<Copy small>Chưa có sự kiện.</Copy>:events.map((event,i)=><Copy key={`${event.createdAt}/${i}`} small>{event.createdAt.slice(0,10)} · {event.actor.displayName} · {event.action==='RESOLVED'?'Đã kết luận':event.action==='SUBMITTED'?'Đã gửi':event.action==='POSTED'?'Đã ghi sổ':event.action==='REJECTED'?'Đã từ chối':event.action}{event.note?` — ${event.note}`:''}</Copy>)}</>;
}
function ReviewControls({record,eligible,postLabel,execute,onRefresh}:{record:ReviewRecord;eligible:boolean;postLabel:string;execute:(decision:ReviewDecision,note:string)=>Promise<unknown>;onRefresh:()=>void}) {
  const [decision,setDecision]=useState<ReviewDecision|null>(null);
  const [note,setNote]=useState('');
  const mutation=useSafeMutation();
  // Lock after any attempted write; only a fresh server read can remount this record.
  const attemptedLock=useRef(false);const [attempted,setAttempted]=useState(false);
  if(!eligible)return null;
  return <>
    <Warning>Không tự duyệt chứng từ. Kiểm tra từng nguyên liệu và giải trình trước khi quyết định; không gửi lại khi chưa xác định kết quả.</Warning>
    <Action label={postLabel} disabled={mutation.busy||attempted} onPress={()=>{setDecision('POSTED');setNote('');}}/>
    <Action secondary label="Từ chối chứng từ" disabled={mutation.busy||attempted} onPress={()=>{setDecision('REJECTED');setNote('');}}/>
    {decision?<>
      <FieldInput label="Giải trình (10–500 ký tự)" value={note} onChangeText={value=>{if(!mutation.busy&&!attemptedLock.current)setNote(value);}} multiline/>
      <Action label={mutation.busy?'Đang xử lý...':decision==='POSTED'?'XÁC NHẬN GHI SỔ':'XÁC NHẬN TỪ CHỐI'} disabled={mutation.busy||attempted||!validExplanation(note)} onPress={()=>{
        if(attemptedLock.current||!validExplanation(note))return;
        attemptedLock.current=true;setAttempted(true);void mutation.execute(()=>execute(decision,note),()=>{setDecision(null);onRefresh();});
      }}/>
      <Action secondary label="Hủy xác nhận" disabled={mutation.busy||attempted} onPress={()=>setDecision(null)}/>
    </>:null}
    {mutation.error?<><StateNotice error={mutation.error}/><Warning>Hãy tải lại và đối chiếu trạng thái trên máy chủ trước khi thực hiện thao tác khác.</Warning><Action secondary label="Tải lại chứng từ" onPress={onRefresh}/></>:null}
    <Copy small>Mã chứng từ: {record.id}</Copy>
  </>;
}
function ReviewDetails({record}:{record:ReviewRecord}) {
  return <><Status>{record.status}</Status><Copy>Người lập: {record.createdBy.displayName}</Copy><Copy small>{record.createdAt.slice(0,10)} · {record.evidence}</Copy>
    {record.lines.map(line=><Copy key={line.ingredientId}>{line.ingredient.code} · {line.ingredient.name}: {line.quantity} {line.ingredient.unit}</Copy>)}
    {record.reviewedBy?<Copy>Người duyệt: {record.reviewedBy.displayName}</Copy>:null}{record.reviewNote?<Copy>Giải trình: {record.reviewNote}</Copy>:null}<EventHistory events={record.events}/></>;
}
function DiscrepancyCard({record,user,onRefresh}:{record:DiscrepancyRecord;user:MobileUser;onRefresh:()=>void}){
  const [classification,setClassification]=useState<Classification>('SHORTAGE');const [note,setNote]=useState('');const [confirm,setConfirm]=useState(false);
  const mutation=useSafeMutation();const attemptedLock=useRef(false);const [attempted,setAttempted]=useState(false);
  return <Panel><Header>{record.stop.branch.name} · {record.stop.trip.code}</Header><Status>{record.status}</Status>
    <Copy>{classificationLabel(record.classification)}</Copy>{record.stop.note?<Copy small>Ghi chú nhận: {record.stop.note}</Copy>:null}
    {record.stop.items.map(line=><Copy key={line.ingredientId}>{line.ingredient.name} ({line.ingredient.unit}): dự kiến {line.plannedQuantity}, nhận {line.receivedQuantity??'—'}, hỏng {line.damagedQuantity??'—'}</Copy>)}
    <EvidenceContextCard type="stop" id={record.stopId} kind="damage" label="Điểm nhận hàng"/>
    {record.resolutionNote?<Copy>Kết luận: {record.resolutionNote}</Copy>:null}<EventHistory events={record.events}/>
    {canResolveDiscrepancy(user,record)?<>
      <Warning>Kết luận sai lệch chỉ ghi hồ sơ, không tự cộng hoặc trừ tồn kho.</Warning>
      <Selection options={classifications} value={classification} onChange={value=>{if(!mutation.busy&&!attemptedLock.current){setClassification(value);setConfirm(false);}}}/>
      <FieldInput label="Giải trình kết luận (10–500 ký tự)" value={note} onChangeText={value=>{if(!mutation.busy&&!attemptedLock.current){setNote(value);setConfirm(false);}}} multiline/>
      {!confirm?<Action label="Rà soát kết luận" disabled={!validExplanation(note)||mutation.busy||attempted} onPress={()=>setConfirm(true)}/>:<>
        <Copy>Phân loại: {classificationLabel(classification)} · {note.trim()}</Copy>
        <Action label="XÁC NHẬN KẾT LUẬN" disabled={mutation.busy||attempted||!validExplanation(note)} onPress={()=>{if(attemptedLock.current||!validExplanation(note))return;attemptedLock.current=true;setAttempted(true);void mutation.execute(()=>approvalApi.resolve(record.id,classification,note),onRefresh);}}/>
        <Action secondary label="Hủy xác nhận" disabled={mutation.busy||attempted} onPress={()=>setConfirm(false)}/>
      </>}
      {mutation.error?<><StateNotice error={mutation.error}/><Action secondary label="Tải lại để đối chiếu" onPress={onRefresh}/></>:null}
    </>:null}
  </Panel>;
}
function DayRecords({day,user}:{day:string;user:MobileUser}){
  const cases=useFieldRead(useCallback((signal:AbortSignal)=>approvalApi.discrepancies(day,signal),[day]));
  const report=useFieldRead(useCallback((signal:AbortSignal)=>approvalApi.reconciliation(day,signal),[day]));
  const recoveries=useFieldRead(useCallback((signal:AbortSignal)=>approvalApi.recoveries(day,signal),[day]));
  const refresh=()=>{void cases.refresh();void report.refresh();void recoveries.refresh();};
  return <><Header>Hồ sơ sai lệch · {day}</Header>
    {cases.value?.map(record=><DiscrepancyCard key={record.id} record={record} user={user} onRefresh={refresh}/>)}
    {cases.value?.length===0?<Copy>Không có hồ sơ trong ngày.</Copy>:null}
    <LoadControl loading={cases.loading} error={cases.error} onRefresh={refresh}/>
    <Header>Đối soát số lượng</Header><Copy small>Số liệu theo máy chủ; hàng hỏng không được tính là hàng thiếu thu hồi. Danh sách tối đa 150 hồ sơ theo ngày.</Copy>
    {report.value?.map(row=><Panel key={row.id}><Header>{row.branch.name} · {row.trip.code}</Header><Status>{row.status}</Status><Copy>{classificationLabel(row.classification)}</Copy>
      {row.items.map(line=><Copy key={line.ingredientId}>{line.ingredient.name} ({line.ingredient.unit}): dự kiến {line.plannedQuantity}, nhận tốt {line.receivedQuantity}, hỏng {line.damagedQuantity}, thiếu {line.missingQuantity}, đã thu hồi {line.recoveredQuantity}, còn thiếu {line.outstandingQuantity}</Copy>)}
    </Panel>)}{report.value?.length===0?<Copy>Không có dữ liệu đối soát.</Copy>:null}<LoadControl loading={report.loading} error={report.error} onRefresh={refresh}/>
    <Header>Chứng từ thu hồi hàng thiếu</Header><Warning>Lập yêu cầu thu hồi trên Web. Mobile hỗ trợ rà soát, duyệt hoặc từ chối chứng từ hiện có. Duyệt chỉ ghi tăng hàng thiếu đã thu hồi, không cộng lại hàng đã nhận hoặc hàng hỏng.</Warning>
    {recoveries.value?.map(record=><Panel key={record.id}><Header>{record.branch.name} · {record.discrepancy.stop.trip.code}</Header><ReviewDetails record={record}/><ReviewControls record={record} eligible={canReviewStock(user,record,record.discrepancy.stop.receivedById)} postLabel="Rà soát ghi tăng tồn" execute={(decision,note)=>approvalApi.reviewRecovery(record.id,decision,note)} onRefresh={refresh}/></Panel>)}
    {recoveries.value?.length===0?<Copy>Không có chứng từ thu hồi trong ngày.</Copy>:null}<LoadControl loading={recoveries.loading} error={recoveries.error} onRefresh={refresh}/>
  </>;
}
export function ReconciliationScreen(){
  const {user}=useSyncExternalStore(subscribeAuth,getAuthSnapshot,getAuthSnapshot);
  const [date,setDate]=useState(businessToday());const [day,setDay]=useState(businessToday());
  if(!user||!canSeeReconciliation(user))return <Page title="Không có quyền"><Warning>Chỉ quản lý được phân quyền mới xem đối soát giao nhận.</Warning></Page>;
  return <Page compact title="Đối soát giao nhận" lead="G6/G7 · Kết luận sai lệch, kiểm tra hàng thiếu và duyệt thu hồi theo phạm vi máy chủ."><Panel><FieldInput label="Ngày giao (YYYY-MM-DD)" value={date} onChangeText={setDate}/><Action label="Xem ngày" disabled={!validBusinessDay(date)} onPress={()=>setDay(date)}/></Panel><DayRecords key={day} day={day} user={user}/></Page>;
}
function WriteOffRecords({user}:{user:MobileUser}){
  const records=useFieldRead(useCallback((signal:AbortSignal)=>approvalApi.writeOffs(signal),[]));
  const refresh=()=>{void records.refresh();};
  return <><Warning>Chỉ ghi giảm hàng đã nằm trong tồn kho. Không dùng hủy hàng để trừ tiếp hàng thiếu/hỏng chưa từng được cộng vào tồn. Lập yêu cầu mới trên Web.</Warning>
    {records.value?.map(record=><Panel key={record.id}><Header>{record.branch?.name??record.warehouse?.name??'Địa điểm'} · {writeOffReason(record.reason)}</Header><ReviewDetails record={record}/><ReviewControls record={record} eligible={canReviewStock(user,record)} postLabel="Rà soát ghi giảm tồn" execute={(decision,note)=>approvalApi.reviewWriteOff(record.id,decision,note)} onRefresh={refresh}/></Panel>)}
    {records.value?.length===0?<Copy>Không có chứng từ trong phạm vi được cấp.</Copy>:null}<LoadControl loading={records.loading} error={records.error} onRefresh={refresh}/><Copy small>Danh sách tối đa 150 chứng từ gần nhất theo phạm vi máy chủ.</Copy></>;
}
export function WriteOffScreen(){
  const {user}=useSyncExternalStore(subscribeAuth,getAuthSnapshot,getAuthSnapshot);
  if(!user||!canSeeWriteOffs(user))return <Page title="Không có quyền"><Warning>Tài khoản chưa được cấp quyền xem hồ sơ hủy hàng.</Warning></Page>;
  return <Page compact title="Hủy hàng và hao hụt" lead="G8 · Theo dõi chứng từ, giải trình và phê duyệt có kiểm soát."><WriteOffRecords user={user}/></Page>;
}
