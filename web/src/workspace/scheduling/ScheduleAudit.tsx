import { useEffect, useState } from 'react';
import type { AuthSession } from '../auth';
import { apiRequest } from '../api';

type AuditEvent = { id: string; action: string; reason: string | null; amendmentId: string | null; createdAt: string; actor: { displayName: string } };
type AuditResult = { items: AuditEvent[]; truncated: boolean };
const actions: Record<string,string> = { CREATED:'Đã tạo', CANCELLED:'Đã hủy', UPDATED:'Đã cập nhật', REACTIVATED:'Đã khôi phục', PUBLISHED:'Đã công bố', MOVED:'Đã chuyển ca' };
const formatTime = (value:string) => new Date(value).toLocaleString('vi-VN', {timeZone:'Asia/Ho_Chi_Minh'});
export default function ScheduleAudit({session,id,operations=false}:{session:AuthSession;id:string;operations?:boolean}) {
    const [open,setOpen]=useState(false);
    return <div><button type="button" aria-expanded={open} onClick={()=>setOpen(v=>!v)}>{open?'Đóng lịch sử':'Lịch sử'}</button>
        {open&&<AuditDetails key={`${id}/${operations}`} session={session} id={id} operations={operations}/>}</div>;
}
function AuditDetails({session,id,operations}:{session:AuthSession;id:string;operations:boolean}) {
    const [state,setState]=useState<{data?:AuditResult;error?:string}>({});
    const [revision,setRevision]=useState(0);
    useEffect(()=>{
        const controller=new AbortController();
        void apiRequest<AuditResult>(session,`/scheduling/${operations?'operations/':''}assignments/${encodeURIComponent(id)}/history`,{signal:controller.signal})
            .then(data=>{if(!controller.signal.aborted)setState({data});})
            .catch(e=>{if(!controller.signal.aborted)setState({error:e instanceof Error?e.message:'Không tải được lịch sử.'});});
        return ()=>controller.abort();
    },[session,id,operations,revision]);
    return <div aria-label="Lịch sử phân công"><button type="button" onClick={()=>{setState({});setRevision(v=>v+1);}}>Tải lại lịch sử</button>
        {state.error?<p role="alert">{state.error}</p>:!state.data?<p role="status">Đang tải lịch sử...</p>:<>
            {!state.data.items.length&&<p>Chưa có sự kiện.</p>}
            <ul>{state.data.items.map(e=><li key={e.id}><strong>{actions[e.action]??e.action}</strong> · {formatTime(e.createdAt)} · {e.actor.displayName}
                {e.reason&&<div>Lý do: {e.reason}</div>}{e.amendmentId&&<small>Mã điều chỉnh: {e.amendmentId}</small>}</li>)}</ul>
            {state.data.truncated&&<p>Chỉ hiển thị 100 sự kiện gần nhất.</p>}
        </>}
    </div>;
}
