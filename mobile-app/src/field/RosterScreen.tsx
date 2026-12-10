import { ScheduleAudit } from './ScheduleAudit.tsx';
import { useCallback, useState, useSyncExternalStore } from 'react';
import { getAuthSnapshot, subscribeAuth } from '../auth/session.ts';
import { OperationsRosterScreen } from './OperationsRosterScreen.tsx';
import { fieldApi } from './field.api.ts';
import type { WorkShift } from './field.types.ts';
import { FieldFormNotice, FieldFormReview, FieldFormToggle } from './FieldForm.ts';
import { FieldEmptyRecords, FieldListHeading } from './FieldRecordUI.tsx';
import { Action, Copy, FieldInput, Header, LoadControl, Page, Panel, Selection, StateNotice,
  Status, Warning, businessToday, formatShift, shifts, useFieldRead, useSafeMutation } from './field.ui.tsx';

const endOfWeek=(day:string)=>new Date(Date.parse(`${monday(day)}T00:00:00Z`)+6*86400000).toISOString().slice(0,10);
const monday=(day:string)=>{const date=new Date(`${day}T00:00:00Z`);if(!Number.isFinite(+date))return '';return new Date(+date-((date.getUTCDay()+6)%7)*86400000).toISOString().slice(0,10);};
export function RosterScreen(){
  const {user}=useSyncExternalStore(subscribeAuth,getAuthSnapshot,getAuthSnapshot);
  const [operations,setOperations]=useState(false);
  const chain=user?.role==='ADMIN'||(user?.role==='BRANCH_MANAGER'&&user.workKind==='GENERAL_MANAGER');
  if(chain&&operations)return <OperationsRosterScreen onBack={()=>setOperations(false)}/>;
  return <SalesRosterScreen onOperations={chain?()=>setOperations(true):undefined}/>;
}
function SalesRosterScreen({onOperations}:{onOperations?:()=>void}){
  const {user}=useSyncExternalStore(subscribeAuth,getAuthSnapshot,getAuthSnapshot);
  const [day,setDay]=useState(businessToday());const [date,setDate]=useState(businessToday());
  const [areaId,setAreaId]=useState(user?.areaId??'');
  const [shift,setShift]=useState<WorkShift>('MORNING');
  const [worker,setWorker]=useState('');const [branch,setBranch]=useState('');const [confirm,setConfirm]=useState(false);
  const [publishConfirm,setPublishConfirm]=useState(false);
  const [amendId,setAmendId]=useState<string|null>(null);
  const [replacement,setReplacement]=useState('');const [reason,setReason]=useState('');
  const [cancelId,setCancelId]=useState<string|null>(null);
  const areas=useFieldRead(useCallback((signal:AbortSignal)=>fieldApi.areas(signal),[]));
  const roster=useFieldRead(useCallback(async(signal:AbortSignal)=>{
    if(!areaId)return {users:[],branches:[],availability:[],assignments:[],plans:[]};
    const [users,branches,availability,assignments,plans]=await Promise.all([
      fieldApi.areaUsers(areaId,signal),fieldApi.areaBranches(areaId,signal),fieldApi.availability(day,day,signal,areaId),
      fieldApi.assignments(monday(day),endOfWeek(day),areaId,signal),fieldApi.schedulePlans(areaId,monday(day),signal),
    ]);
    return {users,branches,availability,assignments,plans};
  },[areaId,day]));
  const mutation=useSafeMutation();
  if(user?.role==='STAFF')return <Page title="Chỉ dành cho quản lý"><Warning>Nhân viên xem lịch của mình tại trang Ca làm.</Warning></Page>;
  const available=roster.value?.users.filter(u=>u.role==='STAFF'&&(u.workKind==='SALES'||u.workKind==='STORE')
    &&roster.value?.availability.some(a=>a.userId===u.id&&a.shift===shift&&a.available))??[];
  const weekAssignments=roster.value?.assignments??[];
  const assignments=weekAssignments.filter(a=>a.businessDate.slice(0,10)===day);
  const target=roster.value?.branches.find(b=>b.id===branch);
  const plan=roster.value?.plans.find(p=>p.branchId===branch&&p.businessDate.slice(0,10)===day&&p.shift===shift);
  const eligible=available.filter(u=>target?.siteKind==='COUNTER'?u.workKind==='SALES':target?.siteKind==='STORE'&&u.workKind==='STORE'&&u.branchId===branch);
  return <Page title="Phân công ca trong khu" lead="Chọn nhân viên đã đăng ký rảnh. Backend kiểm tra trùng ca và phạm vi khu vực trước khi lưu.">
    {onOperations?<Action secondary label="Lập lịch vận hành" disabled={mutation.busy} onPress={onOperations}/>:null}
    <Panel><Header>Khu vực phụ trách</Header>
      {areas.value?.filter(a=>a.isActive!==false).map(a=><Action key={a.id} secondary={areaId!==a.id}
        label={`${areaId===a.id?'✓ ':''}${a.name}`} onPress={()=>{setAmendId(null);setReplacement('');setReason('');setPublishConfirm(false);setAreaId(a.id);setWorker('');setBranch('');setConfirm(false);}}/>)}
      <LoadControl loading={areas.loading} error={areas.error} onRefresh={()=>{void areas.refresh();}}/>
      <FieldInput label="Ngày ca (YYYY-MM-DD)" value={date} onChangeText={setDate}/>
      <Action label="Xem lịch ngày" disabled={!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(`${date}T00:00:00Z`))||new Date(`${date}T00:00:00Z`).toISOString().slice(0,10)!==date} onPress={()=>{
        setAmendId(null);setReplacement('');setReason('');setPublishConfirm(false);setDay(date);setWorker('');setBranch('');setConfirm(false);
      }}/>
      <Header>Ca muốn xếp</Header><Selection options={shifts} value={shift} onChange={v=>{setAmendId(null);setReplacement('');setReason('');setShift(v);setWorker('');setConfirm(false);}}/>
    </Panel>
    <FieldListHeading title="Ca đã phân công" count={roster.value ? assignments.filter(a=>a.shift===shift).length : undefined} unit="ca"/>
    {assignments.filter(a=>a.shift===shift).map(a=><Panel key={a.id}><ScheduleAudit key={`${a.id}/${a.version}`} id={a.id}/>
      <Header>{a.user?.displayName??'Nhân viên'}</Header>
      <Copy>{a.branch?.name??'Quầy'} · {formatShift(a.shift)}</Copy><Status>{a.status==='DRAFT'?'Nháp':a.status==='SCHEDULED'?'Chính thức':'Đã hủy'}</Status>
      {a.status==='SCHEDULED'&&day>businessToday()?<>
        <Action secondary label="Điều chỉnh người thực hiện" disabled={mutation.busy||roster.loading||!!mutation.error} onPress={()=>{setAmendId(a.id);setReplacement('');setReason('');}}/>
        {amendId===a.id?<>
          <Copy small>Chỉ thay người cho đúng ca đã công bố; Backend sẽ xác minh lại các ràng buộc và ghi audit.</Copy>
          {available.filter(u=>u.id!==a.userId&&!assignments.some(row=>row.userId===u.id&&row.shift===a.shift&&row.status!=='CANCELLED')&&(a.branch?.siteKind==='COUNTER'?u.workKind==='SALES':a.branch?.siteKind==='STORE'&&u.workKind==='STORE'&&u.branchId===a.branchId)).map(u=><Action key={u.id} secondary={replacement!==u.id} label={u.displayName} disabled={mutation.busy} onPress={()=>setReplacement(u.id)}/>)}
          <FieldInput label="Lý do điều chỉnh (8–500 ký tự)" value={reason} onChangeText={setReason} multiline/>
          <Action label="Xác nhận thay người" disabled={!replacement||reason.trim().length<8||reason.trim().length>500||mutation.busy||roster.loading||!!mutation.error} onPress={()=>{void mutation.execute(()=>fieldApi.amendAssignment(a.id,{expectedVersion:a.version,replacementUserId:replacement,reason:reason.trim()}),()=>{setAmendId(null);setReplacement('');setReason('');void roster.refresh();});}}/>
          <Action secondary label="Đóng điều chỉnh" disabled={mutation.busy} onPress={()=>{setAmendId(null);setReplacement('');setReason('');}}/>
        </>:null}
      </>:null}
      {a.status==='DRAFT'?<>
        <Action secondary label="Xem yêu cầu hủy phân công" onPress={()=>setCancelId(a.id)}/>
        {cancelId===a.id?<>
          <FieldFormReview title="Rà soát hủy ca" items={[
            {label:'Nhân viên',value:a.user?.displayName??'—'},
            {label:'Quầy',value:a.branch?.name??'—'},
            {label:'Ngày',value:day},
            {label:'Ca',value:formatShift(a.shift)},
          ]}/>
          <FieldFormNotice tone="warning" message="Chỉ hủy ca nháp. Lịch chính thức cần quy trình điều chỉnh riêng."/>
          <Action disabled={mutation.busy} label={mutation.busy?'Đang xử lý...':'XÁC NHẬN HỦY CA'} onPress={()=>{
            void mutation.execute(()=>fieldApi.changeAssignment(a.id,a.version,{status:'CANCELLED'}),()=>{
              setCancelId(null);void roster.refresh();
            });
          }}/>
          <Action secondary label="Giữ nguyên ca" onPress={()=>setCancelId(null)}/>
        </>:null}
      </>:null}
    </Panel>)}
    <LoadControl loading={roster.loading} error={roster.error} onRefresh={()=>{setAmendId(null);setReplacement('');setReason('');mutation.reset();void roster.refresh();}}/>
    {roster.value!==null&&!assignments.some(a=>a.shift===shift)?<FieldEmptyRecords title="Chưa có phân công trong ca này"/>:null}
    <Header>Xếp ca mới</Header>
    <Panel>
      <FieldFormNotice tone="warning" message="Người bán phải tự xác nhận rảnh trước. Backend sẽ kiểm tra trùng ca và phạm vi khu vực."/>
      <Header>Nhân viên đã đăng ký rảnh</Header>
      {eligible.map(u=><Action key={u.id} secondary={worker!==u.id} label={`${worker===u.id?'✓ ':''}${u.displayName}`}
        onPress={()=>{setWorker(u.id);setConfirm(false);}}/>)}
      {!eligible.length?<Copy>Không có nhân viên rảnh trong ca này.</Copy>:null}
      <Header>Quầy trong khu vực</Header>
      {roster.value?.branches.filter(b=>b.isActive!==false&&(b.siteKind==='COUNTER'||b.siteKind==='STORE')).map(b=><Action key={b.id}
        secondary={branch!==b.id} label={`${branch===b.id?'✓ ':''}${b.name}`} onPress={()=>{setBranch(b.id);setWorker('');setConfirm(false);}}/>)}
      <Copy>Ca: {plan?.status==='DRAFT'?'Đang lập nháp':plan?.status==='PUBLISHED'?'Đã công bố':'Chưa mở'}</Copy>
      <Action label="Mở ca nháp" disabled={!branch||mutation.busy||roster.loading||plan?.status==='DRAFT'||plan?.status==='PUBLISHED'} onPress={()=>{void mutation.execute(()=>fieldApi.openScheduleSlot(branch,day,shift),()=>{void roster.refresh();});}}/>
      <FieldFormReview title="Rà soát trước khi phân ca" items={[
        {label:'Ngày',value:day},
        {label:'Ca',value:formatShift(shift)},
        {label:'Nhân viên',value:roster.value?.users.find(u=>u.id===worker)?.displayName??'Chưa chọn'},
        {label:'Quầy',value:roster.value?.branches.find(b=>b.id===branch)?.name??'Chưa chọn'},
      ]}/>
      <FieldFormToggle label="Tôi đã đối chiếu nhân viên và quầy" value={confirm}
        onChange={setConfirm} disabled={!worker||!branch||mutation.busy}/>
      <Action label={mutation.busy?'Đang lưu...':'LƯU PHÂN CÔNG NHÁP'}
        disabled={!worker||!branch||!confirm||mutation.busy||roster.loading||plan?.status!=='DRAFT'||!eligible.some(u=>u.id===worker)} onPress={()=>{void mutation.execute(()=>fieldApi.createAssignment({
          userId:worker,branchId:branch,businessDate:day,shift,
        }),()=>{setWorker('');setConfirm(false);void roster.refresh();});}}/>
      {mutation.error?<StateNotice error={mutation.error}/>:null}
    </Panel>
    <Panel><Header>Công bố tuần {monday(day)}</Header><Copy>Máy chủ kiểm tra toàn bộ ca nháp của khu vực, kể cả ca không có nhân viên. Lịch đã công bố chỉ đọc.</Copy>
      <Copy>Số ca nháp: {roster.value?.plans.filter(p=>p.status==='DRAFT').length??0}</Copy>
      {roster.value?.plans.filter(p=>p.status==='DRAFT').map(p=>{const count=weekAssignments.filter(a=>a.status==='DRAFT'&&a.branchId===p.branchId&&a.shift===p.shift&&a.businessDate.slice(0,10)===p.businessDate.slice(0,10)).length;return <Copy key={p.id}>{p.businessDate.slice(0,10)} · {formatShift(p.shift)} · {p.branch.name}: {count}{p.branch.siteKind==='COUNTER'?'/3':''} người {count===0?'— thiếu người':''}</Copy>;})}
      <FieldFormToggle label="Tôi đã rà soát lịch cả tuần" value={publishConfirm} onChange={setPublishConfirm} disabled={mutation.busy||roster.loading}/>
      <Action label="Công bố lịch tuần" disabled={!publishConfirm||!areaId||mutation.busy||roster.loading||!roster.value?.plans.some(p=>p.status==='DRAFT')} onPress={()=>{void mutation.execute(()=>fieldApi.publishSchedule(areaId,monday(day)),()=>{setPublishConfirm(false);void roster.refresh();});}}/>
    </Panel>
  </Page>;
}
