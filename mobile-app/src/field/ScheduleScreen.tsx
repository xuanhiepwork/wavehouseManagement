import { useCallback, useState, useSyncExternalStore } from 'react';
import { getAuthSnapshot, subscribeAuth } from '../auth/session.ts';
import { fieldApi } from './field.api.ts';
import type { WorkShift } from './field.types.ts';
import { FieldFormNotice, FieldFormSection } from './FieldForm.ts';
import { FieldEmptyRecords, FieldListHeading } from './FieldRecordUI.tsx';
import { Action, Copy, FieldInput, Header, LoadControl, Page, Panel, StateNotice,
  Warning, businessToday, formatShift, shifts, useFieldRead, useSafeMutation } from './field.ui.tsx';
const validDay=(value:string)=>/^\d{4}-\d{2}-\d{2}$/.test(value)&&!Number.isNaN(Date.parse(`${value}T00:00:00Z`))
  &&new Date(`${value}T00:00:00Z`).toISOString().slice(0,10)===value;
export function ScheduleScreen() {
  const {user}=useSyncExternalStore(subscribeAuth,getAuthSnapshot,getAuthSnapshot);
  const [date,setDate]=useState(businessToday());
  const [draft,setDraft]=useState<{ source: object; slots: string[] } | null>(null);
  const [selectedDay,setSelectedDay]=useState(businessToday());
  const [selectedArea,setSelectedArea]=useState(user?.areaId??'');
  const allAreas = user?.role === 'ADMIN' || user?.workKind === 'GENERAL_MANAGER';
  const areas=useFieldRead(useCallback((signal:AbortSignal)=>allAreas?fieldApi.areas(signal):Promise.resolve([]),[allAreas]));
  const isSales=user?.role==='STAFF'&&((user.workKind==='SALES'&&!!user.areaId)||(user.workKind==='STORE'&&!!user.branchId));
  const isOperations=user?.role==='STAFF'&&user.workKind==='KITCHEN_DELIVERY';
  const [showOperations,setShowOperations]=useState(false);
  const operationsView=isOperations||(allAreas&&showOperations);
  const canRegister=isSales||isOperations;
  const registration=useFieldRead(useCallback(async(signal:AbortSignal)=>{
    if(!canRegister)return null;
    const window=await fieldApi.registrationWindow(signal);
    const entries=await fieldApi.availability(window.weekStart,window.weekEnd,signal);
    return {window,entries};
  },[canRegister]));
  const source=registration.value;
  const slots=source && draft?.source===source ? draft.slots : (source?.entries.filter(item=>item.available).map(item=>`${item.businessDate.slice(0,10)}:${item.shift}`) ?? []);
  const toggleSlot=(key:string)=>{if(!source)return;setDraft(previous=>{const current=previous?.source===source?previous.slots:slots;return {source,slots:current.includes(key)?current.filter(item=>item!==key):[...current,key]};});};
  const query=useFieldRead(useCallback(async(signal:AbortSignal)=>{
    if(!validDay(selectedDay))throw Error('Ngày cần đúng YYYY-MM-DD.');
    if(operationsView)return {assignments:[],operations:await fieldApi.operationAssignments(selectedDay,selectedDay,signal)};
    if(allAreas&&!selectedArea)return {assignments:[],operations:[]};
    const assignments=await fieldApi.assignments(selectedDay,selectedDay,allAreas?selectedArea:user?.areaId??undefined,signal);
    return {assignments,operations:[]};
  },[selectedDay,allAreas,user?.areaId,selectedArea,operationsView]));
  const mutation=useSafeMutation();
  return <Page title={isOperations?'Lịch vận hành của tôi':isSales?'Lịch làm việc của tôi':'Tra cứu lịch phân công'} lead={isOperations?'Nhiệm vụ Bếp, Kho, Giao hàng theo lịch đã công bố.':'Hiển thị đúng điểm bán, ngày và ca trên máy chủ. Lưu lịch rảnh chỉ cho chính tài khoản nhân viên.'}>
    {allAreas?<Panel><Action label={operationsView?'Chuyển sang lịch bán hàng':'Chuyển sang lịch vận hành'} onPress={()=>setShowOperations(v=>!v)}/></Panel>:null}
    {allAreas&&!operationsView?<Panel>
      <Header>Chọn khu vực xem lịch</Header>
      {areas.value?.map(area=><Action key={area.id} secondary={selectedArea!==area.id}
        label={`${selectedArea===area.id?'✓ ':''}${area.name}`} onPress={()=>setSelectedArea(area.id)}/>)}
      <LoadControl loading={areas.loading} error={areas.error} onRefresh={()=>{void areas.refresh();}}/>
    </Panel>:null}
    <Panel>
      <FieldInput label="Ngày (YYYY-MM-DD)" value={date} onChangeText={setDate} placeholder="2026-11-26"/>
      <Action label="Xem ngày đã chọn" disabled={!validDay(date)} onPress={()=>setSelectedDay(date)}/>
    </Panel>
    <FieldListHeading title={`Phân công ngày ${selectedDay}`} count={operationsView?query.value?.operations.length:query.value?.assignments.length} unit="ca"/>
    {query.value?.assignments.map(a=><Panel key={a.id}>
      <Header>{a.branch?.name??'Quầy'}</Header>
      <Copy>{formatShift(a.shift)} · {a.status==='SCHEDULED'?'Chính thức':a.status==='DRAFT'?'Nháp':'Đã hủy'}</Copy>
      <Copy small>Nhân viên: {a.user?.displayName??'—'}</Copy>
    </Panel>)}
    {query.value?.operations.map(a=><Panel key={a.id}><Header>{a.user.displayName}</Header><Copy>{formatShift(a.shift)} · {a.status==='SCHEDULED'?'Chính thức':a.status==='DRAFT'?'Nháp':'Đã hủy'}</Copy><Copy>Nhiệm vụ: {a.tasks.map(t=>({KITCHEN:'Bếp',WAREHOUSE:'Kho',DELIVERY:'Giao hàng'}[t])).join(', ')}</Copy></Panel>)}
    {query.value!==null&&query.value.assignments.length===0&&query.value.operations.length===0?<FieldEmptyRecords title="Chưa có lịch phân công" description="Không có ca được phân công trong ngày và phạm vi đã chọn."/>:null}
    <LoadControl loading={query.loading} error={query.error} onRefresh={()=>{void query.refresh();}}/>
    {canRegister?<>
      <Header>Đăng ký lịch rảnh tuần tiếp theo</Header>
      <FieldFormSection title="Đăng ký theo tuần" description="Chỉ đăng ký vào thứ 5, tối thiểu 4 buổi. Đây chưa phải lịch phân công chính thức.">
        <LoadControl loading={registration.loading} error={registration.error} onRefresh={()=>{setDraft(null);void registration.refresh();}}/>
        {registration.value?<>
          <Copy>{registration.value.window.weekStart} – {registration.value.window.weekEnd}</Copy>
          {!registration.value.window.open?<FieldFormNotice tone="warning" message="Hiện chưa mở đăng ký."/>:null}
          {Array.from({length:7},(_,i)=>new Date(Date.parse(`${registration.value!.window.weekStart}T00:00:00Z`)+i*86400000).toISOString().slice(0,10)).map(day=><Panel key={day}>
            <Header>{day}</Header>
            {shifts.map(s=>{const key=`${day}:${s.code}`;const selected=slots.includes(key);return <Action key={key} secondary={!selected} label={`${selected?'✓ ':''}${s.label}`} disabled={!registration.value?.window.open||mutation.busy||registration.loading} onPress={()=>toggleSlot(key)}/>;})}
          </Panel>)}
          <Copy>Đã chọn {slots.length}/4 buổi tối thiểu.</Copy>
          <Action label={mutation.busy?'Đang ghi nhận...':'Gửi đăng ký tuần'} disabled={!registration.value.window.open||slots.length<4||mutation.busy||registration.loading} onPress={()=>{const window=registration.value?.window;if(!window)return;void mutation.execute(()=>fieldApi.setWeeklyAvailability(window.weekStart,slots.map(slot=>({businessDate:slot.slice(0,10),shift:slot.slice(11) as WorkShift}))),()=>{setDraft(null);void registration.refresh();void query.refresh();});}}/>
        </>:null}
        {mutation.error?<StateNotice error={mutation.error}/>:null}
      </FieldFormSection>
    </>:<Warning>Phân công ca mới/đổi ca cần đối chiếu nhân sự và lịch rảnh. Màn hình này hiện ưu tiên tra cứu; không thay đổi ca hàng loạt ngoài hiện trường.</Warning>}
    <Copy small>Chỉ những lịch do máy chủ xác nhận mới có hiệu lực. Đừng coi trạng thái trên điện thoại là bằng chứng hoàn tất khi mạng yếu.</Copy>
  </Page>;
}
