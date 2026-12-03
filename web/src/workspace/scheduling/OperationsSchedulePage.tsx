import { useEffect, useState, type FormEvent } from 'react';
import type { AuthSession } from '../auth';
import { apiRequest } from '../api';

type Shift = 'MORNING'|'AFTERNOON'|'EVENING';
type Task = 'KITCHEN'|'WAREHOUSE'|'DELIVERY';
type Row = {id:string;userId:string;businessDate:string;shift:Shift;tasks:Task[];status:string;version:number;user:{displayName:string}};
type Staff = {id:string;displayName:string};
type Slot = {userId:string;businessDate:string;shift:Shift;available?:boolean};
type Window = {open:boolean;weekStart:string;weekEnd:string};
const shifts: Record<Shift,string> = {MORNING:'Ca sáng',AFTERNOON:'Ca chiều',EVENING:'Ca tối'};
const tasks: Record<Task,string> = {KITCHEN:'Bếp',WAREHOUSE:'Kho',DELIVERY:'Giao hàng'};
const status = (value:string)=>value==='DRAFT'?'Nháp':value==='SCHEDULED'?'Chính thức':'Đã hủy';
const offset = (day:string,n:number)=>new Date(Date.parse(day+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
const today=()=>new Date(Date.now()+7*3600000).toISOString().slice(0,10);
const monday=()=>offset(today(),-((new Date(today()+'T00:00:00Z').getUTCDay()+6)%7));
const key=(s:{businessDate:string;shift:Shift})=>`${s.businessDate.slice(0,10)}:${s.shift}`;
export default function OperationsSchedulePage({session}:{session:AuthSession}) {
    const manager=session.user.role!=='STAFF';
    const [week,setWeek]=useState(monday), [day,setDay]=useState(today), [shift,setShift]=useState<Shift>('MORNING');
    const [rows,setRows]=useState<Row[]>([]),[staff,setStaff]=useState<Staff[]>([]),[availability,setAvailability]=useState<Slot[]>([]);
    const [worker,setWorker]=useState(''),[selectedTasks,setSelectedTasks]=useState<Task[]>(['KITCHEN']);
    const [reg,setReg]=useState<Window|null>(null),[slots,setSlots]=useState<string[]>([]),[edit,setEdit]=useState<Row|null>(null);
    const [revision,setRevision]=useState(0),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState(''),[message,setMessage]=useState('');
    useEffect(()=>{
        let active=true;setLoading(true);setError('');setRows([]);setStaff([]);setAvailability([]);setEdit(null);setReg(null);
        void (async()=>{
            try {
                const list=await apiRequest<{items:Row[]}>(session,`/scheduling/operations/assignments?${new URLSearchParams({from:week,to:offset(week,6)})}`);
                if(manager){const roster=await apiRequest<{staff:Staff[];availability:Slot[]}>(session,`/scheduling/operations/roster?weekStart=${week}`);if(active){setRows(list.items);setStaff(roster.staff);setAvailability(roster.availability);}}
                else {const {data}=await apiRequest<{data:Window}>(session,'/scheduling/registration-window');const avail=await apiRequest<{items:Slot[]}>(session,`/scheduling/availability?${new URLSearchParams({from:data.weekStart,to:data.weekEnd})}`);if(active){setRows(list.items);setReg(data);setSlots(avail.items.filter(a=>a.available).map(key));}}
            }catch(e){if(active)setError(e instanceof Error?e.message:'Không tải được lịch vận hành.');}finally{if(active)setLoading(false);}
        })();return()=>{active=false;};
    },[session,week,manager,revision]);
    async function mutate(path:string,method:'POST'|'PATCH',body:unknown,notice:string){if(busy||loading)return;setBusy(true);setError('');setMessage('');try{await apiRequest(session,path,{method,body});setMessage(notice);setRevision(v=>v+1);}catch(e){setError(e instanceof Error?e.message:'Không thể lưu thay đổi.');}finally{setBusy(false);}}
    const candidates=staff.filter(u=>availability.some(a=>a.userId===u.id&&key(a)===`${day}:${shift}`)&&!rows.some(a=>a.userId===u.id&&key(a)===`${day}:${shift}`));
    function assign(event:FormEvent){event.preventDefault();if(day<week||day>offset(week,6)||!candidates.some(u=>u.id===worker)||!selectedTasks.length)return;void mutate('/scheduling/operations/assignments','POST',{userId:worker,businessDate:day,shift,tasks:selectedTasks},'Đã lưu ca vận hành nháp.');}
    return <section className="wh-scheduling">
        <div className="wh-heading"><div><p className="wh-eyebrow">NHÂN SỰ / VẬN HÀNH</p><h2>Lịch bếp, kho và giao hàng</h2></div><button type="button" disabled={busy||loading} onClick={()=>setRevision(v=>v+1)}>Tải lại</button></div>
        <p className="wh-intro">Lịch vận hành tách khỏi lịch bán hàng. Nhiệm vụ trong ca không tự cấp quyền truy cập kho hoặc chuyến giao.</p>
        {error&&<p className="wh-schedule-error" role="alert">{error}</p>}{message&&<p className="wh-schedule-success" role="status">{message}</p>}{loading&&<p role="status">Đang tải lịch…</p>}
        <div className="wh-schedule-panel wh-schedule-toolbar"><button type="button" disabled={busy} onClick={()=>{const next=offset(week,-7);setWeek(next);setDay(next);setWorker('');}}>Tuần trước</button><strong>{week} – {offset(week,6)}</strong><button type="button" disabled={busy} onClick={()=>{const next=offset(week,7);setWeek(next);setDay(next);setWorker('');}}>Tuần sau</button></div>
        {manager?<div className="wh-schedule-grid"><form className="wh-schedule-panel" onSubmit={assign}><h3>Phân công nháp</h3><label>Ngày<input type="date" min={week} max={offset(week,6)} value={day} onChange={e=>{setDay(e.target.value);setWorker('');}} required/></label><label>Ca<select value={shift} onChange={e=>{setShift(e.target.value as Shift);setWorker('');}}>{(Object.keys(shifts) as Shift[]).map(s=><option key={s} value={s}>{shifts[s]}</option>)}</select></label><label>Nhân viên đã đăng ký rảnh<select value={worker} onChange={e=>setWorker(e.target.value)}><option value="">Chọn nhân viên</option>{candidates.map(u=><option key={u.id} value={u.id}>{u.displayName}</option>)}</select></label><fieldset><legend>Nhiệm vụ</legend>{(Object.keys(tasks) as Task[]).map(t=><label key={t}><input type="checkbox" checked={selectedTasks.includes(t)} onChange={e=>setSelectedTasks(prev=>e.target.checked?[...prev,t]:prev.filter(x=>x!==t))}/>{tasks[t]}</label>)}</fieldset><button className="wh-primary" disabled={busy||loading||!worker||!selectedTasks.length}>Lưu lịch nháp</button></form><section className="wh-schedule-panel"><h3>Đăng ký rảnh</h3>{staff.map(u=><p key={u.id}>{u.displayName}: {availability.filter(a=>a.userId===u.id).length} buổi</p>)}<button type="button" className="wh-primary" disabled={busy||loading||!rows.some(r=>r.status==='DRAFT')} onClick={()=>{if(window.confirm('Công bố lịch vận hành tuần này? Lịch đã công bố chỉ đọc.'))void mutate('/scheduling/operations/publish','POST',{weekStart:week},'Đã công bố lịch vận hành.');}}>Công bố lịch vận hành</button></section></div>:<form className="wh-schedule-panel" onSubmit={e=>{e.preventDefault();if(reg?.open&&slots.length>=4)void mutate('/scheduling/availability/week','POST',{weekStart:reg.weekStart,slots:slots.map(s=>({businessDate:s.slice(0,10),shift:s.slice(11)}))},'Đã gửi lịch rảnh.');}}><h3>Đăng ký lịch rảnh vận hành</h3><p>Thứ 5 hàng tuần, tối thiểu 4 buổi.</p>{reg&&<><p>{reg.weekStart} – {reg.weekEnd}</p><div className="wh-week-slots">{Array.from({length:7},(_,i)=>offset(reg.weekStart,i)).map(d=><fieldset key={d}><legend>{d}</legend>{(Object.keys(shifts) as Shift[]).map(s=>{const id=`${d}:${s}`;return <label key={id}><input type="checkbox" checked={slots.includes(id)} disabled={busy||loading||!reg.open} onChange={e=>setSlots(prev=>e.target.checked?[...prev,id]:prev.filter(x=>x!==id))}/>{shifts[s]}</label>;})}</fieldset>)}</div><p>{slots.length}/4 buổi {reg.open?'':'— Đã đóng đăng ký'}</p><button className="wh-primary" disabled={busy||loading||!reg.open||slots.length<4}>Gửi đăng ký</button></>}</form>}
        <section className="wh-schedule-panel"><h3>Lịch vận hành trong tuần</h3><div className="wh-schedule-scroll"><table><thead><tr><th>Ngày</th><th>Ca</th><th>Nhân viên</th><th>Nhiệm vụ</th><th>Trạng thái</th>{manager&&<th>Thao tác</th>}</tr></thead><tbody>{rows.map(r=><tr key={r.id}><td>{r.businessDate.slice(0,10)}</td><td>{shifts[r.shift]}</td><td>{r.user.displayName}</td><td>{r.tasks.map(t=>tasks[t]).join(', ')}</td><td>{status(r.status)}</td>{manager&&<td>{r.status==='SCHEDULED'?'Chỉ đọc':<><button type="button" disabled={busy||loading} onClick={()=>{setEdit(r);setSelectedTasks(r.tasks);}}>Sửa nhiệm vụ</button><button type="button" disabled={busy||loading} onClick={()=>void mutate(`/scheduling/operations/assignments/${r.id}`,'PATCH',{expectedVersion:r.version,status:r.status==='DRAFT'?'CANCELLED':'DRAFT'},'Đã cập nhật lịch nháp.')}>{r.status==='DRAFT'?'Hủy nháp':'Khôi phục'}</button></>}</td>}</tr>)}</tbody></table></div>{!rows.length&&<p>Chưa có lịch.</p>}</section>
        {edit&&<section className="wh-schedule-panel"><h3>Sửa nhiệm vụ — {edit.user.displayName}</h3>{(Object.keys(tasks) as Task[]).map(t=><label key={t}><input type="checkbox" checked={selectedTasks.includes(t)} onChange={e=>setSelectedTasks(prev=>e.target.checked?[...prev,t]:prev.filter(x=>x!==t))}/>{tasks[t]}</label>)}<button type="button" disabled={busy||loading||!selectedTasks.length} onClick={()=>void mutate(`/scheduling/operations/assignments/${edit.id}`,'PATCH',{expectedVersion:edit.version,tasks:selectedTasks},'Đã lưu nhiệm vụ.')}>Lưu nhiệm vụ</button><button type="button" onClick={()=>setEdit(null)}>Đóng</button></section>}
    </section>;
}
