import { ScheduleAudit } from './ScheduleAudit.tsx';
import { useCallback, useState } from 'react';
import { fieldApi } from './field.api.ts';
import type { OperationAssignment, WorkShift } from './field.types.ts';
import { Action, Copy, FieldInput, Header, LoadControl, Page, Panel, Selection, StateNotice, Status, businessToday, formatShift, shifts, useFieldRead, useSafeMutation } from './field.ui.tsx';
import { FieldFormToggle } from './FieldForm.ts';
const taskLabels = {KITCHEN:'Bếp',WAREHOUSE:'Kho',DELIVERY:'Giao hàng'} as const;
const taskKeys = Object.keys(taskLabels) as OperationAssignment['tasks'];
function weekOf(day:string) { const d=new Date(`${day}T00:00:00Z`); return new Date(+d-((d.getUTCDay()+6)%7)*86400000).toISOString().slice(0,10); }
function offset(day:string,days:number) { return new Date(Date.parse(`${day}T00:00:00Z`)+days*86400000).toISOString().slice(0,10); }
function validDay(s:string) {return /^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(`${s}T00:00:00Z`))&&new Date(`${s}T00:00:00Z`).toISOString().slice(0,10)===s;}
export function OperationsRosterScreen({onBack}:{onBack:()=>void}) {
  const [day,setDay]=useState(businessToday()); const [input,setInput]=useState(day);
  const [shift,setShift]=useState<WorkShift>('MORNING'); const [worker,setWorker]=useState('');
  const [tasks,setTasks]=useState<OperationAssignment['tasks']>([]);
  const [edit,setEdit]=useState<OperationAssignment|null>(null); const [reason,setReason]=useState('');
  const [confirmed,setConfirmed]=useState(false); const [publish,setPublish]=useState(false);
  const week=weekOf(day);const end=offset(week,6);
  const read=useFieldRead(useCallback(async(signal:AbortSignal)=>{
    const [roster,rows]=await Promise.all([fieldApi.operationRoster(week,signal),fieldApi.operationAssignments(week,end,signal)]);
    return {...roster,rows};
  },[week,end]));
  const mutation=useSafeMutation();const ready=!!read.value&&!read.loading&&!read.error&&!mutation.busy&&!mutation.error;
  const clear=()=>{setEdit(null);setWorker('');setTasks([]);setReason('');setConfirmed(false);setPublish(false);};
  const refresh=()=>{clear();mutation.reset();void read.refresh();};
  const candidates=read.value?.staff.filter(u=>read.value?.availability.some(a=>a.userId===u.id&&a.businessDate.slice(0,10)===day&&a.shift===shift)&&!read.value?.rows.some(row=>row.userId===u.id&&row.businessDate.slice(0,10)===day&&row.shift===shift&&row.id!==edit?.id))??[];
  const isPublished=edit?.status==='SCHEDULED';
  const valid=ready&&day>businessToday()&&tasks.length>0&&confirmed&&(edit?(!isPublished||(reason.trim().length>=8&&reason.trim().length<=500&&(worker===''||candidates.some(u=>u.id===worker)))):candidates.some(u=>u.id===worker));
  const after=()=>{clear();void read.refresh();};
  return <Page title="Lịch vận hành" lead="Lập lịch kho, bếp và giao nhận. Máy chủ xác minh quyền, lịch rảnh và trùng ca.">
    <Action secondary label="Về lịch bán hàng" disabled={mutation.busy} onPress={onBack}/>
    <Panel><FieldInput label="Ngày (YYYY-MM-DD)" value={input} onChangeText={setInput}/>
      <Action label="Xem tuần" disabled={!validDay(input)||mutation.busy} onPress={()=>{clear();setDay(input);mutation.reset();}}/>
      <Copy>Tuần {week} – {end}</Copy><LoadControl loading={read.loading} error={read.error} onRefresh={refresh}/>
      {mutation.error?<><StateNotice error={mutation.error}/><Copy small>Tải lại trước khi thực hiện thao tác khác. Không tự gửi lại yêu cầu ghi.</Copy></>:null}
    </Panel>
    <Header>Lịch trong tuần</Header>
    {read.value?.rows.map(row=><Panel key={row.id}><ScheduleAudit key={`${row.id}/${row.version}`} id={row.id} operations/><Header>{row.user.displayName}</Header><Copy>{row.businessDate.slice(0,10)} · {formatShift(row.shift)}</Copy><Status>{row.status}</Status><Copy>{row.tasks.map(t=>taskLabels[t]).join(' · ')}</Copy>
      {row.businessDate.slice(0,10)>businessToday()&&row.status!=='CANCELLED'?<Action secondary label={row.status==='SCHEDULED'?'Điều chỉnh ca':'Sửa nhiệm vụ'} disabled={!ready} onPress={()=>{clear();setEdit(row);setDay(row.businessDate.slice(0,10));setInput(row.businessDate.slice(0,10));setShift(row.shift);setTasks(row.tasks);}}/>:null}
      {row.businessDate.slice(0,10)>businessToday()&&row.status==='CANCELLED'?<Action secondary label="Chọn khôi phục ca" disabled={!ready} onPress={()=>{clear();setEdit(row);setDay(row.businessDate.slice(0,10));setInput(row.businessDate.slice(0,10));setShift(row.shift);setTasks(row.tasks);}}/>:null}
    </Panel>)}
    {read.value?.rows.length===0?<Copy>Chưa có lịch trong tuần.</Copy>:null}
    <Panel><Header>{edit?`Điều chỉnh: ${edit.user.displayName}`:'Tạo phân công nháp'}</Header>
      <Copy>Ngày {day}</Copy>
      {!edit?<Selection options={shifts} value={shift} onChange={v=>{setShift(v);setWorker('');setConfirmed(false);}}/>:<Copy>{formatShift(shift)}</Copy>}
      {!edit||isPublished?<><Header>{edit?'Người thay thế (không bắt buộc)':'Nhân viên đã đăng ký rảnh'}</Header>
      {isPublished?<Action secondary={worker!==''} label="Giữ nguyên nhân viên" disabled={!ready} onPress={()=>{setWorker('');setConfirmed(false);}}/>:null}
      {candidates.filter(u=>u.id!==edit?.userId).map(u=><Action key={u.id} secondary={worker!==u.id} label={u.displayName} disabled={!ready} onPress={()=>{setWorker(u.id);setConfirmed(false);}}/>)}
      {!candidates.length?<Copy small>Không có người thay thế phù hợp.</Copy>:null}</>:null}
      <Header>Nhiệm vụ</Header>{taskKeys.map(task=><Action key={task} secondary={!tasks.includes(task)} disabled={!ready} label={`${tasks.includes(task)?'✓ ':''}${taskLabels[task]}`} onPress={()=>{setTasks(prev=>prev.includes(task)?prev.filter(t=>t!==task):[...prev,task]);setConfirmed(false);}}/>)}
      {isPublished?<FieldInput label="Lý do điều chỉnh (8–500 ký tự)" value={reason} onChangeText={v=>{setReason(v);setConfirmed(false);}} multiline/>:null}
      <FieldFormToggle label="Tôi đã rà soát nội dung phân công" value={confirmed} onChange={setConfirmed} disabled={!ready}/>
      <Action label={mutation.busy?'Đang xử lý…':edit?.status==='CANCELLED'?'Khôi phục nháp':edit?'Lưu điều chỉnh':'Lưu ca nháp'} disabled={!valid} onPress={()=>{
        if(!valid)return;
        if(edit) { const row=edit;void mutation.execute(()=>isPublished?fieldApi.amendOperationAssignment(row.id,{expectedVersion:row.version,tasks,reason:reason.trim(),...(worker?{replacementUserId:worker}:{})}):fieldApi.changeOperationAssignment(row.id,row.version,{tasks,...(row.status==='CANCELLED'?{status:'DRAFT' as const}:{})}),after); }
        else void mutation.execute(()=>fieldApi.createOperationAssignment({userId:worker,businessDate:day,shift,tasks}),after);
      }}/>
      {edit?.status==='DRAFT'?<Action secondary label="Hủy ca nháp đã chọn" disabled={!ready||!confirmed||day<=businessToday()} onPress={()=>{const row=edit;void mutation.execute(()=>fieldApi.changeOperationAssignment(row.id,row.version,{status:'CANCELLED'}),after);}}/>:null}
      <Action secondary label="Bỏ lựa chọn" disabled={mutation.busy} onPress={clear}/>
    </Panel>
    <Panel><Header>Công bố tuần</Header><Copy>Backend kiểm tra toàn bộ ca nháp. Không công bố khi chưa rà soát.</Copy>
      <FieldFormToggle label="Tôi đã rà soát lịch vận hành tuần này" value={publish} onChange={setPublish} disabled={!ready}/>
      <Action label="Công bố lịch vận hành" disabled={!ready||!publish||!read.value?.rows.some(r=>r.status==='DRAFT')} onPress={()=>{void mutation.execute(()=>fieldApi.publishOperations(week),after);}}/>
    </Panel>
  </Page>;
}
