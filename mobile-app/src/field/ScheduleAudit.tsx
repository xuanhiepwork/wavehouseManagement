import { useCallback, useState } from 'react';
import { fieldApi } from './field.api.ts';
import { Action, Copy, Header, LoadControl, Panel, useFieldRead } from './field.ui.tsx';
const actions:Record<string,string>={CREATED:'Đã tạo',CANCELLED:'Đã hủy',UPDATED:'Đã cập nhật',REACTIVATED:'Đã khôi phục',PUBLISHED:'Đã công bố',MOVED:'Đã chuyển ca'};
export function ScheduleAudit({id,operations=false}:{id:string;operations?:boolean}){
  const [open,setOpen]=useState(false);
  return <><Action secondary label={open?'Đóng lịch sử':'Lịch sử phân công'} onPress={()=>setOpen(v=>!v)}/>{open?<AuditDetails id={id} operations={operations}/>:null}</>;
}
function AuditDetails({id,operations}:{id:string;operations:boolean}){
  const read=useFieldRead(useCallback((signal:AbortSignal)=>fieldApi.assignmentHistory(id,operations,signal),[id,operations]));
  return <Panel><Header>Lịch sử phân công</Header>{read.value?.items.map(event=><Copy key={event.id}>{actions[event.action]??event.action} · {new Date(event.createdAt).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})} · {event.actor.displayName}{event.reason?` — ${event.reason}`:''}{event.amendmentId?` · Mã điều chỉnh: ${event.amendmentId}`:''}</Copy>)}
    {read.value?.items.length===0?<Copy>Chưa có sự kiện.</Copy>:null}{read.value?.truncated?<Copy small>Chỉ hiển thị 100 sự kiện gần nhất.</Copy>:null}<LoadControl loading={read.loading} error={read.error} onRefresh={()=>void read.refresh()}/></Panel>;
}
